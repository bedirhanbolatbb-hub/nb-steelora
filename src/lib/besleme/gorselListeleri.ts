/**
 * Panelden yazılan görsel listeleri (site_content; panel: Site Metinleri →
 * Görsel listeleri, 22 Ara 2026).
 *
 *   yz_gorselleri       satır başına bir görsel adresi: yapay zekâ ile üretilmiş
 *                       kareler. Ürün sayfasında etiketlenir, ürün beslemesine girmez.
 *   besleme_gorselleri  satır başına "KOD adres": Google ve Pinterest'e ilk görsel
 *                       olarak giden, takının büyük göründüğü kırpılmış fotoğraf.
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
    const [kod, adres, ...fazla] = s.split(/\s+/)
    if (kod && adres && fazla.length === 0 && ADRES.test(adres)) cikti[kod.toLocaleUpperCase('en')] = adres
  }
  return cikti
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
    : `${bozuk + 1}. satır "ürün kodu, boşluk, https:// adresi" biçiminde olmalı`
}
