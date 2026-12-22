import type { SupabaseClient } from '@supabase/supabase-js'
import { adminOrderRequestEmail, talepTeyidiEmail } from '@/lib/emails/templates'
import { musteriMailiGonder } from '@/lib/emails/musteriMaili'
import { bildirimAdresi } from '@/lib/emails/bildirim'
import { sendMail } from '@/lib/emails/send'
import { ACIK_TALEP_DURUMLARI, adimKaydet, sonGonderimGunu, type TalepTipi } from '@/lib/iade/akis'
import { CAYMA_SURESI_GUN, GERI_GONDERME_GUN } from '@/lib/legal/sozlesme'
import { tarihYaz } from '@/lib/orders/havaleTakibi'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'
import { createServiceClient } from '@/lib/supabase/service'

/**
 * İptal ve iade talebi açmanın TEK YERİ (Faz 33).
 *
 * Üç kapı var ve üçü de aynı işi yapmalı:
 *   · üye kendi hesabından  → /api/account/orders/[id]/{cancel,return}-request
 *   · üyeliksiz müşteri     → /api/kargo-takip/iade (sipariş no + e-posta doğrular)
 *   · mağaza müşteri adına  → /api/panel/order-requests (telefonla arayan müşteri)
 *
 * Kayıt, bildirim maili, müşteriye teyit maili ve iade defterine düşen adım
 * birebir aynı olmalı; kopya kodlardan biri düzelirken diğeri geride kalıyordu
 * (22 Ara 2026: üye 14 gün sınırına takılmıyor, sürmekte olan iadeye ikinci
 * talep açabiliyordu). Kimlik doğrulaması çağıran ucun işidir — buraya YALNIZ
 * doğrulanmış sipariş satırı gelir.
 */

export type TalepSiparisi = Pick<
  SiparisSatiri,
  'order_number' | 'guest_email' | 'user_id' | 'total' | 'payment_refunded_at' | 'metadata'
> & { id: string; status: string; updated_at: string | null }

export type TalepSonucu =
  | { ok: true; talepId: string; sureDoldu: boolean; gecenGun: number }
  | { ok: false; durum: number; hata: string; kod?: string }

/**
 * Teslim tarihi: gönderi olay defterindeki "teslim edildi" kaydı tek doğru
 * kaynak (orders'ta teslim tarihi sütunu yok). Yoksa siparişin son güncellenme
 * zamanına düşülür — müşteri aleyhine yorum yapılmaz.
 */
async function teslimTarihiBul(service: SupabaseClient, orderId: string, yedek: string | null): Promise<Date> {
  const { data: gonderi } = await service
    .from('shipments')
    .select('id')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (gonderi?.id) {
    const { data: olay } = await service
      .from('shipment_events')
      .select('occurred_at')
      .eq('shipment_id', gonderi.id)
      .eq('status', 'teslim_edildi')
      .order('occurred_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (olay?.occurred_at) return new Date(olay.occurred_at)
  }
  return yedek ? new Date(yedek) : new Date()
}

export type TalepBilgisi = {
  id: string
  tip: TalepTipi
  durum: string
  tarih: string
  kargoFirmasi: string | null
  iadeKodu: string | null
  /** Ürünün kargoya verilmesi gereken son gün ("5 Ocak 2027"). */
  sonGun: string | null
}

export type TalepEkrani = {
  /** Yeniden eskiye. Mağazanın ya da üyeliksiz sorgunun açtığı da içindedir. */
  talepler: TalepBilgisi[]
  /** Müşteri şu an hangi talebi açabilir? Sunucunun reddedeceği düğme gösterilmez. */
  acilabilir: TalepTipi | null
  /** Teslim edilmiş ama cayma süresi dolmuş siparişte açıklama. */
  not: string | null
}

/** Müşteri ekranının (Hesabım, kargo takip) talep bölümü. */
export async function talepEkrani(service: SupabaseClient, siparis: TalepSiparisi): Promise<TalepEkrani> {
  const { data } = await service
    .from('order_requests')
    .select('id, request_type, status, created_at, cargo_company, cargo_tracking_code')
    .eq('order_id', siparis.id)
    .order('created_at', { ascending: false })
  const talepler: TalepBilgisi[] = (data ?? []).map((t) => ({
    id: t.id,
    tip: t.request_type,
    durum: t.status,
    tarih: t.created_at,
    kargoFirmasi: t.cargo_company ?? null,
    iadeKodu: t.cargo_tracking_code ?? null,
    sonGun:
      t.request_type === 'return' && t.status === 'cargo_sent'
        ? tarihYaz(sonGonderimGunu(t.created_at, GERI_GONDERME_GUN))
        : null,
  }))

  // Paket yola çıkınca iptal talebinin karşılığı kalmaz; iade hakkını kilitlemez.
  const iptalEdilebilir = ['paid', 'preparing'].includes(siparis.status)
  const acikVar = talepler.some(
    (t) => ACIK_TALEP_DURUMLARI.includes(t.durum) && (t.tip === 'return' || iptalEdilebilir)
  )
  if (acikVar || siparis.payment_refunded_at) return { talepler, acilabilir: null, not: null }
  if (iptalEdilebilir) return { talepler, acilabilir: 'cancel', not: null }
  if (siparis.status !== 'delivered') return { talepler, acilabilir: null, not: null }
  const { sureDoldu } = await caymaSuresi(service, siparis)
  return sureDoldu
    ? {
        talepler,
        acilabilir: null,
        not: `${CAYMA_SURESI_GUN} günlük iade süresi doldu. Ürününüzde bir sorun varsa bize yazın.`,
      }
    : { talepler, acilabilir: 'return', not: null }
}

async function caymaSuresi(service: SupabaseClient, siparis: Pick<TalepSiparisi, 'id' | 'updated_at'>) {
  const teslimTarihi = await teslimTarihiBul(service, siparis.id, siparis.updated_at)
  const gecenGun = Math.floor((Date.now() - teslimTarihi.getTime()) / 86_400_000)
  return { gecenGun, sureDoldu: gecenGun > CAYMA_SURESI_GUN }
}

export async function talepAc(girdi: {
  siparis: TalepSiparisi
  tip: TalepTipi
  gerekce: string | null
  /** Kim açtı — iade defterine not olarak düşer. */
  kaynak: 'uye' | 'misafir' | 'panel'
}): Promise<TalepSonucu> {
  const { siparis, tip, gerekce, kaynak } = girdi
  const service = createServiceClient()
  const iade = tip === 'return'

  if (iade && siparis.status !== 'delivered') {
    return {
      ok: false,
      durum: 400,
      hata: 'İade talebi yalnızca teslim edilmiş siparişler için oluşturulabilir.',
    }
  }
  if (!iade && !['paid', 'preparing'].includes(siparis.status)) {
    return {
      ok: false,
      durum: 400,
      hata:
        siparis.status === 'shipped'
          ? `Siparişiniz kargoya verildi. Teslim aldıktan sonra ${CAYMA_SURESI_GUN} gün içinde iade edebilirsiniz.`
          : 'Bu sipariş için iptal talebi şu anda oluşturulamaz.',
    }
  }
  if (siparis.payment_refunded_at) {
    return { ok: false, durum: 409, hata: 'Bu siparişin ödemesi iade edilmiş; yeni talep açılamaz.' }
  }

  /**
   * Cayma süresi: müşterinin kendi açtığı talepte UYGULANIR — 14 gün yasal hak,
   * sonrası vaat edilmiş bir şey değil. Panelden açarken UYGULANMAZ: süre
   * dolmuş bir iadeyi kabul etmek mağazanın kendi kararıdır, kanun bunu
   * yasaklamaz — sayı yine de döner ki panelde "süre dolmuş" diye görünsün.
   */
  const { gecenGun, sureDoldu } = iade ? await caymaSuresi(service, siparis) : { gecenGun: 0, sureDoldu: false }
  if (sureDoldu && kaynak !== 'panel') {
    return {
      ok: false,
      durum: 400,
      hata: `Cayma süresi (${CAYMA_SURESI_GUN} gün) doldu. Yine de bize yazın, birlikte bakalım.`,
      kod: 'SURE_DOLDU',
    }
  }

  const { data: acikTalep } = await service
    .from('order_requests')
    .select('id')
    .eq('order_id', siparis.id)
    .eq('request_type', tip)
    .in('status', ACIK_TALEP_DURUMLARI)
    .limit(1)
  if (acikTalep?.length) {
    return {
      ok: false,
      durum: 409,
      hata:
        kaynak === 'panel'
          ? 'Bu siparişin zaten açık bir talebi var.'
          : 'Bu sipariş için zaten açık bir talebiniz var. E-postanızı kontrol edin.',
    }
  }

  const { data: talep, error } = await service
    .from('order_requests')
    .insert({
      order_id: siparis.id,
      // Üyenin siparişiyse talep de hesabına bağlanır (kim açmış olursa olsun).
      user_id: siparis.user_id ?? null,
      request_type: tip,
      status: 'pending',
      reason: gerekce || null,
    })
    .select('id')
    .single()

  if (error || !talep) {
    return { ok: false, durum: 500, hata: 'Talep kaydedilemedi.' }
  }
  // Teslimden önce açılmış, sonuçlanmamış iptal talebi iadeyle birlikte kapanır.
  if (iade) {
    await service
      .from('order_requests')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('order_id', siparis.id)
      .eq('request_type', 'cancel')
      .eq('status', 'pending')
  }

  const etiketEki = { uye: 'üye', misafir: 'üyeliksiz', panel: 'panelden' }[kaynak]

  // Mağazaya bildirim.
  try {
    await sendMail({
      to: await bildirimAdresi(),
      ...adminOrderRequestEmail(siparis, tip, gerekce),
      label: `Admin ${tip} request (${etiketEki})`,
      yanitAdresi: siparis.guest_email,
    })
  } catch (e) {
    console.error('[talep] yönetici bildirimi gönderilemedi:', e)
  }

  const acanNotu = {
    uye: null,
    misafir: 'Üyeliksiz — kargo takip sayfasından',
    panel: 'Mağaza müşteri adına açtı (panel)',
  }[kaynak]

  // Müşteriye DERHÂL teyit — MSY m.11/2: cayma internet sitesi üzerinden
  // sunuluyorsa talebin ulaştığı tüketiciye hemen bildirilir. Panelden açılsa da
  // müşteri talebin kaydedildiğini yazılı görmeli; telefonda "açtım" demek kanıt
  // değildir.
  //
  // İade defterine düşen adım mail GİTMESE DE yazılır: panelden açılan bir
  // talepte siparişte e-posta olmayabilir, o zaman da talebin ne zaman ve kim
  // tarafından açıldığı kayıtta durmalı — yoksa panelde iz hiç görünmez.
  let mailId: string | null = null
  let mailNotu: string | null = null
  try {
    const gonderim = await musteriMailiGonder({
      eposta: siparis.guest_email,
      orderNumber: siparis.order_number,
      ...talepTeyidiEmail({ orderNumber: siparis.order_number, tip, gonderimGunu: GERI_GONDERME_GUN }),
      label: `${iade ? 'Return' : 'Cancel'} request received (${etiketEki})`,
    })
    if (gonderim.gonderildi) mailId = gonderim.id
    else mailNotu = gonderim.sebep === 'alici-yok' ? 'Siparişte e-posta yok — teyit gönderilemedi' : gonderim.sebep
  } catch (e) {
    console.error('[talep] teyit maili gönderilemedi:', e)
    mailNotu = 'Teyit maili gönderilemedi'
  }
  await adimKaydet(service, siparis.id, 'talep', { mailId, mailNotu, not: acanNotu })

  return { ok: true, talepId: talep.id, sureDoldu, gecenGun }
}
