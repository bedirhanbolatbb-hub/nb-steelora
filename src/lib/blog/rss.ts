import { kacir } from '@/lib/besleme/kalemler'
import { MEDYA_YOLU } from '@/lib/gorsel/aramaAdresi'
import { ORG_NAME, SITE_URL } from '@/lib/seo'

export type AkisYazisi = {
  slug: string
  title: string
  excerpt: string | null
  cover_image: string | null
  published_at: string
  /** Yazının HTML'i; içindeki dikey çizim Pin olur (bkz. pinKaynagi). */
  content?: string | null
}

/**
 * Pinterest'e özel dikey görseli olan yazılar (1000×1500; ürün fotoğrafının
 * üstünde yazının başlığı). Listede yoksa yazının kapağı gider.
 *
 * Aynı dosya iki yerde durur:
 *   - public/pin/<slug>.jpg: sayfada ve arama verisinde (kendi adresimiz);
 *   - panel medyası (aşağıdaki yol): Pinterest'e verilen adres. Sitenin bot
 *     kalkanı Pinterest'in görsel okuyucusunu kendi adresimizde durduruyor
 *     (22 Ara 2026: 19 görselin 19'u), medya deposunun önünde kalkan yok.
 * YENİ YAZIDA BURAYA SATIR YAZILMAZ (23 Ara 2026): kapağı ya da içindeki dikey
 * çizimi panel medyasında olan yazının Pin'i kendiliğinden bulunur (pinKaynagi).
 */
export const PIN_MEDYASI: Readonly<Record<string, string>> = {
  'bijuteri-ile-celik-taki-farki': '2026-12-22/mxz7ae8n-cmne8l.jpg',
  'celik-bileklik-nasil-secilir': '2026-12-22/mxz7afx4-kl7dir.jpg',
  'celik-kupe-nasil-secilir': '2026-12-22/mxz7ade8-7yiq5r.jpg',
  'celik-taki-kararir-mi': '2026-12-22/mxz7agoq-qlkajx.jpg',
  'celik-taki-saglikli-mi': '2026-12-22/mxz7aeq9-bgngtu.jpg',
  'charm-bileklik-nedir': '2026-12-22/mxz7abmp-d2breg.jpg',
  'cinko-taki-kararir-mi': '2026-12-22/mxz7a9yy-4nndf1.jpg',
  'en-iyi-celik-taki-markalari': '2026-12-22/mxz7ahjx-0ev1js.jpg',
  'en-iyi-gunluk-takilar': '2026-12-22/mxz7adsf-6twyus.jpg',
  'en-iyi-suya-dayanikli-takilar': '2026-12-22/mxz7afkk-dbcpt9.jpg',
  'italyan-bileklik-anlami-ne-demek-neyi-simgeler': '2026-12-22/mxz7ab6m-y5v7z4.jpg',
  'kararmayan-taki-nasil-anlasilir': '2026-12-22/mxz7af4t-o3hyrw.jpg',
  'kolye-zinciri-kac-santim-olmali': '2026-12-22/mxz7acyu-zv2prx.jpg',
  'kugu-kolye-anlami': '2026-12-22/mxz7a92h-0wiljo.jpg',
  'paslanmaz-celik-taki-nedir': '2026-12-22/mxz7agay-eusr9c.jpg',
  'premium-kaplama-taki-nedir': '2026-12-22/mxz7ah62-mgm98l.jpg',
  'sahmeran-bileklik-nedir': '2026-12-22/mxz7a87x-k2whqa.jpg',
  'taki-damgalari-18k-gp-925-316l-ve-fashion-jewelry-ne-demek': '2026-12-22/mxz7a9jr-x4kca7.jpg',
  'yuzuk-olcusu-nasil-belirlenir': '2026-12-22/mxz7ack7-hl7lci.jpg',
}

const MEDYA_ADRESI = 'https://halyhtowppivuwpdserp.supabase.co/storage/v1/object/public/media/'

/** Aynı dikey görselin iki adresi: sayfada ve arama verisinde bizimki, Pinterest'te medya deposu. */
export type PinKaynagi = { gorsel: string; medya: string }

/** Depo adresi → "2026-12-23/tragus-piercing-x7k2ab.jpg"; başka adres null. */
function depoYolu(adres: string | null | undefined): string | null {
  const yol = adres?.startsWith(MEDYA_ADRESI) ? adres.slice(MEDYA_ADRESI.length) : ''
  return MEDYA_YOLU.test(yol) ? yol : null
}

/** Yazının içindeki ilk dikey çizim (kendi adresimizde, /gorsel/…); yoksa null. */
function yazidakiCizim(html: string | null | undefined): string | null {
  for (const [etiket] of (html ?? '').matchAll(/<img\s[^>]*>/gi)) {
    const yol = etiket.match(/\ssrc="(?:https:\/\/www\.nbsteelora\.com)?\/gorsel\/([^"]+)"/i)?.[1] ?? ''
    const olcu = (ad: string) => Number(etiket.match(new RegExp(`\\s${ad}="(\\d+)"`, 'i'))?.[1] ?? 0)
    if (MEDYA_YOLU.test(yol) && olcu('height') > olcu('width')) return yol
  }
  return null
}

/**
 * Yazının dikey Pin görseli (23 Ara 2026). Sıra: elle hazırlanmış görsel, medya
 * deposundaki kapak, yazının içindeki dikey çizim. Hiçbiri yoksa null.
 */
export function pinKaynagi(y: Pick<AkisYazisi, 'slug' | 'cover_image' | 'content'>): PinKaynagi | null {
  if (PIN_MEDYASI[y.slug]) return { gorsel: `/pin/${y.slug}.jpg`, medya: MEDYA_ADRESI + PIN_MEDYASI[y.slug] }
  const yol = depoYolu(y.cover_image) ?? yazidakiCizim(y.content)
  return yol ? { gorsel: `/gorsel/${yol}`, medya: MEDYA_ADRESI + yol } : null
}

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
  const gorsel = (y: AkisYazisi) => pinKaynagi(y)?.medya ?? y.cover_image ?? ''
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
