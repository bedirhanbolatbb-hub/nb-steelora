import { MEDYA_DEPOSU, MEDYA_YOLU } from '@/lib/gorsel/aramaAdresi'

/**
 * Panelden yazılan görsel listeleri (site_content; panel: Site Metinleri →
 * Görsel listeleri, 22 Ara 2026).
 *
 *   yz_gorselleri       satır başına bir görsel adresi: yapay zekâ ile üretilmiş
 *                       kareler. Ürün sayfasında etiketlenir; ürün beslemesine,
 *                       yapısal veriye ve site haritasına girmez.
 *   besleme_gorselleri  satır başına "KOD adres": takının büyük göründüğü kare
 *                       fotoğraf. Google ve Pinterest'e ilk görsel olarak gider,
 *                       ürün sayfasında "Yakından" karesidir. Adres yerine medya
 *                       deposundaki yol da yazılır ("2026-12-24/…-nbb083-x7k2ab.jpg").
 */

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

/** Barkod → besleme kapağı. Barkod büyük harfe çevrilir. */
export function beslemeKapaklari(metin: string | null | undefined): Record<string, string> {
  const cikti: Record<string, string> = {}
  for (const s of satirlar(metin)) {
    const [kod, yazilan = '', ...fazla] = s.split(/\s+/)
    const adres = MEDYA_YOLU.test(yazilan) ? MEDYA_DEPOSU + yazilan : ADRES.test(yazilan) ? yazilan : null
    if (kod && adres && fazla.length === 0) cikti[kod.toLocaleUpperCase('en')] = adres
  }
  return cikti
}

/** Tek ürünün yakın çekim karesi; listede yoksa null. */
export const beslemeKapagi = (metin: string | null | undefined, barkod: string | null | undefined): string | null =>
  beslemeKapaklari(metin)[String(barkod ?? '').trim().toLocaleUpperCase('en')] ?? null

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
      : (s: string) => Object.keys(beslemeKapaklari(s)).length === 1
  const bozuk = satirlar(metin).findIndex((s) => !okunur(s))
  if (bozuk < 0) return null
  return anahtar === 'yz_gorselleri'
    ? `${bozuk + 1}. satır https:// ile başlayan tek bir görsel adresi olmalı`
    : `${bozuk + 1}. satır "ürün kodu, boşluk, görsel adresi" biçiminde olmalı`
}
