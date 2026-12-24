import { aramaAdresi, MEDYA_DEPOSU, MEDYA_YOLU } from '@/lib/gorsel/aramaAdresi'

/**
 * Panelden yazılan görsel listeleri (site_content; panel: Site Metinleri →
 * Görsel listeleri, 22 Ara 2026).
 *
 *   yz_gorselleri       satır başına bir görsel adresi: yapay zekâ ile üretilmiş
 *                       kareler. Ürün sayfasında etiketlenir; ürün beslemesine,
 *                       yapısal veriye ve site haritasına girmez.
 *   besleme_gorselleri  satır başına "KOD adres [adres …]": takının büyük
 *                       göründüğü kare fotoğraflar. Google'a ürünün
 *                       fotoğraflarından önce gider (ilki ana görsel), ürün
 *                       sayfasında "Yakından" bölümüdür. Adres yerine medya
 *                       deposundaki yol da yazılır ("2026-12-24/…-nbb083-x7k2ab.jpg").
 */

/** Ürün beslemesini okuyan kanal: /feed.xml (Google) ve ?kanal=pinterest ikizi. */
export type BeslemeKanali = 'google' | 'pinterest'

const ADRES = /^https:\/\/\S+$/
const satirlar = (metin: string | null | undefined) =>
  String(metin ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

/** Yapay zekâ ile üretilmiş görsellerin adresleri. */
export function yzGorselleri(metin: string | null | undefined): Set<string> {
  return new Set(satirlar(metin).filter((s) => ADRES.test(s)))
}

/** Barkod → yakın çekim kareler. Barkod büyük harfe çevrilir; tek adresi bozuk satır hiç okunmaz. */
export function yakinKareler(metin: string | null | undefined): Record<string, string[]> {
  const cikti: Record<string, string[]> = {}
  for (const s of satirlar(metin)) {
    const [kod, ...yazilanlar] = s.split(/\s+/)
    const adresler = yazilanlar.flatMap((y) => (MEDYA_YOLU.test(y) ? MEDYA_DEPOSU + y : ADRES.test(y) ? y : []))
    if (adresler.length > 0 && adresler.length === yazilanlar.length) cikti[kod.toLocaleUpperCase('en')] = adresler
  }
  return cikti
}

/**
 * Yakın çekim kareler, kanalın istediği biçimde:
 *   · Google    → kendi alan adımızdaki adresiyle (lib/gorsel/aramaAdresi)
 *   · Pinterest → gitmez, ürünün kendi 1200×1800 fotoğrafları gider. Pinterest ana
 *     görselde en az 1000×1500 istiyor (help.pinterest.com, data source
 *     specification); kareler 1200×1200. 23 Ara'da başa geçtikten sonraki iki
 *     yükleme 360 ürün yerine 146 ve 129 üründe kaldı.
 */
export function kanalKareleri(kanal: BeslemeKanali, kareler: Record<string, string[]>): Record<string, string[]> {
  if (kanal === 'pinterest') return {}
  return Object.fromEntries(Object.entries(kareler).map(([kod, adresler]) => [kod, adresler.map(aramaAdresi)]))
}

/** Tek ürünün yakın çekim kareleri; listede yoksa boş. */
export const urunKareleri = (metin: string | null | undefined, barkod: string | null | undefined): string[] =>
  yakinKareler(metin)[String(barkod ?? '').trim().toLocaleUpperCase('en')] ?? []

/** Yapay zekâ kareleri çıkarılmış fotoğraflar; hepsi öyleyse liste olduğu gibi kalır. */
export function gercekFotograflar(gorseller: string[] | null | undefined, yz: ReadonlySet<string>): string[] {
  const hepsi = gorseller ?? []
  const gercek = hepsi.filter((g) => !yz.has(g))
  return gercek.length > 0 ? gercek : hepsi
}

/** Kayıttan önce biçim denetimi: ilk bozuk satır söylenir, yoksa null. */
export function gorselListesiHatasi(anahtar: string, metin: string): string | null {
  const okunur =
    anahtar === 'yz_gorselleri'
      ? (s: string) => ADRES.test(s)
      : (s: string) => Object.keys(yakinKareler(s)).length === 1
  const bozuk = satirlar(metin).findIndex((s) => !okunur(s))
  if (bozuk < 0) return null
  return anahtar === 'yz_gorselleri'
    ? `${bozuk + 1}. satır https:// ile başlayan tek bir görsel adresi olmalı`
    : `${bozuk + 1}. satır "ürün kodu, boşluk, görsel adresi" biçiminde olmalı`
}
