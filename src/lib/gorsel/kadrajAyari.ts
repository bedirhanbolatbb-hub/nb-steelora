/**
 * Vitrin kadrajı ayarı (Faz 35) — site_content'ten okunur, sıfır DDL.
 *
 *   vitrin_kadraj         'acik' | 'kapali'   (anahtar yoksa açık)
 *   vitrin_kadraj_kapali  JSON ürün kimliği listesi — bu ürünlerde kart
 *                         görseli eskisi gibi ortadan kırpılır
 *
 * Panel karşılığı: ürün detayındaki "Vitrin kadrajı" kartı (ürün başına) ve
 * Kürasyon ekranındaki genel anahtar.
 */
export const KADRAJ_ANAHTARI = 'vitrin_kadraj'
export const KADRAJ_KAPALI_ANAHTARI = 'vitrin_kadraj_kapali'

export type KadrajAyari = { acik: boolean; kapaliIdler: string[] }

export function kapaliListesiniCoz(deger: string | null | undefined): string[] {
  if (!deger) return []
  try {
    const liste = JSON.parse(deger)
    return Array.isArray(liste) ? liste.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/**
 * 6 Ara 2026 — SUNUCU SÜRESİ ACİL ÖNLEMİ (docs/vercel-ucretsiz-sinir.md).
 * 30 günlük Fluid Active CPU 3 sa 45 dk (sınır 4 sa). Ölçüm (1 saat): 258 çağrının
 * 229'u /api/gorsel/kadraj, işlev süresinin ~%75'i. Kadraj geçici olarak tüm
 * vitrinde kapalı: kartlar Trendyol görselini doğrudan (ortadan kırpılmış)
 * gösterir, sunucuya istek gitmez. Kalıcı çözüm (kadrajı önceden üretip depo
 * adresini doğrudan vermek) hazır olunca bu sabit false yapılır.
 */
export const KADRAJ_GECICI_KAPALI = true

export function kadrajAyariniOku(content: Record<string, string> | null | undefined): KadrajAyari {
  const c = content ?? {}
  return {
    acik: !KADRAJ_GECICI_KAPALI && (c[KADRAJ_ANAHTARI] ?? 'acik').trim() !== 'kapali',
    kapaliIdler: kapaliListesiniCoz(c[KADRAJ_KAPALI_ANAHTARI]),
  }
}
