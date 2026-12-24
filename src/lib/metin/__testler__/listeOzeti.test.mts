/** 24 Ara 2026 · Kategori ve seçki sayfalarının canlı rakamlı özeti. */
import { strict as assert } from 'node:assert'
import { listeOzeti } from '@/lib/metin/listeOzeti'
import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'

const k = (fiyat: number, stokta = true) => ({ fiyat, stokta })

const coklu = listeOzeti([k(549.9), k(399.9), k(449.9)])!
assert.ok(coklu.startsWith('Şu an 3 ürün stokta; fiyatlar ₺399,90 ile ₺549,90 arasında.'), coklu)
assert.ok(coklu.includes(`${CAYMA_SURESI_GUN} gün`), 'iade süresi tek kaynaktan')

// Tükenen ürün ne sayılır ne fiyat aralığını genişletir.
assert.ok(listeOzeti([k(399.9), k(449.9), k(99.9, false), k(999.9, false)])!.startsWith('Şu an 2 ürün stokta; fiyatlar ₺399,90 ile ₺449,90'))
// Tek fiyat: "₺X ile ₺X arasında" yazılmaz.
assert.ok(listeOzeti([k(399.9), k(399.9)])!.startsWith('Şu an 2 ürün stokta; fiyatı ₺399,90.'))
// Stok ya da fiyat yoksa cümle hiç basılmaz.
assert.equal(listeOzeti([]), null)
assert.equal(listeOzeti([k(0), k(399.9, false), k(Number.NaN)]), null)

// Marka sesi: ünlem, abartı ve baskı dili yok.
assert.ok(!/!|en iyi|kaçırma|hemen/i.test(coklu))
console.log('✓ liste özeti:', coklu)
