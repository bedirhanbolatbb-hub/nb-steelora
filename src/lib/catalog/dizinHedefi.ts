import { digerRenk, urunMetalRengi } from './aramaBasligi'
import { adHarfi, pickCover, type GroupableProduct } from './variants'

/**
 * Arama motoruna bildirilen sayfa — canonical ve site haritası için TEK KURAL
 * (22 Ara 2026).
 *
 * Faz 18'de grubun bütün üyeleri kapağa bağlanmıştı: başlığı, açıklaması ve
 * fiyatı birebir aynı sayfalar "kopya" diye eleniyordu. Aynı kural renk eşlerini
 * de kapatmıştı: beslemede "gümüş" diye gönderilen 17 ürünün sayfası "asıl sayfa
 * altın renklisi" diyordu ve haritada yoktu; "gümüş charm bileklik" arayan bu
 * ürünleri bulamıyordu.
 *
 * Rengi ya da harfi farklı olan ayrı üründür (başlığı ve açıklaması onunla
 * ayrışır, lib/catalog/sayfaBasligi): "a harfli kolye" arayan S harfli sayfaya
 * bağlanmaz. Aynı renk ve harfteki üyelerin hedefi eskisi gibi kapaktır. Kart
 * gruplaması ve sayfanın görünümü değişmez.
 */
export type DizinUrunu = GroupableProduct & {
  trendyol_title?: string | null
  trendyol_color?: string | null
}

/** Addaki açık beyan önce gelir; harf ürününde renk alanı harfi taşır, sayılmaz. */
export function ayiranRenk(u: DizinUrunu): string | null {
  return (
    urunMetalRengi({ gorunenAd: u.display_title, trendyolAdi: u.trendyol_title, renk: u.trendyol_color }) ??
    digerRenk(u.trendyol_color)
  )
}

/** Sayfayı kardeşlerinden ayıran renk ve harf; ikisi de yoksa null. */
const ayiran = (u: DizinUrunu): string | null =>
  [ayiranRenk(u), adHarfi(u.display_title)].filter(Boolean).join('|') || null

/** Üyenin arama motoruna gösterdiği sayfa: aynı renk ve harftekilerin kapağı. */
export function dizinHedefi<T extends DizinUrunu>(uye: DizinUrunu, uyeler: T[]): T | null {
  const kendi = ayiran(uye)
  const benzerleri = kendi ? uyeler.filter((u) => ayiran(u) === kendi) : []
  return pickCover(benzerleri.length > 0 ? benzerleri : uyeler)
}

/** Gruptan haritaya giren sayfalar — kapak her zaman ilk sırada. */
export function dizinSayfalari<T extends DizinUrunu>(uyeler: T[]): T[] {
  const kapak = pickCover(uyeler)
  const hedefler = new Map<string, T>()
  for (const u of [...(kapak ? [kapak] : []), ...uyeler]) {
    const hedef = dizinHedefi(u, uyeler)
    if (hedef?.slug) hedefler.set(hedef.slug, hedef)
  }
  return [...hedefler.values()]
}
