/**
 * Yüzük ölçüsü çevrimi (22 Ara 2026) — "Yüzük Ölçüsü" rehberindeki ölçerin hesabı.
 *
 * Türkiye'de yüzük numarası, milimetre cinsinden iç çevreden 40 çıkarılarak
 * bulunur (54 mm = 14 numara). Avrupa ölçüsü iç çevrenin kendisidir (ISO 8653).
 * ABD ölçüsünde her numara iç çapı 0,8128 mm (0,032 inç) büyütür; sıfırıncı
 * numaranın iç çapı 11,63 mm'dir. ABD numarası yarıma yuvarlanır: satıcı
 * tabloları da tam ve buçuklu numara kullanıyor.
 */
export type YuzukOlculeri = {
  /** mm, bir ondalık */
  cap: number
  cevre: number
  /** İki numaranın ortasındaysa ikisi, değilse aynı sayı. */
  turkiye: [number, number]
  avrupa: number
  abd: number
}

export const EN_KUCUK_CAP = 13
export const EN_BUYUK_CAP = 24

/** Kimlik ve banka kartının kısa kenarı, mm (ISO/IEC 7810 ID-1). */
export const KART_KISA_KENAR = 53.98

const birOndalik = (n: number) => Math.round(n * 10) / 10

export function capinOlculeri(cap: number): YuzukOlculeri {
  const cevre = cap * Math.PI
  const numara = cevre - 40
  const alt = Math.floor(numara)
  const kesir = numara - alt
  // Ortaya yakın çıkan ölçüde (0,3–0,7) tek numara söylemek yanıltır.
  const turkiye: [number, number] =
    kesir < 0.3 ? [alt, alt] : kesir > 0.7 ? [alt + 1, alt + 1] : [alt, alt + 1]
  return {
    cap: birOndalik(cap),
    cevre: birOndalik(cevre),
    turkiye,
    avrupa: Math.round(birOndalik(cevre)),
    abd: Math.round(((cap - 11.63) / 0.8128) * 2) / 2,
  }
}

export const cevrenin = (cevre: number): YuzukOlculeri => capinOlculeri(cevre / Math.PI)

/** "54", "54,5", "54.5 mm" → sayı; okunamazsa null. */
export function milimetreOku(metin: string): number | null {
  const m = metin.replace(',', '.').match(/\d+(?:\.\d+)?/)
  return m ? Number(m[0]) : null
}

/** 17.2 → "17,2" · 7.5 → "7,5" · 14 → "14" */
export const sayiYaz = (n: number) => String(n).replace('.', ',')
