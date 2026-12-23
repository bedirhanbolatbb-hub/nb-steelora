import { aramaNormalize } from '@/lib/catalog/aramaMetni'

/**
 * Rehber yazısının başlıkları ve soruları (23 Ara 2026).
 *
 * NEDEN: rehberler 10–15 başlığa çıktı. Telefonda aradığı soruyu bulmak isteyen
 * okur bütün yazıyı kaydırıyordu; başlıkların adresi olmadığı için Google da
 * arama sonucunda "şu bölüme git" bağlantısı gösteremiyordu. Hepsi yazının kendi
 * HTML'inden çıkar, panelde ayrıca bir şey yazılmaz.
 */
export type YaziBasligi = { kimlik: string; metin: string }

const KACISLAR: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' }

/** Etiketsiz metin; ekranda okunan hâli. */
const duzMetin = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (k) => KACISLAR[k])
    .replace(/\s+/g, ' ')
    .trim()

/** Ara başlıklara (h2) adres verir: "Tragus ne demek?" → #tragus-ne-demek. Var olan kimlik korunur. */
export function basliklariAdresle(html: string): { icerik: string; basliklar: YaziBasligi[] } {
  const basliklar: YaziBasligi[] = []
  const icerik = html.replace(/<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi, (tam, oz: string | undefined, ic: string) => {
    const metin = duzMetin(ic)
    if (!metin) return tam
    const varolan = oz?.match(/\sid="([^"]+)"/i)?.[1]
    const kok = aramaNormalize(metin).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '') || 'bolum'
    let kimlik = varolan ?? kok
    for (let n = 2; !varolan && basliklar.some((b) => b.kimlik === kimlik); n++) kimlik = `${kok}-${n}`
    basliklar.push({ kimlik, metin })
    return varolan ? tam : `<h2${oz ?? ''} id="${kimlik}">${ic}</h2>`
  })
  return { icerik, basliklar }
}

/** Yazının başındaki "Kısa cevap" paragrafını ayırır; başlık listesi onun altına girer. */
export function ilkParagrafiAyir(html: string): [string, string] {
  const m = html.match(/^\s*<p[\s>][\s\S]*?<\/p>/i)
  return m ? [m[0], html.slice(m[0].length)] : ['', html]
}

/**
 * "Sık sorulan sorular" bölümündeki soru–cevaplar, arama verisi için. Cevap,
 * sorunun hemen altındaki paragraftır; ekrandaki metinle birebir aynıdır.
 */
export function yaziSorulari(html: string): { soru: string; cevap: string }[] {
  const bas = html.search(/<h2[^>]*>\s*S[ıi]k sorulan/i)
  if (bas < 0) return []
  const bolum = html.slice(bas).replace(/^<h2[\s\S]*?<\/h2>/i, '').split(/<h2[\s>]/i)[0]
  return [...bolum.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => ({ soru: duzMetin(m[1]), cevap: duzMetin(m[2]) }))
    .filter((s) => s.soru && s.cevap)
}

/**
 * Rehber listesinin bölümleri. Yazı, adresindeki ilk uyan gruba girer; hiçbirine
 * uymayan (paslanmaz çelik, bijuteri, damgalar) sondaki "Malzeme" grubundadır.
 */
export const REHBER_GRUPLARI: { kimlik: string; baslik: string; desen: RegExp }[] = [
  { kimlik: 'piercing', baslik: 'Piercing', desen: /piercing|kulak-deldirme/ },
  { kimlik: 'temizlik-ve-bakim', baslik: 'Temizlik ve bakım', desen: /temizle|parlat|dugum|karar|dayanikli|bakim|iltihab|saklan/ },
  { kimlik: 'olcu-ve-takilis', baslik: 'Ölçü ve takılış', desen: /takilir|olcu|santim|secilir|yaka|gunluk|kombin|kisalt|sikisan|yuz-sekl|yakisir|elbise-ren|deliksiz/ },
  { kimlik: 'modeller-ve-anlamlar', baslik: 'Modeller ve anlamları', desen: /anlam|sembol|model|cesit|charm|sahmeran|dogum-tas|su-yolu|vintage|choker|kunye|nazar|mors|tas-kesim/ },
  { kimlik: 'malzeme', baslik: 'Malzeme', desen: /./ },
]

/** Yazıları bölümlere ayırır; sıra korunur, boş bölüm basılmaz. */
export function rehberleriGrupla<T extends { slug: string }>(yazilar: T[]): { kimlik: string; baslik: string; yazilar: T[] }[] {
  const grup = (y: T) => REHBER_GRUPLARI.find((g) => g.desen.test(y.slug))!.kimlik
  return REHBER_GRUPLARI.map(({ kimlik, baslik }) => ({ kimlik, baslik, yazilar: yazilar.filter((y) => grup(y) === kimlik) })).filter(
    (g) => g.yazilar.length > 0
  )
}
