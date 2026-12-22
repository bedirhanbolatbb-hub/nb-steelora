/**
 * Ödeme sayfasına hangi düğmeden gelindi (22 Ara 2026).
 *
 * Üç haftada sepete ürün koyan 11 kişiden hiçbiri ödeme sayfasını açmadı; bunun
 * üzerine ödemeye giden dört yol açıldı (çekmece, alttaki çubuk, ürün sayfası,
 * sepet sayfası). Hangisinin işe yaradığı `begin_checkout` olayının `meta.yer`
 * alanından okunur. Sayfa geçişi tarayıcıda olduğu için değer bellekte taşınır;
 * adrese ya da depolamaya yazılmaz.
 */
export type OdemeYolu = 'cekmece' | 'cubuk' | 'urun' | 'sepet'

let son: OdemeYolu | null = null

export const odemeYoluYaz = (yol: OdemeYolu) => {
  son = yol
}

export const odemeYoluOku = () => son
