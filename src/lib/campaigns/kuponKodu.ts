/**
 * Kupon kodunun TEK yazım kuralı (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: müşteri tarafı Türkçe büyütme kullanıyordu (i → İ), panel düz
 * büyütme (i → I). Telefonda küçük harfle yazılan "hosgeldin10" HOSGELDİN10
 * oluyor ve "bu kodu bulamadık" cevabı alıyordu. İçinde I harfi olan her kodda
 * aynı şey yaşanırdı.
 */
export function kuponKodu(ham: unknown): string {
  return String(ham ?? '')
    .trim()
    .toUpperCase()
    // Bileşik yazılmış nokta (i + U+0307) da aynı harftir.
    .replace(/\u0307/g, '')
    .replace(/İ/g, 'I')
}
