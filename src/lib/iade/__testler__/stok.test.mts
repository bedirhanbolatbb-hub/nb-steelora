/** İade gelen küpe ve piercing stoka dönmez (22 Ara 2026). */
import { strict as assert } from 'node:assert'
import { stokSonucu, yenidenSatilmaz } from '../stok.ts'

const urun = (trendyol_category: string | null, trendyol_title: string, override_title: string | null = null) =>
  yenidenSatilmaz({ trendyol_category, trendyol_title, override_title })

assert.equal(urun('Çelik Küpe', 'Halka Model Gold'), true)
assert.equal(urun('ÇELİK KÜPE', 'HALKA MODEL'), true)
assert.equal(urun('Piercing', 'Göbek Taşlı'), true)
assert.equal(urun(null, 'GÖBEK PIERCING'), true, 'noktasız büyük I')
assert.equal(urun('Bijuteri Set', 'Ay Yıldız Set', 'Ay Yıldız Kolye, Bileklik ve Küpe Seti'), true, 'sette küpe adında yazar')
assert.equal(urun('Çelik Kolye', 'Kalp Kolye Gold'), false)
assert.equal(urun('Bijuteri Set', 'Kolye ve Bileklik Seti'), false)

assert.equal(stokSonucu({ stokEklendi: true, satilmayacakVar: false }), 'ürünler stoka geri eklendi')
assert.equal(stokSonucu({ stokEklendi: false, satilmayacakVar: false }), 'stok değişmedi')
assert.equal(stokSonucu({ stokEklendi: true, satilmayacakVar: true }), 'ürünler stoka geri eklendi, küpe ve piercing eklenmedi')
assert.equal(stokSonucu({ stokEklendi: false, satilmayacakVar: true }), 'küpe ve piercing stoka eklenmedi')
console.log('✓ iade stok kuralı')
