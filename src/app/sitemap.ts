import type { MetadataRoute } from 'next'
import { createPublicClient } from '@/lib/supabase/public'
import { createServiceClient } from '@/lib/supabase/service'
import { LISTE_SAYFALARI, kategoriyeUyuyor } from '@/lib/catalog/categories'
import { dizinSayfalari, type DizinUrunu } from '@/lib/catalog/dizinHedefi'
import { malzemeyeGoreSuz } from '@/lib/catalog/listing'
import { groupProducts } from '@/lib/catalog/variants'
import { SITE_URL } from '@/lib/seo'

/**
 * Site haritası (22 Ara 2026: gerçek tarihler, tek üretim).
 *
 * KUSUR: harita her gün "316 sayfa bugün değişti" diyordu (sabit sayfalarda
 * istek anı, ürünlerde senkron dakikası). Google bu tarihi yalnız tutarlı
 * biçimde doğruysa kullanıyor; gerçekten yenilenen rehberin sinyali
 * kalabalıkta kayboluyordu. Kural: tarih yalnız BİLİNİYORSA yazılır.
 *   · ürün    → kaydının içerik değişikliği (senkron artık değişmeyene dokunmuyor)
 *   · liste   → içindeki en yeni ürün
 *   · rehber  → yazının kaydı
 *   · sabit   → tarih yok
 * changefreq ve priority yazılmaz: Google okumuyor.
 *
 * Okuma düşerse hata yukarı gider ve eldeki son sağlam harita verilir; yarım
 * harita ("24 adres") bir gün önbellekte kalmasın.
 */
export const revalidate = 86400

/** Dizine girecek sabit sayfalar. Giriş, kayıt ve favoriler noindex olduğu için yok. */
const SABIT_SAYFALAR = [
  '',
  '/urunler',
  '/blog',
  '/hakkimizda',
  '/iletisim',
  '/kargo-ve-iade',
  '/kargo-takip',
  '/sss',
  '/islem-rehberi',
  '/on-bilgilendirme-formu',
  '/mesafeli-satis-sozlesmesi',
  '/cayma-formu',
  '/kvkk',
  '/gizlilik-politikasi',
  '/cerez-politikasi',
]

type HaritaUrunu = DizinUrunu & {
  updated_at: string | null
  material_type: string | null
  display_images: unknown
}

const enYeni = (urunler: { updated_at: string | null }[]) =>
  urunler.reduce<string | undefined>((s, u) => (u.updated_at && (!s || u.updated_at > s) ? u.updated_at : s), undefined)

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const acik = createPublicClient()
  const servis = createServiceClient()
  const [urunler, renkler, seckiler, yazilar] = await Promise.all([
    acik
      .from('products_display')
      .select(
        'id, slug, updated_at, display_title, trendyol_title, display_price, display_images, trendyol_category, material_type, gender, trendyol_stock, created_at'
      )
      .limit(2000)
      .throwOnError(),
    // Renk vitrin görünümünde yok; hangi sayfanın dizine gireceğini o belirliyor.
    servis.from('products').select('id, trendyol_color').eq('is_active', true).limit(2000).throwOnError(),
    acik
      .from('collections')
      .select('slug, product_ids')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .throwOnError(),
    // blog_posts anon istemciye kapalı.
    servis.from('blog_posts').select('slug, updated_at, published_at').eq('published', true).limit(500).throwOnError(),
  ])

  const renk = new Map((renkler.data ?? []).map((u) => [u.id as string, u.trendyol_color as string | null]))
  const satistakiler = ((urunler.data ?? []) as unknown as HaritaUrunu[])
    .filter((u) => u.slug)
    .map((u) => ({ ...u, trendyol_color: renk.get(u.id) ?? null }))

  // Aynı renkteki kardeşlerin başlığı ve fiyatı aynı: canonical'ları kapağı
  // gösterir, haritaya da yalnız o girer (lib/catalog/dizinHedefi, sayfayla tek kural).
  const urunSayfalari = groupProducts(satistakiler).flatMap((g) => dizinSayfalari(g.members))

  const satir = (yol: string, tarih?: string | null, gorseller: string[] = []): MetadataRoute.Sitemap[number] => ({
    url: `${SITE_URL}${yol}`,
    ...(tarih ? { lastModified: new Date(tarih) } : {}),
    ...(gorseller.length > 0 ? { images: gorseller } : {}),
  })

  return [
    ...SABIT_SAYFALAR.map((yol) => satir(yol)),
    ...LISTE_SAYFALARI.map((k) =>
      satir(
        `/kategori/${k.slug}`,
        enYeni(malzemeyeGoreSuz(satistakiler.filter((u) => kategoriyeUyuyor(k, u)), k.malzeme))
      )
    ),
    ...(seckiler.data ?? []).map((s) => {
      const uyeler = new Set((s.product_ids ?? []) as string[])
      return satir(`/koleksiyon/${s.slug}`, enYeni(satistakiler.filter((u) => uyeler.has(u.id))))
    }),
    ...(yazilar.data ?? []).filter((y) => y.slug).map((y) => satir(`/blog/${y.slug}`, y.updated_at ?? y.published_at)),
    // Görsel haritası: ilk üç fotoğraf, adresler sayfada basılanla aynı.
    ...urunSayfalari.map((u) =>
      satir(
        `/urun/${u.slug}`,
        u.updated_at,
        (Array.isArray(u.display_images) ? u.display_images : [])
          .filter((g): g is string => typeof g === 'string' && /^https:\/\//.test(g))
          .slice(0, 3)
      )
    ),
  ]
}
