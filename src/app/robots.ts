import { MetadataRoute } from 'next'

/**
 * 5 Ara 2026 — sunucu süresi önlemi (docs/vercel-ucretsiz-sinir.md, "acil önlem").
 * 30 günlük Fluid Active CPU 3 sa 37 dk'ya çıktı (sınır 4 sa). Ürün sayfalarını en
 * çok tarayan ve satışa katkısı olmayan tarayıcılar (Türkiye'de kullanılmayan arama
 * motorları ve SEO araçları) tüm siteden çıkarıldı. Google, Bing, Yandex ve yapay
 * zekâ asistanları (ChatGPT, Claude, Perplexity, Gemini) ve GPTBot ETKİLENMEZ.
 */
const DUSUK_DEGERLI = [
  'PetalBot',
  'Bytespider',
  'AhrefsBot',
  'SemrushBot',
  'MJ12bot',
  'DotBot',
  'DataForSeoBot',
  'BLEXBot',
  'SeekportBot',
]

/**
 * Süzgeç ve sıralama adresleri (22 Ara 2026): aynı ürünlerin başka sırası ya da
 * kesiti; her biri istek başına sunucuda üretiliyor. Sayfalama (?sayfa=) ve
 * takı biçimi (?tip=) taranmaya devam eder; ürünlerin hepsine kategori
 * sayfalarından ulaşılıyor. `donus`: her ürün sayfası /kayit?donus=… bağlantısı
 * basıyor; dizin dışı ve önbelleksiz ~400 adres. /kayit'in kendisi açık.
 */
const SUZGECLER = ['siralama', 'min_fiyat', 'max_fiyat', 'renk', 'malzeme', 'donus'].map((p) => `/*?*${p}=`)

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: DUSUK_DEGERLI, disallow: '/' },
      {
        userAgent: '*',
        allow: '/',
        // /onbellek/: süzgeçsiz listenin iç adresi (next.config.ts rewrites).
        disallow: ['/admin/', '/panel/', '/api/', '/onbellek/', ...SUZGECLER],
      },
    ],
    sitemap: 'https://www.nbsteelora.com/sitemap.xml',
  }
}
