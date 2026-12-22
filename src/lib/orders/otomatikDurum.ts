import { createServiceClient } from '@/lib/supabase/service'
import { validateOrderStatusTransition } from '@/lib/orders/statusTransitions'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'
import { siparisPostasiGonder } from '@/lib/emails/siparisPostasi'
import { ikinciSiparisKuponuVer } from '@/lib/kuponlar/ikinciSiparis'
import type { KargoDurumu } from '@/lib/shipping/providers/types'

/**
 * Sipariş durumunun OTOMATİK ilerlemesi (Faz 30).
 *
 * BB elle durum işaretlemek istemiyor. Kargo tarafındaki gerçek olay
 * (Kargonomi'den webhook ya da yoklama) siparişi kendiliğinden ilerletsin;
 * müşteri postası da aynı anda gitsin.
 *
 * TEK KAYNAK: webhook, yoklama, panel yenileme ve (22 Ara 2026'dan beri)
 * panelde elle durum değişikliği buradan geçer. Aynı işi ayrı yerlerde yazmak,
 * yerlerin zamanla ayrışması demekti: elle ilerletilen siparişte postalar
 * damgasız gidiyor, ardından gelen kargo olayı aynılarını bir daha yolluyordu.
 *
 * Kargonomi durum değerleri dokümandan doğrulandı:
 *   webservice_order_created      → kargo siparişi oluşturuldu (etiket hazır)
 *   webservice_shipment_started   → kargo teslim sürecinde (taşımada)
 *   webservice_shipment_delivered → teslim edildi
 */

/**
 * Kargo durumunun karşılık geldiği sipariş durumu. Yoksa ilerletme yok.
 *
 * 22 Ara 2026: "kargoya_verildi" ARTIK İLERLETMEZ. O durum etiket basılınca
 * oluşuyor, paket hâlâ mağazada: müşteriye "yolda" yazılıyor, sipariş iptal
 * edilemez hâle geliyordu. Paketin ilk hareketi yolda ya da dağıtımdadır.
 */
export function siparisDurumuIcin(kargo: KargoDurumu): 'shipped' | 'delivered' | null {
  if (kargo === 'yolda' || kargo === 'dagitimda') return 'shipped'
  if (kargo === 'teslim_edildi') return 'delivered'
  return null
}

/** Ödenmiş siparişin yolu; ilerletme yalnız bu sırada ve yalnız ileri. */
const SIRA = ['paid', 'preparing', 'shipped', 'delivered'] as const

export type IlerletmeSonucu = {
  denendi: boolean
  siparisDurumu?: string
  yeniDurum?: string | null
  durumDegisti: boolean
  mailGonderildi: string[]
  atlandi?: string
}

export async function siparisiKargodanIlerlet(
  orderId: string,
  kargoDurumu: KargoDurumu,
  takipKodu: string | null
): Promise<IlerletmeSonucu> {
  const hedef = siparisDurumuIcin(kargoDurumu)
  if (!hedef) return { denendi: false, durumDegisti: false, mailGonderildi: [] }
  return siparisiIlerlet(orderId, hedef, takipKodu)
}

/**
 * Siparişi hedefe kadar ilerletir ve gereken müşteri postalarını yollar.
 *
 * SADECE İLERİ GİDER: geri dönüş, iptal edilmiş ya da ödenmemiş siparişi
 * ilerletme yoktur. Aradaki adımlar atlanmaz, birlikte geçilir: gönderi sipariş
 * "Ödendi"deyken açılmışsa eskiden "paid → shipped" geçersiz sayılıyor, müşteri
 * ne kargo ne teslim haberi alıyor, iade de açamıyordu.
 */
export async function siparisiIlerlet(
  orderId: string,
  hedef: 'shipped' | 'delivered',
  takipKodu: string | null
): Promise<IlerletmeSonucu> {
  const supabase = createServiceClient()
  const { data } = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle()
  const order = data as (SiparisSatiri & { status: string }) | null
  if (!order) return { denendi: true, durumDegisti: false, mailGonderildi: [], atlandi: 'sipariş yok' }

  const sonuc: IlerletmeSonucu = {
    denendi: true,
    siparisDurumu: order.status,
    durumDegisti: false,
    mailGonderildi: [],
  }

  const simdiki = SIRA.indexOf(order.status as (typeof SIRA)[number])
  if (simdiki < 0) {
    // İptal edilmiş ya da ödemesi gelmemiş siparişi kargo olayı diriltmesin.
    sonuc.atlandi = `sipariş ${order.status}`
    return sonuc
  }

  const hedefSira = SIRA.indexOf(hedef)
  if (hedefSira > simdiki) {
    for (let i = simdiki; i < hedefSira; i++) {
      const hata = validateOrderStatusTransition(SIRA[i], SIRA[i + 1])
      if (hata) {
        sonuc.atlandi = hata
        return sonuc
      }
    }
    // Koşullu yazım: aynı anda gelen iki olaydan yalnız biri geçirir.
    const { data: yazilan } = await supabase
      .from('orders')
      .update({ status: hedef, updated_at: new Date().toISOString() })
      .eq('id', orderId)
      .eq('status', order.status)
      .select('id')
    if (yazilan?.length) {
      sonuc.yeniDurum = hedef
      sonuc.durumDegisti = true
      order.status = hedef
    }
  }

  // ── Kargo bildirimi ─────────────────────────────────────────────────
  if (takipKodu) order.tracking_number = takipKodu
  // Teslim edilmiş siparişe "kargoda" yazılmaz: yoldaki olay kaçtıysa müşteri iki
  // postayı aynı anda alıyordu (22 Ara 2026).
  if (order.status === 'shipped' && order.tracking_number) {
    const g = await siparisPostasiGonder(order, 'kargo')
    if (g.gonderildi) sonuc.mailGonderildi.push('kargo')
  }

  // ── Teslimat zinciri ────────────────────────────────────────────────
  if (order.status === 'delivered') {
    // Değerlendirme daveti teslimat bildirimini de üstleniyor: müşteriye
    // "teslim edildi" demenin yanına doğal olarak yorum çağrısı geliyor.
    const g = await siparisPostasiGonder(order, 'teslimat')
    if (g.gonderildi) {
      // Eski alan da korunuyor: panel onu okuyor.
      await supabase
        .from('orders')
        .update({ review_invite_sent_at: new Date().toISOString() })
        .eq('id', orderId)
      sonuc.mailGonderildi.push('teslimat')
    }

    // İkinci sipariş kuponu — kendi içinde tekrarsız.
    try {
      await ikinciSiparisKuponuVer(supabase, order)
    } catch (e) {
      console.error('[otomatikDurum] ikinci sipariş kuponu verilemedi:', e instanceof Error ? e.message : e)
    }
  }

  return sonuc
}
