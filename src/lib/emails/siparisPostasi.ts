import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { createServiceClient } from '@/lib/supabase/service'
import { sozlesmePdfi } from '@/lib/legal/sozlesme'
import { havaleMi, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { bildirimDamgala, bildirimDamgasi } from './damga'
import { musteriMailiGonder, type MailEngeli } from './musteriMaili'
import { siparisEkiGetir } from './siparisEki'
import {
  havaleTalimatiEmail,
  orderCancelledEmail,
  orderConfirmationEmail,
  reviewInviteEmail,
  shippingNotificationEmail,
} from './templates'

/**
 * Siparişe bağlı müşteri e-postalarının TEK kapısı (22 Ara 2026).
 *
 * KUSUR: aynı beş posta altı ayrı yerde hazırlanıp gönderiliyordu (ödeme
 * dönüşü, havale onayı, kargo olayı, panelde durum değişikliği, "tekrar
 * gönder", talep onayı). Bir kısmı damga koyuyor, bir kısmı koymuyordu:
 * sipariş elle "Kargoya verildi" yapılınca müşteriye iki kargo, iki teslim
 * postası gidiyor, panel ise "gönderilmedi" yazıyordu.
 *
 * Buradan geçen her posta siparişe damgalanır (metadata.bildirim.<tür>);
 * damgalı olan ikinci kez gitmez. `yeniden: true` yalnız bilerek istenen tekrar
 * içindir (paneldeki düğme, müşterinin "tekrar gönder"i).
 */
export const SIPARIS_POSTALARI = ['havale_talimati', 'onay', 'kargo', 'teslimat', 'iptal'] as const
export type SiparisPostaTuru = (typeof SIPARIS_POSTALARI)[number]

export type SiparisPostaSonucu =
  | { gonderildi: true; id: string | null }
  | { gonderildi: false; sebep: MailEngeli['sebep'] | 'zaten-gitti' | 'hazirlanamadi'; detay?: string }

type Hazir = { subject: string; html: string } | { hata: string }

async function hazirla(order: SiparisSatiri, tur: SiparisPostaTuru): Promise<Hazir> {
  if (tur === 'havale_talimati' && !havaleMi(order)) return { hata: 'Bu sipariş havale siparişi değil' }
  if (tur === 'kargo' && !order.tracking_number) return { hata: 'Takip kodu yok — kargo bildirimi gönderilemez' }

  const ek = await siparisEkiGetir(order)
  switch (tur) {
    case 'havale_talimati':
      return havaleTalimatiEmail(order, ek)
    case 'onay':
      return orderConfirmationEmail(order, ek)
    case 'teslimat':
      return reviewInviteEmail(order, ek)
    case 'iptal':
      return orderCancelledEmail(order, ek)
    case 'kargo': {
      // Müşteri paketi hangi firmadan bekleyeceğini de bilsin.
      const { data } = await createServiceClient()
        .from('shipments')
        .select('carrier_name')
        .eq('order_id', order.id as string)
        .is('cancelled_at', null)
        .limit(1)
        .maybeSingle()
      const firma = data?.carrier_name && data.carrier_name !== '—' ? String(data.carrier_name) : null
      return shippingNotificationEmail(order, ek, { takipNo: String(order.tracking_number), firma })
    }
  }
}

const ETIKET: Record<SiparisPostaTuru, string> = {
  havale_talimati: 'Havale talimatı',
  onay: 'Order confirmation',
  kargo: 'Shipping notification',
  teslimat: 'Review invite',
  iptal: 'Order cancelled',
}

/**
 * Müşterinin onayladığı ön bilgilendirme formu ve sözleşme, siparişi teyit eden
 * postanın EKİNDE gider: bağlantı bir sayfayı gösterir, ek müşterinin kendisinde
 * kalır (Mesafeli Sözleşmeler Yönetmeliği m.6, kalıcı veri saklayıcısı). Dosya
 * siparişe damgalanan sürümün değişmeyen PDF'idir (araclar/sozlesme-kopyasi.mjs).
 * Diskten okunur: site kendi adresinden isteseydi bot koruması isteği çevirirdi;
 * dosyayı işlevin yanına next.config `outputFileTracingIncludes` koyar.
 * Okunamazsa posta eksiz gider; sipariş onayı bunun için bekletilmez.
 */
async function sozlesmeEki(order: SiparisSatiri, tur: SiparisPostaTuru) {
  const surum = order.metadata?.sozlesme_onayi?.surum ?? ''
  if ((tur !== 'onay' && tur !== 'havale_talimati') || !/^\d{4}-\d{2}-\d{2}\.\d+$/.test(surum)) return undefined
  try {
    return [
      {
        filename: 'NB Steelora on bilgilendirme ve sozlesme.pdf',
        content: await readFile(path.join(process.cwd(), 'public', 'sozlesme', path.basename(sozlesmePdfi(surum)))),
      },
    ]
  } catch (e) {
    console.error(`[siparis-postasi] sözleşme eki okunamadı (${surum}):`, e instanceof Error ? e.message : e)
    return undefined
  }
}

/** Damga olmasa da gittiği bilinen posta: 22 Ara 2026 öncesinde elle teslim edilen siparişin daveti. */
const gonderilmisti = (order: SiparisSatiri, tur: SiparisPostaTuru): boolean =>
  tur === 'teslimat' && Boolean(order.review_invite_sent_at)

/** `order`: orders satırının tamamı (id dahil). */
export async function siparisPostasiGonder(
  order: SiparisSatiri,
  tur: SiparisPostaTuru,
  secenek: { yeniden?: boolean } = {}
): Promise<SiparisPostaSonucu> {
  const id = String(order.id)
  if (!secenek.yeniden && (gonderilmisti(order, tur) || (await bildirimDamgasi(id, tur)))) {
    return { gonderildi: false, sebep: 'zaten-gitti' }
  }

  const posta = await hazirla(order, tur)
  if ('hata' in posta) return { gonderildi: false, sebep: 'hazirlanamadi', detay: posta.hata }

  const sonuc = await musteriMailiGonder({
    eposta: order.guest_email,
    orderNumber: order.order_number,
    subject: posta.subject,
    html: posta.html,
    label: secenek.yeniden ? `${ETIKET[tur]} (yeniden)` : ETIKET[tur],
    attachments: await sozlesmeEki(order, tur),
  })
  if (sonuc.gonderildi) await bildirimDamgala(id, tur, sonuc.id)
  return sonuc
}

/**
 * İptal postası gitmeli mi? Ödemesi hiç tamamlanmamış KART denemesinde
 * hayır: müşteri o denemede onay almamıştı, "siparişiniz iptal edildi" yazısı
 * verilmemiş bir siparişi haber verirdi. Havalede her zaman evet: müşteri
 * sipariş anında ödeme bilgilerini almıştı.
 */
export function iptalPostasiGerekli(
  o: Pick<SiparisSatiri, 'metadata' | 'iyzico_payment_id' | 'payment_refunded_at'>
): boolean {
  return (
    havaleMi(o) ||
    Boolean(o.iyzico_payment_id) ||
    Boolean(o.payment_refunded_at) ||
    o.metadata?.kart?.durum === 'odendi'
  )
}

/**
 * İptal edilen siparişin müşteriye haberi — panelden iptal, müşterinin iptal
 * talebinin onaylanması ve gecelik süpürge için. Sipariş yeniden okunur: iade
 * damgası iptal işleminin içinde yazılıyor, metin ona göre değişiyor.
 */
export async function iptalPostasiGonder(orderId: string): Promise<SiparisPostaSonucu | null> {
  const { data } = await createServiceClient().from('orders').select('*').eq('id', orderId).maybeSingle()
  const order = data as SiparisSatiri | null
  if (!order || order.status !== 'cancelled' || !iptalPostasiGerekli(order)) return null
  return siparisPostasiGonder(order, 'iptal')
}
