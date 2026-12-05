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

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: DUSUK_DEGERLI, disallow: '/' },
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/panel/', '/api/'],
      },
    ],
    sitemap: 'https://www.nbsteelora.com/sitemap.xml',
  }
}
