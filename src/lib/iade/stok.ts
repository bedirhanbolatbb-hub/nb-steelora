/**
 * İade gelen küpe ve piercing yeniden satılmaz (22 Ara 2026).
 *
 * KUSUR: "Parayı iade et" bütün ürünleri stoka, oradan Trendyol'a geri
 * ekliyordu. Mağaza paketi açılmış takıyı da iade alıyor; kulağa takılmış
 * olabilecek parça başka müşteriye gitmemeli.
 *
 * Hediye setinin kategorisi "Bijuteri Set": küpe yalnız adında yazar, bu yüzden
 * ada da bakılır. Kargoya verilmeden iptal edilen siparişte bu kural işlemez
 * (lib/admin/executeOrderCancellation), ürün mağazadan hiç çıkmamıştır.
 */
export function yenidenSatilmaz(u: {
  trendyol_category?: string | null
  trendyol_title?: string | null
  override_title?: string | null
}): boolean {
  const metin = [u.trendyol_category, u.trendyol_title, u.override_title].join(' ').toLocaleLowerCase('tr')
  return /küpe|piercing/.test(metin.replace(/ı/g, 'i'))
}

/** İade kaydına ve panel iletisine yazılan stok cümlesi. */
export function stokSonucu(s: { stokEklendi: boolean; satilmayacakVar: boolean }): string {
  if (!s.satilmayacakVar) return s.stokEklendi ? 'ürünler stoka geri eklendi' : 'stok değişmedi'
  return s.stokEklendi
    ? 'ürünler stoka geri eklendi, küpe ve piercing eklenmedi'
    : 'küpe ve piercing stoka eklenmedi'
}
