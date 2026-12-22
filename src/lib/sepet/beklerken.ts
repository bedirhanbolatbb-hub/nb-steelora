/**
 * Adet değişti, sunucunun yeni özeti yolda (22 Ara 2026).
 *
 * Eski indirim tutarı yeni ara toplamdan olduğu gibi düşülünce 4 adetten 1'e
 * inen müşteri "Toplam ₺0,00" görüyordu. Yanıt gelene kadar indirim eski
 * sepetteki oranıyla taşınır; ekran bu tutarı soluk basar.
 */
export function beklerkenIndirim(tutar: number, eskiAraToplam: number, araToplam: number, guncel: boolean): number {
  if (guncel) return tutar
  if (!(eskiAraToplam > 0)) return 0
  return Math.round(((tutar * araToplam) / eskiAraToplam) * 100) / 100
}

/** Üyelik teklifi de aynı oranla taşınır: 3 adetten 1'e inen müşteri toplamdan yüksek bir üye fiyatı görüyordu. */
export function beklerkenTeklif<T extends { indirim: number; toplam: number }>(
  teklif: T | null,
  eskiAraToplam: number,
  araToplam: number,
  guncel: boolean
): T | null {
  if (!teklif || guncel) return teklif
  return {
    ...teklif,
    indirim: beklerkenIndirim(teklif.indirim, eskiAraToplam, araToplam, guncel),
    toplam: beklerkenIndirim(teklif.toplam, eskiAraToplam, araToplam, guncel),
  }
}
