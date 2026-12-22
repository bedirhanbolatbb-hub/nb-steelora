import { createServiceClient } from '@/lib/supabase/service'
import { urunleriTazele } from '@/lib/cache/vitrin'
import { kardesSluglar } from '@/lib/catalog/variantGroup'

/*
 * Bu dosya YALNIZ bizim veritabanımızdaki stoğu değiştirir.
 *
 * Trendyol'a stok yazımı tek yoldan yapılır: stok kuyruğu (kuyrugaEkle +
 * kuyrugaIsle) canlı Trendyol stoğunu okur ve deltayı onun üstüne uygular.
 * Buradaki her çağıran (ödeme, iptal, iade, kalem iptali) kuyruğa da yazıyor.
 *
 * 18 Kas 2026'ya kadar burada ayrıca MUTLAK değer de yazılıyordu: aynı barkoda
 * birkaç saniye arayla iki istek gidiyordu. Trendyol ilkini işledikten sonra
 * kuyruk canlı stoğu okursa ya da kuyruk isteği reddedilip yeniden denenirse
 * aynı satış iki kez düşülebiliyordu (ya da iade iki kez eklenebiliyordu).
 */

/**
 * Ürün sayfası 24 saat önbellekte duruyor: stok değişince o ürün ve listeler
 * hemen tazelensin ("Son 1 adet" ve sepete ekle doğru kalsın). Bütün site
 * DEĞİL (22 Ara 2026): her sipariş ~600 sayfanın önbelleğini boşaltıyordu
 * (ücretsiz plandaki sunucu süresi; gerekçe lib/cache/vitrin · urunleriTazele).
 */
const stokTazele = async (slug: string | null, onceki: number, yeni: number) => {
  if (!slug) return
  // Tükenen ya da geri gelen ürünün kartı başka sayfalarda, seçenek düğmesi de
  // kardeşlerinin sayfasında değişir ("8 numara" satılınca 9 numaranın sayfası).
  const degisti = onceki > 0 !== yeni > 0
  urunleriTazele([...new Set([slug, ...(degisti ? await kardesSluglar([slug]) : [])])], degisti ? [slug] : [])
}

export async function increaseStock(
  productId: string,
  quantity: number
): Promise<{ success: boolean; error?: string }> {
  const supabase = createServiceClient()

  try {
    const { data: product } = await supabase
      .from('products')
      .select('trendyol_stock, slug')
      .eq('id', productId)
      .single()

    if (!product) throw new Error('Ürün bulunamadı')

    const newStock = (product.trendyol_stock ?? 0) + quantity

    await supabase.from('products').update({ trendyol_stock: newStock }).eq('id', productId)
    await stokTazele(product.slug, Number(product.trendyol_stock) || 0, newStock)

    return { success: true }
  } catch (error: any) {
    console.error('Stock increase error:', error)
    return { success: false, error: error.message }
  }
}

export async function decreaseStock(
  productId: string,
  quantity: number
): Promise<{ success: boolean; error?: string }> {
  // Service role: payment callback has no user cookies; anon client cannot update products under typical RLS.
  const supabase = createServiceClient()

  try {
    const { data: product } = await supabase
      .from('products')
      .select('trendyol_stock, slug')
      .eq('id', productId)
      .single()

    if (!product) throw new Error('Ürün bulunamadı')

    const newStock = Math.max(0, product.trendyol_stock - quantity)

    // Supabase'de stoku güncelle
    await supabase
      .from('products')
      .update({ trendyol_stock: newStock })
      .eq('id', productId)
    await stokTazele(product.slug, Number(product.trendyol_stock) || 0, newStock)

    return { success: true }
  } catch (error: any) {
    console.error('Stock decrease error:', error)
    return { success: false, error: error.message }
  }
}
