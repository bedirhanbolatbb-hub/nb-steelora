/** Panelde yazılan soru-cevap metninin okunması. */
import { strict as assert } from 'node:assert'
import { sorulariOku } from '../seckiSorulari.ts'

assert.deepEqual(
  sorulariOku('Suya girer mi?\nDuştan önce çıkarın.\nAyrıntı [rehberde](/blog/su).\n\n\nGümüş mü?\r\nHayır, çelik.\r\n'),
  [
    { soru: 'Suya girer mi?', cevap: 'Duştan önce çıkarın. Ayrıntı [rehberde](/blog/su).' },
    { soru: 'Gümüş mü?', cevap: 'Hayır, çelik.' },
  ]
)
assert.deepEqual(sorulariOku('Yalnız soru yazılmış\n\nSoru?\nCevap.'), [{ soru: 'Soru?', cevap: 'Cevap.' }], 'cevapsız soru basılmaz')
assert.deepEqual([sorulariOku(''), sorulariOku(null), sorulariOku('  \n \n ')], [[], [], []])
console.log('✓ seçki soruları')
