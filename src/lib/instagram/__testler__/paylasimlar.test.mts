/**
 * Instagram seçkisi (22 Ara 2026).
 * Çalıştırma: npx tsx src/lib/instagram/__testler__/paylasimlar.test.mts
 */
import { strict as assert } from 'node:assert'
import { INSTAGRAM_PAYLASIMLARI, paylasimSeckisiTaze, yayindakiPaylasimlar } from '@/lib/instagram/paylasimlar'

const an = (t: string) => Date.parse(t)

for (const p of INSTAGRAM_PAYLASIMLARI) {
  assert.ok(Number.isFinite(an(p.yayin)), `tarih: ${p.yayin}`)
  assert.ok(p.barkodlar.length > 0 && p.baslik.length > 0 && !/[!]/.test(p.baslik), p.yayin)
}

// Saati gelmemiş gönderi görünmez, en yenisi başta.
const liste = yayindakiPaylasimlar(an('2026-12-22T12:00:00+03:00'))
assert.equal(liste[0].yayin, '2026-12-21T13:15:00+03:00')
assert.ok(liste.every((p) => an(p.yayin) <= an('2026-12-22T12:00:00+03:00')))

// En yeni gönderi 10 günden eskiyse seçki kapanır; hiç gönderi yoksa da.
assert.equal(paylasimSeckisiTaze(an('2026-12-22T12:00:00+03:00')), true)
assert.equal(paylasimSeckisiTaze(an('2027-01-08T12:00:00+03:00')), true)
assert.equal(paylasimSeckisiTaze(an('2027-01-08T13:16:00+03:00')), false)
assert.equal(paylasimSeckisiTaze(an('2026-11-01T00:00:00+03:00')), false)

console.log(`✓ Instagram seçkisi (${INSTAGRAM_PAYLASIMLARI.length} gönderi)`)
