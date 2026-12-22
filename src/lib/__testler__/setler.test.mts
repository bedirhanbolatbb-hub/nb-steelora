import { strict as assert } from 'node:assert'
import type { OneriUrunu } from '../catalog/oneri.ts'
import { parcaninSeti, setParcalari, setleriOku } from '../catalog/setler.ts'

/** Hediye seti ve parçaları (22 Ara 2026). */
const u = (kod: string, fiyat: number, stok = 3, ek: Partial<OneriUrunu> = {}) =>
  ({ id: kod, slug: kod, trendyol_barcode: kod, trendyol_price: fiyat, override_price: null, trendyol_stock: stok, ...ek }) as OneriUrunu
const kodlar = (l: OneriUrunu[] | null | undefined) => l?.map((x) => x.id) ?? null

const setler = setleriOku(`
NBSET01 = NBK105, NBB137, NBKP084
nbset05=NBK106;NBB126  nbkp0891

NBSET02 = NBK080, NBB109
bozuk satır
NBSET99 = NBK105
`)
assert.deepEqual([...setler], [
  ['NBSET01', ['NBK105', 'NBB137', 'NBKP084']],
  ['NBSET05', ['NBK106', 'NBB126', 'NBKP0891']],
  ['NBSET02', ['NBK080', 'NBB109']],
], 'tek parçalı ve bozuk satır atlanır')
assert.equal(setleriOku(null).size, 0)

const s1 = u('NBSET01', 749)
const [k105, b137, kp084] = [u('NBK105', 479.9), u('NBB137', 499.9), u('NBKP084', 499.9)]
assert.deepEqual(kodlar(setParcalari(s1, [kp084, b137, k105, s1], setler)), ['NBK105', 'NBB137', 'NBKP084'], 'yazılan sırayla')
assert.equal(setParcalari(s1, [k105, b137], setler), null, 'parçası satışta olmayan sette toplam yazılmaz')
assert.equal(setParcalari(s1, [k105, b137, u('NBKP084', 499.9, 0)], setler), null, 'tükenen parça satışta sayılmaz')
assert.equal(setParcalari(k105, [k105], setler), null, 'set olmayan ürün')
// Barkod tedarikçide küçük harfli durabiliyor (nbkp093).
const s5 = u('NBSET05', 749)
const hepsi5 = [s5, u('nbk106', 479.9), u('NBB126', 499.9), u('nbkp0891', 449.9)]
assert.deepEqual(kodlar(setParcalari(s5, hepsi5, setler)), ['nbk106', 'NBB126', 'nbkp0891'])
assert.equal(parcaninSeti(hepsi5[1], hepsi5, setler)?.set.id, 'NBSET05')

assert.equal(parcaninSeti(k105, [k105, b137, kp084], setler), null, 'set satışta değilse kart yok')
assert.equal(parcaninSeti(u('NBB109', 499.9), [u('NBSET02', 849), u('NBK080', 449.9), u('NBB109', 499.9)], setler), null, 'öne çıkarılmayan set önerilmez')
const iki = setleriOku('SETA = P, Q\nSETB = P, R')
const p = u('P', 400)
assert.equal(parcaninSeti(p, [p, u('Q', 100), u('R', 450), u('SETA', 450), u('SETB', 500)], iki)?.set.id, 'SETB', 'farkı büyük olan')
console.log('✓ setler')
