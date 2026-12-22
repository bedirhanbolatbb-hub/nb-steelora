import { createPublicClient } from '@/lib/supabase/public'
import { CATEGORIES, ERKEK_SAYFALARI, MALZEME_SAYFALARI, kategoriyeUyuyor } from '@/lib/catalog/categories'
import { LISTING_COLUMNS, kartAlanlari, malzemeyeGoreSuz } from '@/lib/catalog/listing'
import { adHarfi, getGroupKey, secenekSayisiEkle, type GroupableProduct } from '@/lib/catalog/variants'
import { rehberDuzMetin } from '@/lib/metin/kategoriRehberi'

/**
 * Küratörlü koleksiyonlar (collections tablosu).
 *
 * Üyelik tek kaynaktan gelir: collections.product_ids. products.collection_id
 * kolonu tabloda duruyor ama tamamen boş (520/520 null), bu yüzden hiç okunmaz.
 * Ürünler products_display üzerinden çekilir — o görünüm zaten is_active=true
 * filtresini içerdiği için pasife düşen ürün koleksiyonda listelenmez.
 *
 * Ad ve açıklama admin verisidir; kod bunları değiştirmez, çevirmez, kısaltmaz.
 * Anasayfa şeridinde yalnız GÖSTERİM sırasında ilk cümle alınır (bkz.
 * firstSentence) — veriye dokunulmaz.
 */
export type CollectionRow = {
  id: string
  slug: string
  name: string
  description: string | null
  image_url: string | null
  product_ids: string[] | null
}

export type CollectionCard = {
  slug: string
  name: string
  description: string | null
  cover: string | null
  productCount: number
}

/** Görsel: koleksiyonun kendi görseli, yoksa ilk aktif ürününün görseli. */
function coverFrom(collection: CollectionRow, byId: Map<string, any>): string | null {
  if (collection.image_url) return collection.image_url
  for (const id of collection.product_ids || []) {
    const image = byId.get(id)?.display_images?.[0]
    if (image) return image
  }
  return null
}

/** Şeritte tek cümle gösterilir; metin veritabanında olduğu gibi kalır. */
export function firstSentence(text: string | null): string {
  if (!text) return ''
  // Bağlantının içindeki nokta ya da soru işareti cümleyi bitirmez.
  const match = text.match(/^(?:\[[^\]]+\]\([^)]*\)|[^.!?])+[.!?]/)
  return (match ? match[0] : text).trim()
}

/**
 * Uzun açıklamayı ikiye böler (24 Kas 2026). Koleksiyon sayfasında uzun bir
 * paragraf ürünleri telefonda ilk ekranın altına itiyordu; arama motoru
 * açıklaması da 500+ karakter oluyordu. Eşiği aşan açıklamada üstte yalnız
 * giriş cümlesi, kalan metin ürünlerin altında gösterilir. Kısa açıklamalar
 * bölünmez. Veri değişmez — yalnız gösterim.
 *
 * Metinde [görünen metin](/site-içi-yol) yazılabilir (22 Ara 2026); koleksiyon
 * sayfasında bağlantı olur (RehberMetni).
 */
export const UZUN_ACIKLAMA_ESIGI = 200

export function aciklamaBol(text: string | null): { giris: string; devam: string | null } {
  const tam = (text ?? '').trim()
  if (tam.length <= UZUN_ACIKLAMA_ESIGI) return { giris: tam, devam: null }
  const giris = firstSentence(tam)
  const devam = tam.slice(giris.length).trim()
  if (!giris || !devam) return { giris: tam, devam: null }
  return { giris, devam }
}

/** Bağlantı yazımı olmadan giriş cümlesi: meta, şema, ana sayfa şeridi, llms.txt. */
export const aciklamaGirisi = (text: string | null): string => rehberDuzMetin(aciklamaBol(text).giris)

export type SeckiKisayolu = { href: string; ad: string; adet: number }

/**
 * Seçkiden takı türlerine geçiş (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: en çok ziyaretçinin geldiği 316L seçkisi 99 kartlık, 23 ekran
 * boyu karışık bir listeydi; yalnız küpe isteyen hepsini geziyor, sona gelen
 * için devam yolu yoktu (sayfada ürün dışı bağlantı sayısı 0).
 *
 * En az iki ürünü olan türler, seçkideki ağırlık sırasıyla. Hepsi çelik olan
 * seçkide hedef yalnız çelik listesidir. Sayı, açılacak sayfadaki kart sayısı.
 */
export function seckiKisayollari(urunler: GroupableProduct[], katalog: GroupableProduct[]): SeckiKisayolu[] {
  const kart = (liste: GroupableProduct[]) => new Set(liste.map(getGroupKey)).size
  if (urunler.length === 0) return []
  if (urunler.every((u) => u.gender === 'men')) {
    return [
      ...ERKEK_SAYFALARI.map((k) => ({
        href: `/kategori/${k.slug}`,
        ad: k.title,
        adet: kart(katalog.filter((u) => kategoriyeUyuyor(k, u))),
      })).filter((k) => k.adet > 1),
      { href: '/kategori/erkek', ad: 'Erkek takıları', adet: kart(katalog.filter((u) => u.gender === 'men')) },
    ]
  }

  // Küpe seti küpedir; "Setler" yalnız kolye, bileklik ve küpeden oluşan sette.
  const turler = CATEGORIES.filter((k) => k.patterns || k.titlePatterns)
  const turu = (u: GroupableProduct) => turler.find((k) => kategoriyeUyuyor(k, u))
  const celikler = malzemeyeGoreSuz(urunler, 'celik').length === urunler.length
  return turler
    .map((k) => ({ k, seckide: urunler.filter((u) => turu(u) === k).length }))
    .filter(({ seckide }) => seckide > 1)
    .sort((a, b) => b.seckide - a.seckide)
    .map(({ k }) => {
      const tumu = katalog.filter((u) => kategoriyeUyuyor(k, u))
      const celik = malzemeyeGoreSuz(tumu, 'celik')
      // Piercinglerin tamamı çelik: ayrı bir çelik listesi yok, gerek de yok.
      if (!celikler || celik.length === tumu.length) return { href: `/kategori/${k.slug}`, ad: k.title, adet: kart(tumu) }
      const sayfa = MALZEME_SAYFALARI.find((m) => m.ust === k.slug && m.malzeme === 'celik')
      return {
        href: sayfa ? `/kategori/${sayfa.slug}` : `/kategori/${k.slug}?malzeme=celik`,
        ad: `Çelik ${k.title.toLocaleLowerCase('tr-TR')}`,
        adet: kart(sayfa ? celik.filter((u) => kategoriyeUyuyor(sayfa, u)) : celik),
      }
    })
}

/** Aktif koleksiyonlar, admin sırasıyla; kapak görseli ve aktif ürün sayısıyla. */
export async function getCollectionCards(): Promise<CollectionCard[]> {
  try {
    const supabase = createPublicClient()
    const { data: collections } = await supabase
      .from('collections')
      .select('id, slug, name, description, image_url, product_ids')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })

    if (!collections?.length) return []

    const allIds = [...new Set(collections.flatMap((c: any) => c.product_ids || []))]
    let byId = new Map<string, any>()

    if (allIds.length > 0) {
      const { data: products } = await supabase
        .from('products_display')
        .select('id, display_images')
        .in('id', allIds)
      byId = new Map((products || []).map((p: any) => [p.id, p]))
    }

    return (collections as CollectionRow[]).map((c) => ({
      slug: c.slug,
      name: c.name,
      description: c.description,
      cover: coverFrom(c, byId),
      productCount: (c.product_ids || []).filter((id) => byId.has(id)).length,
    }))
  } catch {
    // Koleksiyonlar alınamazsa şerit ve footer bağlantıları basılmaz.
    return []
  }
}

/** Tek koleksiyon + üyeleri (admin sırasında, yalnız aktif olanlar). */
export async function getCollection(
  slug: string
): Promise<{ collection: CollectionRow; products: any[]; cover: string | null; kisayollar: SeckiKisayolu[] } | null> {
  // Çerezsiz istemci: koleksiyon verisi herkese açık; çerez okuyan istemci
  // sayfayı her istekte yeniden çizdiriyordu (bkz. lib/supabase/public).
  const supabase = createPublicClient()

  const { data: collection, error } = await supabase
    .from('collections')
    .select('id, slug, name, description, image_url, product_ids')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()

  // 22 Ara 2026: okuma hatası "böyle bir seçki yok" sayılınca bir anlık kesinti
  // 404 olarak 24 saat önbellekte kalıyordu. Hata fırlatılırsa Next son sağlam
  // sayfayı sunmayı sürdürür ve sonraki istekte yeniden dener.
  if (error) throw new Error(`Seçki okunamadı (${slug}): ${error.message}`)
  if (!collection) return null

  const ids = (collection as CollectionRow).product_ids || []
  if (ids.length === 0) {
    return { collection: collection as CollectionRow, products: [], cover: collection.image_url, kisayollar: [] }
  }

  // İkinci sorgu yalnız gruplama alanları: seçenek sayısı ve tür kısayolları
  // seçkinin değil satıştaki bütün ürünlerin sayısıdır. Sayfa önbellekten
  // verilir; sorgu ziyaret başına değil, üretimde bir kez çalışır.
  const [uyeler, satistakiler] = await Promise.all([
    supabase.from('products_display').select(LISTING_COLUMNS).in('id', ids),
    supabase.from('products_display').select('id, display_title, display_price, trendyol_category, gender, material_type'),
  ])
  const urunHatasi = uyeler.error ?? satistakiler.error
  if (urunHatasi) throw new Error(`Seçki ürünleri okunamadı (${slug}): ${urunHatasi.message}`)
  const katalog = (satistakiler.data ?? []) as unknown as GroupableProduct[]
  const kartlar = ((uyeler.data ?? []) as unknown as GroupableProduct[]).map(kartAlanlari)

  const byId = new Map(secenekSayisiEkle(kartlar, katalog).map((p) => [p.id, p]))
  // Admin'in dizdiği sıra korunur.
  const dizili = ids.map((id) => byId.get(id)).filter((p) => p !== undefined)
  // Aynı takının harfleri seçkide ayrı ayrı duruyorsa kart harfini yazar: seçenek
  // sayısı basılan kartta harf gizlenir, "Harf Kolye"nin 58 kartı 4 ad taşıyordu.
  const kacKart = new Map<string, number>()
  for (const p of dizili) kacKart.set(getGroupKey(p), (kacKart.get(getGroupKey(p)) ?? 0) + 1)
  const products = dizili.map((p) =>
    adHarfi(p.display_title) && kacKart.get(getGroupKey(p))! > 1 ? { ...p, option_count: 0 } : p
  )

  return {
    collection: collection as CollectionRow,
    products,
    cover: coverFrom(collection as CollectionRow, byId),
    kisayollar: seckiKisayollari(products as GroupableProduct[], katalog),
  }
}
