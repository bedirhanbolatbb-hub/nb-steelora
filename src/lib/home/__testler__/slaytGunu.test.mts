/** Slayt günleri: başlangıç ve son gün dâhil, İstanbul takvimiyle. */
import { strict as assert } from 'node:assert'
import { istanbulBugun, slaytDurumu, slaytGunuOku } from '../slaytGunu.ts'

const yilbasi = { baslangic: '2026-12-01', bitis: '2026-12-31' }
assert.equal(slaytDurumu(yilbasi, '2026-11-30'), 'baslamadi')
assert.equal(slaytDurumu(yilbasi, '2026-12-01'), 'gosteriliyor')
assert.equal(slaytDurumu(yilbasi, '2026-12-31'), 'gosteriliyor', 'son gün dâhil')
assert.equal(slaytDurumu(yilbasi, '2027-01-01'), 'bitti')
assert.equal(slaytDurumu({}, '2027-01-01'), 'gosteriliyor', 'tarihsiz slayt hep görünür')
assert.equal(istanbulBugun(new Date('2026-12-31T21:00:00Z')), '2027-01-01', 'UTC 21.00 İstanbul gece yarısı')
assert.equal(istanbulBugun(new Date('2026-12-31T20:59:00Z')), '2026-12-31')
assert.deepEqual([slaytGunuOku('2027-01-01'), slaytGunuOku('1 Ocak'), slaytGunuOku('2027-13-40'), slaytGunuOku('')], ['2027-01-01', null, null, null])
console.log('✓ slayt günleri')
