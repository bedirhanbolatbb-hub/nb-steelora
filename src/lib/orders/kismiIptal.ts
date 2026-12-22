import type { SupabaseClient } from '@supabase/supabase-js'
import { refundPaymentLine, retrievePaymentDetail } from '@/lib/iyzico/client'
import { ToslaHatasi, toslaKimligi, toslaOdemesiMi } from '@/lib/tosla/client'
import { ayniTrGunu, kalemIadePayi, kartOdemesiniGeriVer } from '@/lib/tosla/kartOdemesi'
import { increaseStock } from '@/lib/trendyol/stockUpdate'
import { kuyrugaEkle, kuyrugaIsle } from '@/lib/trendyol/stokKuyrugu'
import { kalemIptalEmail } from '@/lib/emails/templates'
import { siparisEkiGetir } from '@/lib/emails/siparisEki'
import { musteriMailiGonder } from '@/lib/emails/musteriMaili'
import { havaleMi } from './siparisTipi'
import { geriEklenecekAdet } from './stokEksigi'

/**
 * Sipariş içinden TEK ÜRÜN iptali — kısmi iade (Faz 30).
 *
 * BB stok/tedarik sorununda tüm siparişi iptal etmek zorunda kalmasın:
 * tedarik edilemeyen kalemi çıkarıp bedelini iade edebilsin, kalan ürünler
 * yola çıksın.
 *
 * TOSLA (12 Kas 2026): Tosla sepet kalemi tutmaz; iade tutarı kalemin brüt
 * bedelinin ödenen tutardaki payıdır (lib/tosla/kartOdemesi · kalemIadePayi).
 * Kısmi tutar her zaman "iade" yoluyla gider (iptal yalnız tam tutar);
 * Tosla ödeme günü kapanmadan kısmi iadeyi reddederse BB'ye açık bir mesaj
 * döner, hiçbir şey değişmez.
 *
 * HAVALE (22 Ara 2026): para kendiliğinden dönmez. Ürün çıkarılır, geri
 * gönderilecek tutar siparişe borç olarak yazılır (iptal_kalemler,
 * gonderildi_at boş); panel "Para geri gönderildi" denene kadar hatırlatır
 * (lib/orders/havaleTakibi · havaleIadeBorclari).
 *
 * ESKİ iyzico SİPARİŞİ (7 Kas 2026 öncesi): iyzico
 * `/payment/refund` ucu SEPET KALEMİ bazında çalışıyor. `payment/detail`
 * her kalem için ayrı bir `paymentTransactionId` ve `paidPrice` (indirim
 * düşülmüş, gerçekten tahsil edilen tutar) döndürüyor; `itemId` alanı da
 * bizim ürün kimliğimiz. Yani doğru kalemi bulup yalnız onun tutarını iade
 * etmek mümkün.
 *
 * SIRALAMA bilinçli — para önce, kayıt sonra:
 *  1. iyzico'dan iade (başarısızsa hiçbir şey değişmez)
 *  2. stok geri ekleme (bizde + Trendyol kuyruğu)
 *  3. sipariş kalemleri ve toplamı güncellenir
 *  4. müşteriye açıklayıcı mail
 * Ters sırada bir hata, "kalem düştü ama para iade edilmedi" bırakırdı.
 */

export type KismiIptalSonucu =
  | { ok: true; iadeEdilen: number; yeniToplam: number; kalanKalem: number; mailGonderildi: boolean }
  | { ok: false; status: number; hata: string }

/** Kargo oluşturulmuş siparişte kalem iptali yapılamaz. */
async function kargoVarMi(supabase: SupabaseClient, orderId: string): Promise<boolean> {
  const { data } = await supabase
    .from('shipments')
    .select('id')
    .eq('order_id', orderId)
    .is('cancelled_at', null)
    .maybeSingle()
  return Boolean(data)
}

export async function kalemIptalEt(
  supabase: SupabaseClient,
  orderId: string,
  productId: string,
  sebep?: string | null
): Promise<KismiIptalSonucu> {
  const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle()
  if (!order) return { ok: false, status: 404, hata: 'Sipariş bulunamadı' }

  // ── Kapılar ─────────────────────────────────────────────────────────
  if (!['paid', 'preparing'].includes(String(order.status))) {
    return {
      ok: false,
      status: 400,
      hata: `Bu siparişte kalem iptali yapılamaz (durum: ${order.status}). Yalnız "Ödendi" ve "Hazırlanıyor" aşamalarında mümkün.`,
    }
  }
  if (await kargoVarMi(supabase, orderId)) {
    return {
      ok: false,
      status: 409,
      hata: 'Kargo gönderisi oluşturulmuş — kalem iptal edilemez. Önce gönderiyi iptal edin, sonra tekrar deneyin.',
    }
  }

  const kalemler = Array.isArray(order.items) ? [...(order.items as any[])] : []
  const indeks = kalemler.findIndex((k) => (k?.productId ?? k?.product_id) === productId)
  if (indeks < 0) return { ok: false, status: 404, hata: 'Kalem siparişte bulunamadı' }
  if (kalemler.length <= 1) {
    return {
      ok: false,
      status: 400,
      hata: 'Tek kalem kaldı — bu durumda siparişin tamamını iptal edin.',
    }
  }

  const kalem = kalemler[indeks]
  const adet = Number(kalem?.quantity) || 1

  // ── 1) Para iadesi ──────────────────────────────────────────────────
  const havale = havaleMi(order)
  if (!order.iyzico_payment_id && !havale) {
    return { ok: false, status: 400, hata: 'Ödeme kaydı yok — iade yapılamaz' }
  }

  const toslaMi = toslaOdemesiMi(order.iyzico_payment_id)
  let iadeTutari = 0
  if (havale || toslaMi) {
    const brut = (k: any) => (Number(k?.price) || 0) * (Number(k?.quantity) || 1)
    iadeTutari = kalemIadePayi({
      kalemBrut: brut(kalem),
      kalanKalemlerBrut: kalemler.reduce((t, k) => t + brut(k), 0),
      odenenToplam: Number(order.total) || 0,
      kargo: Number(order.shipping_cost) || 0,
    })
    if (!Number.isFinite(iadeTutari) || iadeTutari <= 0) {
      return { ok: false, status: 400, hata: 'İade tutarı hesaplanamadı' }
    }
  }

  let odemeIzi: Record<string, unknown>
  if (havale) {
    odemeIzi = { saglayici: 'havale', gonderildi_at: null }
  } else if (toslaMi) {
    const kimlik = toslaKimligi()
    if (!kimlik) return { ok: false, status: 503, hata: 'Kart ödeme bilgileri (Tosla) tanımlı değil — iade yapılamaz' }
    try {
      const g = await kartOdemesiniGeriVer(kimlik, order, { tutarTl: iadeTutari })
      odemeIzi = { saglayici: 'tosla', yol: g.yol, ...(g.zaten ? { zaten: true } : {}) }
    } catch (e) {
      const mesaj = e instanceof Error ? e.message : String(e)
      if (e instanceof ToslaHatasi && !e.gecici) {
        // "Yarın deneyin" yalnız ödeme BUGÜN alındıysa anlamlı: bankalar gün
        // sonundan önce kısmi iadeyi kabul etmeyebiliyor. Tutar uyuşmazlığı
        // gibi bir sebep başka günde de aynı kalır, ipucu basılmaz.
        const odendi = (order as any)?.metadata?.kart?.odendi_at
        const bugun = odendi ? ayniTrGunu(new Date(odendi), new Date()) : false
        return {
          ok: false,
          status: 409,
          hata: `Kart iadesi yapılamadı: ${mesaj}${
            bugun ? '. Ödeme bugün alındı; banka gün sonundan önce kısmi iadeyi kabul etmeyebilir, yarın tekrar deneyin' : ''
          }.`,
        }
      }
      return { ok: false, status: 502, hata: `Tosla'ya ulaşılamadı, birkaç dakika sonra tekrar deneyin (${mesaj})` }
    }
  } else {
    const detay = await retrievePaymentDetail(String(order.iyzico_payment_id))
    if (detay.status !== 'success') {
      return { ok: false, status: 502, hata: detay.errorMessage || 'Ödeme sorgulanamadı' }
    }
    const satir = (detay.itemTransactions ?? []).find((t: any) => String(t.itemId) === productId)
    if (!satir?.paymentTransactionId) {
      return { ok: false, status: 502, hata: 'Bu kalemin ödeme satırı bulunamadı' }
    }

    iadeTutari = Number(satir.paidPrice)
    if (!Number.isFinite(iadeTutari) || iadeTutari <= 0) {
      return { ok: false, status: 502, hata: 'İade tutarı okunamadı' }
    }

    const iade = await refundPaymentLine({
      paymentTransactionId: String(satir.paymentTransactionId),
      price: String(iadeTutari),
      currency: detay.currency || 'TRY',
    })
    if (iade.status !== 'success') {
      return { ok: false, status: 502, hata: iade.errorMessage || 'iyzico iadesi başarısız' }
    }
    odemeIzi = { saglayici: 'iyzico', paymentTransactionId: String(satir.paymentTransactionId) }
  }

  // ── 2) Stok geri ────────────────────────────────────────────────────
  // Satılırken stokta olmayan adet geri eklenmez (lib/orders/stokEksigi).
  const geriEklenen = geriEklenecekAdet(order, productId, adet)
  try {
    if (geriEklenen > 0) await increaseStock(productId, geriEklenen)
  } catch (e: any) {
    // Para iade edildi; stok geri eklenemezse siparişi yine güncelleriz ama
    // panelde iz kalır. Sessizce yutmak, envanteri sessizce bozmak olurdu.
    console.error('[kısmi-iptal] yerel stok geri eklenemedi:', productId, e?.message)
  }
  const oncekiIptaller = ((order.metadata as any)?.iptal_kalemler ?? []) as unknown[]
  try {
    // Siparişin kendi satırlarıyla ve önceki kalem iptalleriyle çakışmayan sıra.
    if (geriEklenen > 0) {
      await kuyrugaEkle({ orderId, items: [{ productId, quantity: geriEklenen }], yon: 'iade', ilkSira: 1000 + oncekiIptaller.length })
      await kuyrugaIsle()
    }
  } catch (e: any) {
    console.error('[kısmi-iptal] Trendyol kuyruğu:', e?.message)
  }

  // ── 3) Sipariş kaydı ────────────────────────────────────────────────
  const kalan = kalemler.filter((_, i) => i !== indeks)
  const yeniToplam = Math.round((Number(order.total || 0) - iadeTutari) * 100) / 100
  // Para ve stok adımları saniyeler sürüyor: kayıt yazmadan hemen önce yeniden
  // okunur ki arada konan posta damgası ya da iç not silinmesin (22 Ara 2026).
  const { data: son } = await supabase.from('orders').select('metadata').eq('id', orderId).maybeSingle()
  const mevcutMeta = ((son ?? order).metadata as Record<string, unknown>) ?? {}
  const iptaller = [...oncekiIptaller]
  iptaller.push({
    productId,
    ad: kalem?.name ?? null,
    adet,
    iadeTutari,
    sebep: sebep ?? null,
    zaman: new Date().toISOString(),
    ...odemeIzi,
  })

  await supabase
    .from('orders')
    .update({
      items: kalan,
      total: Math.max(0, yeniToplam),
      metadata: { ...mevcutMeta, iptal_kalemler: iptaller },
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId)

  // ── 4) Müşteri bilgilendirmesi ──────────────────────────────────────
  let mailGonderildi = false
  try {
    const guncel = { ...order, items: kalan, total: Math.max(0, yeniToplam) }
    const { subject, html } = kalemIptalEmail(guncel, await siparisEkiGetir(guncel), {
      ad: kalem?.name ?? 'Ürün',
      adet,
      iadeTutari,
      sebep: sebep ?? null,
    })
    const gonderim = await musteriMailiGonder({
      eposta: order.guest_email,
      orderNumber: order.order_number,
      subject,
      html,
      label: 'Kalem iptali',
    })
    mailGonderildi = gonderim.gonderildi
  } catch (e: any) {
    console.error('[kısmi-iptal] müşteri maili gönderilemedi:', e?.message)
  }

  return {
    ok: true,
    iadeEdilen: iadeTutari,
    yeniToplam: Math.max(0, yeniToplam),
    kalanKalem: kalan.length,
    mailGonderildi,
  }
}
