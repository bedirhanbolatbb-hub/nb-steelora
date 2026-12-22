/**
 * Fiyat süzgecinin aralıkları.
 *
 * Faz 11A: aralıklar kodda sabitti (0–200, 200–500…) ve çoğu boştu; en az ile
 * en çok fiyatın eşit bölünmesine geçildi. 22 Ara 2026 ölçümü: eşit bölme de
 * dağılıma bakmıyor. /urunler'de ilk aralık (200–450 ₺) 286 kartın 230'uydu,
 * mağazanın asıl fiyatı olan ₺399,90'ın sınırı hiç yoktu; "400 TL altı" arayan
 * müşterinin yolu yoktu.
 *
 * Kesim noktaları müşterinin söylediği yuvarlak sınırlardır; kartların %5'inden
 * azını tutan aralık küçük komşusuna katılır, böylece boş ya da tek ürünlük
 * seçenek çıkmaz.
 */

export type FiyatKovasi = { label: string; min: string; max: string }

const KESIMLER = [300, 400, 500, 750]
const EN_AZ_PAY = 0.05

/** @param fiyatlar Kartlarda GÖSTERİLEN fiyatlar (indirim varsa indirimli). */
export function fiyatKovalari(fiyatlar: number[]): FiyatKovasi[] {
  const araliklar = [...KESIMLER, Infinity].map((ust, i) => {
    const alt = i === 0 ? 0 : KESIMLER[i - 1]
    return { alt, ust, adet: fiyatlar.filter((f) => f >= alt && f < ust).length }
  })
  const esik = Math.max(1, fiyatlar.length * EN_AZ_PAY)

  while (araliklar.length > 1) {
    const i = araliklar.reduce((en, a, j) => (a.adet < araliklar[en].adet ? j : en), 0)
    if (araliklar[i].adet >= esik) break
    const onceki = araliklar[i - 1]?.adet ?? Infinity
    const sonraki = araliklar[i + 1]?.adet ?? Infinity
    const sol = onceki <= sonraki ? i - 1 : i
    const [a, b] = araliklar.slice(sol, sol + 2)
    araliklar.splice(sol, 2, { alt: a.alt, ust: b.ust, adet: a.adet + b.adet })
  }

  // Tek aralık kaldıysa seçilecek bir şey yok.
  if (araliklar.length < 2) return []
  return araliklar.map(({ alt, ust }) => ({
    label: alt === 0 ? `₺${ust} altı` : ust === Infinity ? `₺${alt} ve üzeri` : `₺${alt}–${ust}`,
    min: alt === 0 ? '' : String(alt),
    max: ust === Infinity ? '' : String(ust),
  }))
}

/**
 * Kampanya oranı uygulanmış gösterim fiyatı — vitrinFiyat.ts ile aynı kural.
 * Süzgeç müşterinin kartta GÖRDÜĞÜ fiyatla konuşur (Faz 11A-FIX · F5): %30
 * indirimde kartta 195 ₺ yazan ürün "200–350 ₺" aralığında aranıyordu.
 */
export function gosterilenFiyat(liste: number, oran: number | null | undefined): number {
  const o = Number(oran) || 0
  const l = Number(liste) || 0
  if (o <= 0 || o >= 100) return l
  return Math.round(l * (1 - o / 100) * 100) / 100
}
