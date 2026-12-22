import type { SupabaseClient } from '@supabase/supabase-js'
import { kartTahsilatiniGeriVer } from '@/lib/odeme/kartIadesi'
import { increaseStock } from '@/lib/trendyol/stockUpdate'
import { kuyrugaEkle, kuyrugaIsle } from '@/lib/trendyol/stokKuyrugu'
import { validateOrderStatusTransition } from '@/lib/orders/statusTransitions'
import { indirimHakkiniGeriVer } from '@/lib/kuponlar/geriVer'
import { geriEklenecekAdet } from '@/lib/orders/stokEksigi'

function lineProductId(item: any): string | null {
  const id = item?.productId ?? item?.product_id
  if (id == null || id === '') return null
  const s = String(id).trim()
  if (!s || s === 'KARGO') return null
  return s
}

export type AdminOrderCancelResult =
  | { ok: true }
  | { ok: false; status: number; error: string; code?: string }

/**
 * Full admin cancel path: validation, card refund when applicable (Tosla; legacy iyzico), stock restore, status → cancelled.
 * Shared by PATCH /api/admin/orders/[id] and order request approval.
 */
export async function executeAdminOrderCancellation(
  serviceClient: SupabaseClient,
  orderId: string
): Promise<AdminOrderCancelResult> {
  const { data: existing, error: fetchErr } = await serviceClient
    .from('orders')
    .select('*')
    .eq('id', orderId)
    .single()

  if (fetchErr || !existing) {
    return { ok: false, status: 404, error: fetchErr?.message || 'Sipariş bulunamadı' }
  }

  if (existing.status === 'cancelled') {
    console.log('[admin-order-cancel] idempotent — already cancelled', { orderId })
    return { ok: true }
  }

  // Faz 30: kargo gönderisi oluşturulmuşsa iptal edilemez. Paket kargodayken
  // siparişi iptal etmek, parayı iade edip malı da göndermek demekti. Geçiş
  // matrisi 'shipped → cancelled'a izin verdiği için tek engel burasıdır.
  const { data: acikGonderi } = await serviceClient
    .from('shipments')
    .select('id, provider_shipment_id, status')
    .eq('order_id', orderId)
    .is('cancelled_at', null)
    // Kayıp ya da bize dönen pakette tek çözüm para iadesi ya da yeni gönderi.
    .not('status', 'in', '(kayip,iade_surecinde)')
    .limit(1)
    .maybeSingle()
  if (acikGonderi) {
    return {
      ok: false,
      status: 409,
      error:
        `Kargo gönderisi oluşturulmuş (${acikGonderi.provider_shipment_id}) — sipariş iptal edilemez. ` +
        'Önce kargo bölümünden gönderiyi iptal edin, sonra siparişi iptal edebilirsiniz.',
    }
  }

  const cancelErr = validateOrderStatusTransition(existing.status, 'cancelled')
  if (cancelErr) {
    console.warn('[admin-order-cancel] rejected', { orderId, reason: cancelErr })
    return { ok: false, status: 400, error: cancelErr }
  }

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  }

  const needsRefund =
    ['paid', 'preparing', 'shipped'].includes(existing.status) && Boolean(existing.iyzico_payment_id)

  // Double-refund guard: payment_refunded_at set → skip card refund.
  if (needsRefund && !existing.payment_refunded_at) {
    console.log('[admin-order-cancel] refund start', {
      orderId,
      paymentId: existing.iyzico_payment_id,
    })
    const refund = await kartTahsilatiniGeriVer(existing)
    console.log('[admin-order-cancel] refund result', {
      orderId,
      success: refund.success,
      saglayici: refund.saglayici,
      yol: refund.yol,
      error: refund.error,
    })
    if (!refund.success) {
      return {
        ok: false,
        status: 502,
        error: refund.error || 'Kart iadesi başarısız',
      }
    }

    const { error: refundStampErr } = await serviceClient
      .from('orders')
      .update({ payment_refunded_at: new Date().toISOString() })
      .eq('id', orderId)

    if (refundStampErr) {
      console.error(
        '[admin-order-cancel] CRITICAL: refund API succeeded but payment_refunded_at DB update failed',
        { orderId, refundStampErr }
      )
      return {
        ok: false,
        status: 500,
        error: 'İade kaydı veritabanına yazılamadı',
      }
    }
  }

  // Double stock-restore guard: stock_restored_at set → skip increaseStock loop.
  if (existing.stock_deducted_at && !existing.stock_restored_at) {
    console.log('[admin-order-cancel] stock restore start', { orderId })
    // Kayıp paketteki ürün elde değildir: stoğa eklenirse olmayan parça iki mağazada
    // yeniden satışa çıkardı (22 Ara 2026).
    const { data: kayipPaket } = await serviceClient
      .from('shipments')
      .select('id')
      .eq('order_id', orderId)
      .eq('status', 'kayip')
      .is('cancelled_at', null)
      .limit(1)
      .maybeSingle()
    // Satılırken stokta olmayan adet de geri eklenmez (lib/orders/stokEksigi).
    const items = (Array.isArray(existing.items) && !kayipPaket ? (existing.items as any[]) : []).flatMap((item) => {
      const productId = lineProductId(item)
      if (!productId) return []
      const quantity = geriEklenecekAdet(existing, productId, Math.max(1, Number(item.quantity) || 1))
      return quantity > 0 ? [{ productId, quantity }] : []
    })
    let restoredLines = 0
    for (const { productId: pid, quantity: qty } of items) {
      const inc = await increaseStock(pid, qty)
      console.log('[admin-order-cancel] stock restore line', {
        orderId,
        productId: pid,
        quantity: qty,
        success: inc.success,
        error: inc.error,
      })
      if (!inc.success) {
        console.error(
          '[admin-order-cancel] CRITICAL: card refund may have completed but stock restore failed',
          { orderId, productId: pid, error: inc.error }
        )
        return {
          ok: false,
          status: 500,
          error: inc.error || 'Stok iadesi başarısız',
          code: 'STOCK_RESTORE_FAILED',
        }
      }
      restoredLines += 1
    }
    if (restoredLines === 0) {
      console.warn('[admin-order-cancel] stock restore: no product lines to restore', { orderId })
    }
    if (restoredLines > 0) updateData.stock_restored_at = new Date().toISOString()
    console.log('[admin-order-cancel] stock restore complete', { orderId, restoredLines })

    try {
      await indirimHakkiniGeriVer(serviceClient, existing)
    } catch (e) {
      console.error('[admin-order-cancel] kupon geri verilemedi (iptal etkilenmedi):', e instanceof Error ? e.message : e)
    }

    // Trendyol'a ters kayıt: aynı kuyruktan, delta pozitif (Faz 16B).
    try {
      await kuyrugaEkle({ orderId, items, yon: 'iade' })
      await kuyrugaIsle()
    } catch (kuyrukHata: any) {
      console.error('[admin-order-cancel] stok kuyruğu hatası (iptal etkilenmedi):', kuyrukHata?.message)
    }
  } else {
    console.log('[admin-order-cancel] stock restore skip', {
      orderId,
      stock_deducted_at: existing.stock_deducted_at,
      stock_restored_at: existing.stock_restored_at,
    })
  }

  updateData.status = 'cancelled'

  const { error } = await serviceClient.from('orders').update(updateData).eq('id', orderId)

  if (error) {
    console.error('[admin-order-cancel] final order update failed', { orderId, error })
    return { ok: false, status: 500, error: error.message }
  }

  console.log('[admin-order-cancel] success', { orderId })
  return { ok: true }
}
