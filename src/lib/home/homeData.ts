import { cache } from 'react'
import { createServiceClient } from '@/lib/supabase/service'
import { kisaAd } from '@/lib/yorum/yorumlar'
import { MAX_SECTION_ITEMS } from './sections'
import { slaytDurumu } from './slaytGunu'
import { LISTING_COLUMNS, kartAlanlari } from '@/lib/catalog/listing'
import { CATEGORIES, kategoriyeUyuyor } from '@/lib/catalog/categories'
import { secenekSayisiEkle } from '@/lib/catalog/variants'
import { okumaSuresi } from '@/lib/blog/kategori'
import { firstSentence, type CollectionCard } from '@/lib/collections'
import { vitrinIndirimiGetir, type VitrinIndirimi } from '@/lib/campaigns/vitrinIndirimi'

/**
 * Anasayfanın TEK veri katmanı (Faz 9A — logo gecikmesi düzeltmesi).
 *
 * Eski yol istek başına ~15 ardışık Supabase sorgusuydu (CategoryRail'de
 * kategori başına döngü dahil) + soğukta hero blur'u için görsel indirme;
 * canlıda 4-8 sn TTFB ölçüldü. Yeni yol:
 *   - TÜM sorgular tek Promise.all'da (soğukta ~tek gidiş-dönüş süresi),
 *   - sonuç süreç içi TTL önbelleğinde (5 dk — panel "birkaç dakikada
 *     güncellenir" sözleşmesiyle aynı),
 *   - blur istek yolunda ÜRETİLMEZ: slayt kaydında hesaplanıp veride durur.
 * Anasayfa çerez okuyan layout yüzünden dinamik kalır; veri katmanı çereze
 * bakmadığı için bu önbellek isteğe değil sürece bağlıdır.
 */

export type HeroSlide = {
  id: string
  image_url: string
  image_blur: string | null
  /** Faz 12: kayıt anında üretilen duyarlı kopyalar (lib/gorselVaryant). */
  image_varyant?: { w: number; url: string }[] | null
  /** Faz 12: kadraj odağı — fotoğrafta takının durduğu yer. */
  odak?: 'ust' | 'orta' | 'alt' | null
  /**
   * Kasım 2026: 'tam' = görsel tam genişlik, yazı görselin üstünde (kampanya
   * düzeni). Yoksa ya da 'bolunmus' ise yazı yanda/üstte ayrı alanda.
   */
  yerlesim?: 'tam' | 'bolunmus' | null
  /** Tam düzende telefona ayrı dikey görsel; yoksa ana görsel kırpılır. */
  image_mobil_url?: string | null
  image_mobil_blur?: string | null
  image_mobil_varyant?: { w: number; url: string }[] | null
  /**
   * Görsel yapay zekâ ile üretildiyse true (Kasım 2026). Vitrinde görselin
   * köşesinde "Görsel yapay zekâ ile üretilmiştir" notu basılır: 1 Ağustos
   * 2026'dan beri reklamda insandan ayırt edilemeyen yapay zekâ karakteri
   * kullanılıyorsa bunun açıkça belirtilmesi zorunlu. Panel: Kürasyon.
   */
  yapay_zeka?: boolean | null
  eyebrow: string
  title: string
  subtitle: string
  cta_label: string
  target_type: 'collection' | 'category' | 'product' | 'url'
  target_value: string
  is_active: boolean
  /** Gösterileceği günler (lib/home/slaytGunu); boşsa sınırsız. */
  baslangic?: string | null
  bitis?: string | null
}

export type HomeData = {
  content: Record<string, string>
  slides: (HeroSlide & { href: string | null })[]
  featured: any[]
  newArrivals: any[]
  collections: CollectionCard[]
  /** Vitrin bandı — kampanya değil, basılacak metin/hedef (Faz 20). */
  bant: { metin: string; hedef: string; bitis: string | null } | null
  /**
   * Bandın kaynağı olan kampanyanın kendisi (Kasım 2026): ilk ekran, tüm
   * ürünlerde geçerli koşulsuz indirimi tarihleriyle birlikte büyük yazar.
   */
  kampanya: VitrinIndirimi | null
  categoryImages: Record<string, string | null>
  blogPosts: any[]
  /** Onaylı gerçek yorumlar (Faz 11D) — 3'ten azsa vitrin bölümü basılmaz. */
  yorumlar: VitrinYorumu[]
  /** Onaylı yorumu olan ürün 8'i bulunca dolar; azsa boş (bölüm görünmez). */
  cokBegenilenler: any[]
  /** Panelden yönetilen Instagram kareleri; boşsa bölüm görünmez. */
  instagram: { image_url: string; link: string }[]
}

export type VitrinYorumu = {
  id: string
  ad: string
  puan: number
  baslik: string | null
  metin: string
  dogrulanmis: boolean
  urunAd: string
  urunSlug: string | null
}

/** Slayt hedefini vitrin adresine çevirir; geçersiz hedef null (link üretilmez). */
function hedefHref(
  slide: HeroSlide,
  aktifKoleksiyonlar: Set<string>,
  aktifUrunSluglari: Set<string>
): string | null {
  const v = (slide.target_value || '').trim()
  if (!v) return null
  switch (slide.target_type) {
    case 'collection':
      return aktifKoleksiyonlar.has(v) ? `/koleksiyon/${v}` : null
    case 'category':
      return CATEGORIES.some((c) => c.slug === v) ? `/kategori/${v}` : null
    case 'product':
      return aktifUrunSluglari.has(v) ? `/urun/${v}` : null
    case 'url':
      return v.startsWith('/') || v.startsWith('https://') ? v : null
  }
}

async function yukle(): Promise<HomeData> {
  const supabase = createServiceClient()

  // Vitrin bandı ve kart fiyatları AYNI kaynaktan (Faz 20): kod gerektiren
  // ve kişiye özel kupon şablonları burada zaten elenmiş oluyor.
  const vitrin = await vitrinIndirimiGetir()

  const [
    contentRes,
    settingsRes,
    poolRes,
    collectionsRes,
    blogRes,
    yorumRes,
  ] = await Promise.all([
    supabase.from('site_content').select('key, value'),
    supabase.from('homepage_settings').select('section, product_ids, payload'),
    // Ortak havuz: dolgu + kategori kapak fallback'i + kürasyon çözümü.
    supabase
      .from('products_display')
      .select(`${LISTING_COLUMNS}, trendyol_images`)
      .order('created_at', { ascending: false })
      .limit(600),
    supabase
      .from('collections')
      .select('id, slug, name, description, image_url, product_ids')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('blog_posts')
      .select('id, title, slug, cover_image, content')
      .eq('published', true)
      .order('published_at', { ascending: false })
      .limit(3),
    supabase
      .from('reviews')
      .select('id, guest_name, rating, title, body, is_verified_purchase, created_at, products(slug, override_title, trendyol_title)')
      .eq('is_approved', true)
      .eq('is_verified_purchase', true)
      .order('created_at', { ascending: false })
      .limit(9),
  ])

  // 22 Ara 2026: okunamayan havuz "ürün yok" sayılınca ana sayfa bir saat boş
  // kalıyordu. Hata fırlatılırsa Next son sağlam sayfayı sunmayı sürdürür.
  const hata = contentRes.error ?? settingsRes.error ?? poolRes.error
  if (hata) throw new Error(`Ana sayfa verisi okunamadı: ${hata.message}`)

  const content = Object.fromEntries((contentRes.data || []).map((r: any) => [r.key, r.value ?? '']))
  const pool: any[] = poolRes.data || []
  const poolById = new Map(pool.map((p) => [p.id, p]))
  // Kartlara yalnız kart alanları ve seçenek sayısı gider.
  const kartlar = new Map(secenekSayisiEkle(pool.map(kartAlanlari), pool).map((p) => [p.id, p]))

  const settings = new Map<string, { product_ids: string[]; payload: any }>()
  for (const row of settingsRes.data || []) {
    settings.set(row.section, {
      product_ids: (row.product_ids || []) as string[],
      payload: row.payload ?? null,
    })
  }

  // ── Küratörlü bölümler: TEK KAYNAK panel (Faz 11B-ek, BB kararı) ──
  //
  // ESKİSİ: liste 8'den kısaysa havuzdan (en yeni) SESSİZCE tamamlanıyor,
  // bölümler arası grup tekilleştirmesi de uygulanıyordu. Canlıda ölçülen
  // sonuç: BB 4 ürün seçti, vitrinde 8 çıktı — 4'ü BB'nin hiç seçmediği
  // ürünler ("Leopar Desenli Küpe", "Mektup Tüy Kolye"); üstelik dolgu
  // Yeni Gelenler'deki seçili bir ürünün grubunu çaldığı için BB'nin
  // seçtiği ürün oradan da düştü. Panelde başka, sitede başka liste.
  //
  // YENİ KURAL: panel ne diyorsa vitrin onu basar. Dolgu yok, bölümler
  // arası eleme yok; BB aynı ürünü iki bölüme bilerek koyarsa ikisinde de
  // çıkar. Havuzda olmayan (pasife düşmüş) ürün basılmaz — panel o ürünü
  // zaten uyarı rozetiyle gösteriyor. Liste boşsa bölüm vitrinde çıkmaz
  // (page.tsx length > 0 koşuluyla zaten gizliyor).
  const bolumSec = (section: string): any[] => {
    const curated = (settings.get(section)?.product_ids || []).slice(0, MAX_SECTION_ITEMS)
    return curated.map((id) => kartlar.get(id)).filter(Boolean)
  }

  const featured = bolumSec('featured')
  const newArrivals = bolumSec('new_arrivals')

  // ── Koleksiyon kartları (kapak: image_url > ilk aktif üyenin görseli) ──
  const collections: CollectionCard[] = (collectionsRes.data || []).map((c: any) => {
    let cover: string | null = c.image_url || null
    if (!cover) {
      for (const id of c.product_ids || []) {
        const img = poolById.get(id)?.display_images?.[0]
        if (img) {
          cover = img
          break
        }
      }
    }
    return {
      slug: c.slug,
      name: c.name,
      description: c.description,
      cover,
      productCount: (c.product_ids || []).filter((id: string) => poolById.has(id)).length,
    }
  })

  // ── Kategori kapakları: payload.image_url > panel ürün seçimi > havuzdan ilk uygun ──
  const categoryImages: Record<string, string | null> = {}
  for (const def of CATEGORIES) {
    const row = settings.get(`category_${def.slug}`)
    const yuklenen = row?.payload?.image_url
    if (typeof yuklenen === 'string' && yuklenen) {
      categoryImages[def.slug] = yuklenen
      continue
    }
    const secilenId = row?.product_ids?.[0]
    const secilen = secilenId ? poolById.get(secilenId) : null
    if (secilen?.trendyol_images?.[0] || secilen?.display_images?.[0]) {
      categoryImages[def.slug] = secilen.display_images?.[0] ?? secilen.trendyol_images?.[0]
      continue
    }
    categoryImages[def.slug] = pool.find((p) => kategoriyeUyuyor(def, p))?.display_images?.[0] ?? null
  }

  // ── Hero slaytları (payload; blur kayıtta üretilmiş hâliyle gelir) ──
  const hamSlaytlar: HeroSlide[] = Array.isArray(settings.get('hero_slides')?.payload?.slides)
    ? settings.get('hero_slides')!.payload.slides
    : []
  const aktifKoleksiyonlar = new Set(collections.map((c) => c.slug))
  const aktifUrunSluglari = new Set(pool.map((p) => p.slug as string))
  const slides = hamSlaytlar
    .filter((s) => s.is_active && s.image_url && slaytDurumu(s) === 'gosteriliyor')
    .slice(0, 4)
    .map((s) => ({ ...s, href: hedefHref(s, aktifKoleksiyonlar, aktifUrunSluglari) }))

  // ── Sosyal kanıt (Faz 11D) ──
  // UYDURMA YOK: yorum şeridi yalnız gerçek, onaylı yorum 3'ü bulunca; Çok
  // Beğenilenler yalnız onaylı yorumu olan ürün 8'i bulunca basılır. Eşik
  // altında bölümler hiç render edilmez — boş bölüm de sahte doluluk da yok.
  type HamYorum = { id: string; guest_name?: string | null; rating?: number | null; title?: string | null; body?: string | null; is_verified_purchase?: boolean | null; products?: { slug?: string | null; override_title?: string | null; trendyol_title?: string | null } | null }
  const hamYorumlar: VitrinYorumu[] = (((yorumRes.data ?? []) as unknown) as HamYorum[]).map((r) => ({
    id: r.id,
    ad: kisaAd(r.guest_name),
    puan: Number(r.rating) || 0,
    baslik: r.title ?? null,
    metin: String(r.body ?? ''),
    dogrulanmis: Boolean(r.is_verified_purchase),
    urunAd: (r.products ? r.products.override_title || r.products.trendyol_title : '') ?? '',
    urunSlug: r.products?.slug ?? null,
  }))
  const yorumlar = hamYorumlar.length >= 3 ? hamYorumlar : []

  const puanlilar = pool
    .filter((p) => Number(p.review_count) > 0)
    .sort(
      (a, b) =>
        Number(b.avg_rating ?? 0) - Number(a.avg_rating ?? 0) ||
        Number(b.review_count ?? 0) - Number(a.review_count ?? 0)
    )
  const cokBegenilenler = puanlilar.length >= 8 ? puanlilar.slice(0, 8).map((p) => kartlar.get(p.id)) : []

  // ── Instagram duvarı: panelden (homepage_settings.instagram.payload.items) ──
  const igHam = settings.get('instagram')?.payload?.items
  const instagram = (Array.isArray(igHam) ? igHam : [])
    .filter(
      (x: unknown): x is { image_url: string; link: string } =>
        typeof x === 'object' && x !== null &&
        typeof (x as { image_url?: unknown }).image_url === 'string' &&
        Boolean((x as { image_url: string }).image_url) &&
        typeof (x as { link?: unknown }).link === 'string'
    )
    .slice(0, 9)
    .map((x) => ({ image_url: x.image_url, link: x.link }))

  return {
    content,
    slides,
    featured,
    newArrivals,
    collections,
    // Promo şeridi: tarih penceresi sorguda süzülüyor; kullanım limiti dolmuş
    // Bant, vitrin indirimiyle AYNI kaynaktan gelir: kod gerektiren ve
    // kişiye özel kupon şablonları zaten dışarıda kalır, en avantajlısı
    // seçilir, hiçbiri yoksa null döner.
    bant: vitrin ? { metin: vitrin.metin, hedef: vitrin.hedef, bitis: vitrin.bitis } : null,
    kampanya: vitrin ?? null,
    categoryImages,
    blogPosts: (blogRes.data || []).map(({ content, ...yazi }) => ({ ...yazi, okuma: okumaSuresi(content) })),
    yorumlar,
    cokBegenilenler,
    instagram,
  }
}

/** Aynı çizim içinde tek okuma; ana sayfanın kendisi önbellekten verilir (app/(store)/page.tsx). */
export const getHomeData = cache(yukle)

export function firstSentenceOf(text: string | null): string {
  return firstSentence(text)
}
