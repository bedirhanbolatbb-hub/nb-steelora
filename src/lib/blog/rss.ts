import { kacir } from '@/lib/besleme/kalemler'
import { ORG_NAME, SITE_URL } from '@/lib/seo'

export type AkisYazisi = {
  slug: string
  title: string
  excerpt: string | null
  cover_image: string | null
  published_at: string
}

/**
 * Pinterest'e özel dikey görseli olan yazılar (public/pin/<slug>.jpg, 1000×1500):
 * ürün fotoğrafının üstünde yazının başlığı. Listede yoksa yazının kapağı gider.
 */
export const PIN_GORSELI_OLANLAR = new Set<string>([
  'bijuteri-ile-celik-taki-farki',
  'celik-bileklik-nasil-secilir',
  'celik-kupe-nasil-secilir',
  'celik-taki-kararir-mi',
  'celik-taki-saglikli-mi',
  'charm-bileklik-nedir',
  'cinko-taki-kararir-mi',
  'en-iyi-celik-taki-markalari',
  'en-iyi-gunluk-takilar',
  'en-iyi-suya-dayanikli-takilar',
  'italyan-bileklik-anlami-ne-demek-neyi-simgeler',
  'kararmayan-taki-nasil-anlasilir',
  'kolye-zinciri-kac-santim-olmali',
  'kugu-kolye-anlami',
  'paslanmaz-celik-taki-nedir',
  'premium-kaplama-taki-nedir',
  'sahmeran-bileklik-nedir',
  'taki-damgalari-18k-gp-925-316l-ve-fashion-jewelry-ne-demek',
  'yuzuk-olcusu-nasil-belirlenir',
])

/** Yazının dikey görselinin adresi; yoksa null. */
export const pinGorseli = (slug: string): string | null => (PIN_GORSELI_OLANLAR.has(slug) ? `/pin/${slug}.jpg` : null)

/**
 * Rehber akışı, RSS 2.0 (22 Ara 2026).
 *
 * NEDEN: Pinterest, doğrulanmış siteye ait akıştaki her yazıyı kendiliğinden Pin
 * yapıyor (bağlantı sitenin adresinde olmalı, görsel <media:content>'ten
 * okunur; yazı başına tek görsel, yoksa her görsel ayrı Pin olur). Google da
 * akışı yeni yazıyı bulmak için kullanıyor: Eylül'de yayımlanan iki rehber üç
 * ay boyunca hiç taranmamıştı.
 */
export function rehberAkisi(yazilar: AkisYazisi[]): string {
  const gorsel = (y: AkisYazisi) => {
    const pin = pinGorseli(y.slug)
    return pin ? SITE_URL + pin : (y.cover_image ?? '')
  }
  const kalemler = yazilar.map((y) => {
    const adres = `${SITE_URL}/blog/${y.slug}`
    return [
      '  <item>',
      `    <title>${kacir(y.title)}</title>`,
      `    <link>${kacir(adres)}</link>`,
      `    <guid isPermaLink="true">${kacir(adres)}</guid>`,
      `    <pubDate>${new Date(y.published_at).toUTCString()}</pubDate>`,
      ...(y.excerpt ? [`    <description>${kacir(y.excerpt)}</description>`] : []),
      ...(gorsel(y) ? [`    <media:content url="${kacir(gorsel(y))}" medium="image" type="image/jpeg"/>`] : []),
      '  </item>',
    ].join('\n')
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">',
    '<channel>',
    `  <title>${kacir(`${ORG_NAME} Takı Rehberi`)}</title>`,
    `  <link>${SITE_URL}/blog</link>`,
    '  <description>Takı malzemesi, ölçü ve bakım rehberleri.</description>',
    '  <language>tr</language>',
    `  <atom:link href="${SITE_URL}/blog/rss.xml" rel="self" type="application/rss+xml"/>`,
    ...kalemler,
    '</channel>',
    '</rss>',
    '',
  ].join('\n')
}
