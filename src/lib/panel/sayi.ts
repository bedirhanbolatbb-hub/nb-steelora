/**
 * Panelde elle yazılan sayıyı okur (22 Ara 2026).
 *
 * NEDEN: alanlar `Number()` ile okunuyordu. Türkçe yazımda bu üç ayrı yanlış
 * üretiyordu: "1.299" → 1,299 (ürün ₺1,30'dan satışa çıkar), "999,90" → sayı
 * değil → en az sepet koşulu sessizce boş kalır, "399,90" → fiyat reddedilir.
 *
 * KURAL: para iki haneden fazla kuruş taşımaz. Son ayraçtan sonra tam üç hane
 * varsa ayraç binliktir ("1.299", "1,299" → 1299); bir ya da iki hane varsa
 * kuruştur ("399,90", "399.90" → 399.9). İkisi birden varsa sondaki kuruştur.
 *
 * Boş → null. Okunamayan metin → NaN (çağıran taraf Türkçe hata yazar;
 * okunamayan sayı ASLA sessizce boş sayılmaz).
 */
export function panelSayisi(ham: unknown): number | null {
  if (ham === null || ham === undefined) return null
  if (typeof ham === 'number') return ham
  const metin = String(ham).replace(/₺|TL|%|\s| /gi, '')
  if (metin === '') return null
  if (!/^\d+([.,]\d+)*$/.test(metin)) return NaN

  const ayraclar = metin.match(/[.,]/g) ?? []
  if (ayraclar.length === 0) return Number(metin)

  const son = Math.max(metin.lastIndexOf('.'), metin.lastIndexOf(','))
  const tam = metin.slice(0, son)
  const kuyruk = metin.slice(son + 1)
  const binlikTamam = (s: string) => /^\d{1,3}([.,]\d{3})*$/.test(s) || /^\d+$/.test(s)

  // Üç hane: binlik ("1.299", "1.250.000"). Yazım bozuksa ("12.34.567") okunmaz.
  if (kuyruk.length === 3) return /^[1-9]\d{0,2}([.,]\d{3})+$/.test(metin) ? Number(metin.replace(/[.,]/g, '')) : NaN
  if (kuyruk.length > 2 || !binlikTamam(tam)) return NaN
  return Number(`${tam.replace(/[.,]/g, '')}.${kuyruk}`)
}

/** Ekrandaki önizleme ve sayaç için: boş ya da okunamayan alan 0 sayılır. */
export function okunan(ham: unknown): number {
  const n = panelSayisi(ham)
  return n !== null && Number.isFinite(n) ? n : 0
}

/** Boş ya da okunamayan değeri ayıran kısayol: hata metni ya da sayı. */
export function panelSayisiYaDaHata(ham: unknown, alan: string): { deger: number | null } | { hata: string } {
  const n = panelSayisi(ham)
  if (n !== null && !Number.isFinite(n)) return { hata: `${alan} sayı olarak okunamadı. Örnek: 999,90` }
  return { deger: n }
}
