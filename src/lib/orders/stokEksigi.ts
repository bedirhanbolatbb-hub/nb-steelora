import { createServiceClient } from '@/lib/supabase/service'
import type { SiparisSatiri } from './siparisTipi'

/**
 * Satılan ama elde olmayan adet — orders.metadata.stok_eksik[ürün] (22 Ara 2026).
 *
 * KUSUR: son parça Trendyol'da az önce satılmışken siteden de sipariş gelebilir
 * (bizdeki stok günde bir kez tazelenir). Stok 0'ın altına inmediği için bu hiçbir
 * yerde görünmüyordu; sipariş iptal edilince de tam adet geri ekleniyor, olmayan
 * parça iki mağazada yeniden satışa çıkıyordu.
 *
 * Eksik, stok kuyruğu canlı Trendyol stoğunu okurken bulunur (stokKuyrugu) ve
 * siparişe yazılır: panel siparişte uyarır, iptal ve ürün çıkarma yalnız
 * gerçekten düşen adedi geri ekler. Teslimden sonraki iadede geçmez: geri gelen
 * ürün eldedir, tam adet eklenir (lib/admin/executeOrderRefund).
 */
type Okunan = Pick<SiparisSatiri, 'status' | 'metadata'>

export function eksikAdet(o: Okunan, productId: string): number {
  return Math.max(0, Number(o.metadata?.stok_eksik?.[productId]) || 0)
}

/** İptal edilen siparişte ya da çıkarılan üründe stoğa geri eklenecek adet (0 olabilir). */
export function geriEklenecekAdet(o: Okunan, productId: string, adet: number): number {
  // Paket yola çıktıysa ürün eldeydi; eksik yalnız gönderilmemiş siparişte geçerli.
  if (o.status === 'shipped' || o.status === 'delivered') return adet
  return Math.max(0, adet - eksikAdet(o, productId))
}

type SatisSatiri = { order_id: string | null; product_id: string | null; direction: string; delta: number }

/**
 * Aynı üründe birkaç satış birlikte işlenmişse eksik, en yeni siparişten
 * başlayarak dağıtılır: elde olan parça önce sipariş verenindir.
 * `satirlar` oluşma sırasındadır (eskiden yeniye).
 */
export function eksigiDagit(satirlar: SatisSatiri[], eksik: number): { orderId: string; productId: string; adet: number }[] {
  const cikti: { orderId: string; productId: string; adet: number }[] = []
  let kalan = eksik
  for (const s of [...satirlar].reverse()) {
    if (kalan <= 0) break
    if (s.direction !== 'satis' || !s.order_id || !s.product_id) continue
    const adet = Math.min(kalan, Math.max(0, -Number(s.delta) || 0))
    if (adet <= 0) continue
    kalan -= adet
    cikti.push({ orderId: s.order_id, productId: s.product_id, adet })
  }
  return cikti
}

export async function stokEksigiYaz(orderId: string, productId: string, adet: number): Promise<void> {
  const supabase = createServiceClient()
  const { data } = await supabase.from('orders').select('metadata').eq('id', orderId).maybeSingle()
  if (!data) return
  const meta = (data.metadata as SiparisSatiri['metadata']) ?? {}
  await supabase
    .from('orders')
    .update({ metadata: { ...meta, stok_eksik: { ...(meta.stok_eksik ?? {}), [productId]: adet } } })
    .eq('id', orderId)
}
