import { harfSecenegi, type OneriUrunu } from './oneri'
import { adHarfi, normalizeTitle, pickCover, takiTuru } from './variants'

/**
 * Kalkmış ürünün halefi (Faz 18; 22 Ara 2026'da daraltıldı).
 *
 * Yeni barkodla YENİDEN listelenen aynı ürünün eski adresi kalıcı olarak (308)
 * yenisine gider: paylaşılmış bağlantı ve arama değeri kaybolmaz.
 *
 * YALNIZ AYNI SEÇENEK. Eskiden aynı ad, hatta benzer ad yetiyordu: 8 numara
 * yüzüğün bağlantısı 7 numaraya, "Kalp Harf Kolye"nin bir harfi başka harfe,
 * kırmızı-altın kolye beyaz-gümüş kolyeye müşteriye söylemeden götürüyordu (11
 * adres). Artık ad, ölçü etiketi ve renk aynı olmalı; bilinmeyen renk "aynı"
 * sayılmaz. Karşılığı yoksa sayfa "satışta değil" görünümünü ve stoktaki
 * benzerlerini basar (app/(store)/urun/[slug]/SatistaDegil).
 *
 * Birden çok eş varsa grubun KAPAĞINA gidilir (`pickCover`) — yönlendirme,
 * canonical'ı başka sayfaya bakan bir kardeşe düşmez.
 */

const ad = (u: OneriUrunu) => normalizeTitle(u.override_title ?? u.trendyol_title)
const fiyat = (u: OneriUrunu) => Number(u.override_price ?? u.trendyol_price) || 0

function ayniSecenek(a: OneriUrunu, b: OneriUrunu): boolean {
  if (!a.trendyol_color || a.trendyol_color !== b.trendyol_color) return false
  if ((a.variant_label ?? '') !== (b.variant_label ?? '')) return false
  // Harfli takıda harf renk alanında ya da adın sonunda yazıyorsa bilinir; "Altın" harfi söylemez.
  const harfli = /harf/.test(`${ad(a)} ${normalizeTitle(a.trendyol_title)}`)
  return !harfli || harfSecenegi(a) !== null || adHarfi(a.override_title) !== null
}

export function halefBul<T extends OneriUrunu>(kalkan: OneriUrunu, satistakiler: T[]): T | null {
  const esler = satistakiler.filter(
    (a) =>
      // Bellekteki liste iki dakika geriden gelebilir: ürün kendi halefi olamaz.
      a.id !== kalkan.id &&
      takiTuru(a.trendyol_category) === takiTuru(kalkan.trendyol_category) &&
      a.gender === kalkan.gender &&
      ad(a) === ad(kalkan) &&
      ayniSecenek(a, kalkan)
  )
  const ayniFiyatli = esler.filter((a) => fiyat(a) === fiyat(kalkan))
  return pickCover(ayniFiyatli.length > 0 ? ayniFiyatli : esler)
}
