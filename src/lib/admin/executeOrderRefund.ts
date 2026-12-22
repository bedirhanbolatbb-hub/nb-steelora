import type { SupabaseClient } from '@supabase/supabase-js'
import { kartTahsilatiniGeriVer } from '@/lib/odeme/kartIadesi'
import { increaseStock } from '@/lib/trendyol/stockUpdate'
import { kuyrugaEkle, kuyrugaIsle } from '@/lib/trendyol/stokKuyrugu'
import { havaleMi } from '@/lib/orders/siparisTipi'
import { yenidenSatilmaz } from '@/lib/iade/stok'

function lineProductId(item: any): string | null {
  const id = item?.productId ?? item?.product_id
  if (id == null || id === '') return null
  const s = String(id).trim()
  if (!s || s === 'KARGO') return null
  return s
}

export type AdminOrderRefundResult =
  | {
      ok: true
      iadeEdildi: boolean
      tutar: number
      stokEklendi: boolean
      /** Siparişte küpe ya da piercing vardı ve stoka eklenmedi (lib/iade/stok). */
      satilmayacakVar: boolean
    }
  | { ok: false; status: number; error: string; code?: string }

export type AdminOrderRefundSecenek = {
  /**
   * Para sistem dışında (ödeme kuruluşunun paneli, banka) ZATEN iade edildi.
   * Ödeme kuruluşuna istek gitmez; yalnız `payment_refunded_at` damgası atılır
   * ve bu damga sonraki her iade denemesini durdurur (çift iade koruması).
   */
  paraSistemDisinda?: boolean
  /**
   * İade gelen ürünler stoka geri eklensin mi; yönetici seçer. Ürün satılamaz
   * durumdaysa ya da stoka elle eklendiyse eklenmez. Küpe ve piercing seçim ne
   * olursa olsun eklenmez (lib/iade/stok).
   */
  stokIade?: boolean
}

/**
 * İADE onayı (Faz 15).
 *
 * Bulunan kusur: iade talebi onaylandığında yalnız `order_requests` satırı
 * "approved" işaretleniyordu — ödeme kuruluşuna iade isteği HİÇ gitmiyor, stok geri
 * eklenmiyordu. Yani müşteri panelde "iadeniz onaylandı" görüyor ama parası
 * dönmüyordu. (İPTAL yolu doğru çalışıyordu; iki yol ayrı yazılmıştı.)
 *
 * İptalden farkı: teslim edilmiş sipariş `cancelled` durumuna geçemez
 * (statusTransitions: delivered → cancelled yasak). Bu yüzden durum
 * değiştirilmez; para iadesi `payment_refunded_at` damgasıyla, stok iadesi
 * `stock_restored_at` ile kaydedilir. Panel bu damgalara bakıp "iade edildi"
 * gösterir.
 *
 * Sıra kasıtlı: önce para, sonra stok, en sonda damgalar. Her adım
 * idempotent — ikinci çağrı çift iade yapmaz.
 */
export async function executeAdminOrderRefund(
  serviceClient: SupabaseClient,
  orderId: string,
  secenek: AdminOrderRefundSecenek = {}
): Promise<AdminOrderRefundResult> {
  const { paraSistemDisinda = false, stokIade = true } = secenek

  const { data: order, error: fetchErr } = await serviceClient
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single()

  if (fetchErr || !order) {
    return { ok: false, status: 404, error: fetchErr?.message || 'Sipariş bulunamadı' }
  }

  const tutar = Number(order.total) || 0

  // Çift iade koruması.
  if (order.payment_refunded_at) {
    console.log('[admin-order-refund] idempotent — already refunded', { orderId })
    return { ok: true, iadeEdildi: true, tutar, stokEklendi: false, satilmayacakVar: false }
  }

  // Kart tahsilatı kaydı yoksa geri verilecek yer de yok (22 Ara 2026). Eskiden
  // "başarılı" dönüyordu: havaleyle ödenen iadede para hareketi olmadan
  // müşteriye "ödemeniz iade edildi" yazılıyor, sipariş de iadesiz görünüyordu.
  if (!paraSistemDisinda && !order.iyzico_payment_id) {
    return {
      ok: false,
      status: 400,
      code: 'KART_TAHSILATI_YOK',
      error: havaleMi(order)
        ? 'Bu sipariş havaleyle ödenmiş. Önce tutarı müşterinin hesabına bankadan gönderin, sonra "Para elle iade edildi" düğmesine basın.'
        : 'Bu siparişte kart tahsilatı kaydı yok. Parayı kendiniz geri gönderdiyseniz "Para elle iade edildi" düğmesini kullanın.',
    }
  }

  let iadeEdildi = false
  if (paraSistemDisinda) {
    // Para elle iade edildi: kuruluşa istek GİTMEZ. Damga yalnız boşsa yazılır.
    const { error: stampErr } = await serviceClient
      .from('orders')
      .update({ payment_refunded_at: new Date().toISOString() })
      .eq('id', orderId)
      .is('payment_refunded_at', null)
    if (stampErr) {
      console.error('[admin-order-refund] elle iade damgası yazılamadı', { orderId, stampErr })
      return { ok: false, status: 500, error: 'İade kaydı veritabanına yazılamadı', code: 'STAMP_FAILED' }
    }
    console.log('[admin-order-refund] para sistem dışında iade edildi — kuruluşa istek gönderilmedi', { orderId })
  } else {
    console.log('[admin-order-refund] refund start', {
      orderId,
      paymentId: order.iyzico_payment_id,
    })
    const refund = await kartTahsilatiniGeriVer(order)
    console.log('[admin-order-refund] refund result', {
      orderId,
      success: refund.success,
      saglayici: refund.saglayici,
      yol: refund.yol,
      error: refund.error,
    })
    if (!refund.success) {
      return { ok: false, status: 502, error: refund.error || 'Kart iadesi başarısız', code: 'REFUND_FAILED' }
    }
    iadeEdildi = true

    const { error: stampErr } = await serviceClient
      .from('orders')
      .update({ payment_refunded_at: new Date().toISOString() })
      .eq('id', orderId)
    if (stampErr) {
      console.error(
        '[admin-order-refund] CRITICAL: kart iadesi geçti ama payment_refunded_at yazılamadı',
        { orderId, stampErr }
      )
      return { ok: false, status: 500, error: 'İade kaydı veritabanına yazılamadı', code: 'STAMP_FAILED' }
    }
  }

  // İade edilen ürünler rafa döner; küpe ve piercing dönmez.
  let stokEklendi = false
  let satilmayacakVar = false
  if (stokIade && order.stock_deducted_at && !order.stock_restored_at) {
    const stokHatasi = (error: string) => ({ ok: false as const, status: 500, error, code: 'STOCK_RESTORE_FAILED' })
    const kalemler = (Array.isArray(order.items) ? (order.items as any[]) : []).flatMap((item) => {
      const productId = lineProductId(item)
      return productId ? [{ productId, quantity: Math.max(1, Number(item.quantity) || 1) }] : []
    })
    const { data: urunler, error: urunHatasi } = await serviceClient
      .from('products')
      .select('id, trendyol_category, trendyol_title, override_title')
      .in('id', kalemler.map((k) => k.productId))
    if (urunHatasi) {
      console.error('[admin-order-refund] CRITICAL: iade geçti ama ürünler okunamadı, stok eklenmedi', { orderId, urunHatasi })
      return stokHatasi('Para iade edildi ama stok geri eklenemedi. Stoku Trendyol panelinden elle düzeltin.')
    }
    const satilmaz = new Set((urunler ?? []).filter(yenidenSatilmaz).map((u) => String(u.id)))
    const donen = kalemler.filter((k) => !satilmaz.has(k.productId))
    satilmayacakVar = donen.length < kalemler.length

    for (const { productId, quantity } of donen) {
      const inc = await increaseStock(productId, quantity)
      if (!inc.success) {
        console.error('[admin-order-refund] CRITICAL: iade geçti ama stok geri eklenemedi', {
          orderId,
          productId,
          error: inc.error,
        })
        return stokHatasi(inc.error || 'Stok iadesi başarısız')
      }
    }

    if (donen.length > 0) {
      await serviceClient
        .from('orders')
        .update({ stock_restored_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('id', orderId)
      stokEklendi = true

      // Trendyol'a ters kayıt: aynı kuyruktan, delta pozitif (Faz 16B).
      try {
        await kuyrugaEkle({ orderId, items: donen, yon: 'iade' })
        await kuyrugaIsle()
      } catch (kuyrukHata: any) {
        console.error('[admin-order-refund] stok kuyruğu hatası (iade etkilenmedi):', kuyrukHata?.message)
      }
    }
  }

  console.log('[admin-order-refund] success', { orderId, iadeEdildi, stokEklendi, satilmayacakVar })
  return { ok: true, iadeEdildi, tutar, stokEklendi, satilmayacakVar }
}
