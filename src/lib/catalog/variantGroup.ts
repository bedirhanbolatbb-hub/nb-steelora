import { cache } from 'react'
import { createPublicClient } from '@/lib/supabase/public'
import { createServiceClient } from '@/lib/supabase/service'
import { dizinHedefi } from './dizinHedefi'
import { adHarfi, getGroupKey, hasDistinctLabels, kartAdi, normalizeTitle, takiTuru } from './variants'

export type VariantMember = {
  id: string
  slug: string
  display_title: string
  trendyol_title: string | null
  display_images: string[] | null
  trendyol_stock: number | null
  /** Yüzükte ölçü, harf takısında adın sonundaki harf. */
  variant_label: string | null
  created_at: string | null
}

/** Grup sorgusunun okuduğu alanlar — gruplama anahtarı + kapak kuralı için gerekli. */
const GRUP_ALANLARI =
  'id, slug, display_title, trendyol_title, display_images, display_price, trendyol_stock, trendyol_category, gender, created_at, variant_label'

/**
 * Ürünün grup üyelerini tek sorguda getirir.
 * Önce ucuz eşitliklerle aday kümesi, sonra normalize başlıkla kesin eşleşme.
 *
 * Okuma düşerse hata yukarı gider (22 Ara 2026): seçeneksiz ya da yanlış
 * canonical'lı bir sayfa yedi gün önbellekte kalmasın, eldeki eski sayfa verilsin.
 * Üst veri ile sayfa aynı ürün nesnesini verir, sorgu bir kez gider (`cache`).
 */
const grupUyeleri = cache(async (product: any): Promise<any[]> => {
  let query = createPublicClient()
    .from('products_display')
    .select(GRUP_ALANLARI)
    .eq('display_price', product.display_price)

  query = product.trendyol_category
    ? query.like('trendyol_category', `%${takiTuru(product.trendyol_category)}`)
    : query.is('trendyol_category', null)

  query = product.gender ? query.eq('gender', product.gender) : query.is('gender', null)

  const { data: candidates, error } = await query
  if (error) throw new Error(`Ürün grubu okunamadı (${product.slug}): ${error.message}`)

  const key = getGroupKey(product)
  return (candidates || []).filter((c: any) => getGroupKey(c) === key)
})

/**
 * Ürünün grubundaki üyeleri döner (başlık + kategori + fiyat + gender aynı).
 * PDP'de bir kez çağrılır; sonuç hem galeri altındaki küçük resim şeridi hem de
 * satın alma kolonundaki beden çipleri için kullanılır.
 */
export async function getVariantGroup(product: any): Promise<{
  members: VariantMember[]
  useLabels: boolean
}> {
  const members = (await grupUyeleri(product))
    .map((u: any) => ({ ...u, variant_label: u.variant_label ?? adHarfi(u.display_title) }))
    .sort((a: any, b: any) => {
      const labelA = (a.variant_label ?? '').trim()
      const labelB = (b.variant_label ?? '').trim()
      if (labelA && labelB) return labelA.localeCompare(labelB, 'tr', { numeric: true })
      return new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime()
    }) as VariantMember[]

  if (members.length < 2) return { members: [], useLabels: false }

  return { members, useLabels: hasDistinctLabels(members) }
}

/**
 * Verilen ürünlerle AYNI ADI taşıyan bütün ürünlerin adresleri (kendileri dâhil).
 * Ölçü, harf ve renk düğmeleri kardeş sayfalarda da durduğu için ad, fiyat ya da
 * "stokta var mı" değişince onlar da tazelenir. Ada bakılır, gruba değil: fiyatı
 * değişen ölçü gruptan ayrılır, eski kardeşlerinin düğmeleri de değişmiştir.
 * Okunamazsa boş döner.
 */
export async function kardesSluglar(sluglar: string[]): Promise<string[]> {
  if (sluglar.length === 0) return []
  const { data } = await createServiceClient().from('products_display').select('slug, display_title').limit(2000)
  const ad = (u: { display_title: string | null }) => normalizeTitle(kartAdi(u.display_title))
  const istenen = new Set(sluglar)
  const urunler = (data ?? []).filter((u) => u.slug)
  const adlar = new Set(urunler.filter((u) => istenen.has(u.slug)).map(ad))
  return urunler.filter((u) => adlar.has(ad(u))).map((u) => u.slug as string)
}

/**
 * Arama motoruna bildirilen sayfanın (canonical) adresi.
 *
 * Aynı başlık + tür + fiyat + gender'a sahip kardeş sayfalar birbirinin
 * kopyası; Search Console bu yüzden 46 sayfayı "kopya" diye elemişti (Faz 18).
 * Aynı renk ve harfteki kardeşler grubun kapağını gösterir, rengi ya da harfi
 * farklı olan kendini (22 Ara 2026, ./dizinHedefi — site haritası da aynı
 * kuralı kullanır).
 */
export async function grupDizini(product: any): Promise<string> {
  const kendi = String(product?.slug ?? '')
  const uyeler = await grupUyeleri(product)
  if (uyeler.length < 2) return kendi

  // Renk vitrin görünümünde yok; yalnız çok üyeli grupta okunur.
  const { data, error } = await createServiceClient()
    .from('products')
    .select('id, trendyol_color')
    .in('id', uyeler.map((u) => u.id))
  if (error) throw new Error(`Ürün renkleri okunamadı (${kendi}): ${error.message}`)
  const renk = new Map((data ?? []).map((u) => [u.id as string, u.trendyol_color as string | null]))
  const renkli = uyeler.map((u) => ({ ...u, trendyol_color: renk.get(u.id) ?? null }))
  const bu = renkli.find((u) => u.id === product.id)
  return String((bu && dizinHedefi(bu, renkli)?.slug) || kendi)
}
