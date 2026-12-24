import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'
import { formatPrice } from '@/lib/utils'

/**
 * Kategori ve seçki sayfalarının canlı rakamlı özeti (24 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: siteyi yapay zekâ asistanından bulanlar öteki ziyaretçilerin
 * beş katı sepete ekliyor (son 30 gün, %6,2 ve %1,2). Asistan sayfanın düz
 * metnini okuyup aktarıyor; "bu listede kaç ürün var, fiyatı ne kadar" sorusunun
 * cevabı ise yalnız kartlara dağılmış rakamlardaydı.
 *
 * Cümle elle yazılmaz: adet ve fiyat sayfadaki stoklu kartlardan, süre
 * lib/legal'dan gelir. Fiyat ya da stok değişince sayfayla birlikte yenilenir,
 * bu yüzden panelde alanı yoktur. Stokta ürün kalmadıysa null döner, basılmaz.
 */
export function listeOzeti(kartlar: { fiyat: number; stokta: boolean }[]): string | null {
  const fiyatlar = kartlar.filter((k) => k.stokta && k.fiyat > 0).map((k) => k.fiyat)
  if (fiyatlar.length === 0) return null
  const [az, cok] = [Math.min(...fiyatlar), Math.max(...fiyatlar)].map(formatPrice)
  const fiyat = az === cok ? `fiyatı ${az}` : `fiyatlar ${az} ile ${cok} arasında`
  return `Şu an ${fiyatlar.length} ürün stokta; ${fiyat}. Kargo ücretsizdir, her sipariş hediye kutusunda gönderilir ve teslimden sonra ${CAYMA_SURESI_GUN} gün içinde iade edilebilir.`
}
