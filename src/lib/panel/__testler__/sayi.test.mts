import assert from 'node:assert/strict'
import { panelSayisi, panelSayisiYaDaHata } from '../sayi'

const esit: [unknown, number | null][] = [
  ['399,90', 399.9], ['399.90', 399.9], ['399,9', 399.9], ['400', 400], ['1.299', 1299], ['1,299', 1299],
  ['1.299,90', 1299.9], ['1,299.90', 1299.9], ['1.250.000', 1250000], ['₺ 449,90', 449.9], ['12,5', 12.5],
  ['%25', 25], ['', null], ['  ', null], [null, null], [undefined, null], [349.9, 349.9], ['0', 0],
]
for (const [ham, beklenen] of esit) assert.equal(panelSayisi(ham), beklenen, `${JSON.stringify(ham)} → ${beklenen}`)
for (const bozuk of ['abc', '12a', '1..2', '12.34.567', '3,9999', '-5', '1.29,90', '0.125']) {
  assert.ok(Number.isNaN(panelSayisi(bozuk)), `${bozuk} okunmamalı`)
}
assert.deepEqual(panelSayisiYaDaHata('999,90', 'Min. sepet'), { deger: 999.9 })
assert.ok('hata' in panelSayisiYaDaHata('dokuz yüz', 'Min. sepet'))
console.log('sayi.test: tamam')
