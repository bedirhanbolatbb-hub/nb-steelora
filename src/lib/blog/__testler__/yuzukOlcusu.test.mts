/**
 * Yüzük ölçüsü çevrimi (22 Ara 2026).
 * Beklenen değerler dört Türk kuyumcusunun yayımladığı tablolarla ve ABD
 * numarasının tanımıyla karşılaştırıldı.
 * Çalıştırma: npx tsx src/lib/blog/__testler__/yuzukOlcusu.test.mts
 */
import { strict as assert } from 'node:assert'
import { aracaBol } from '@/lib/blog/kategori'
import { capinOlculeri, cevrenin, milimetreOku, sayiYaz } from '@/lib/blog/yuzukOlcusu'

// iç çevre (mm) → Türkiye, ABD
for (const [cevre, tr, abd] of [[49, 9, 5], [52, 12, 6], [53, 13, 6.5], [54, 14, 7], [57, 17, 8], [59.5, 19, 9], [62, 22, 10], [67, 27, 12]] as const) {
  const o = cevrenin(cevre)
  assert.ok(o.turkiye.includes(tr), `${cevre} mm: Türkiye ${o.turkiye}`)
  assert.equal(o.abd, abd, `${cevre} mm: ABD ${o.abd}`)
  assert.equal(o.avrupa, Math.round(cevre))
}
assert.deepEqual(cevrenin(54).turkiye, [14, 14])
assert.deepEqual(cevrenin(54.5).turkiye, [14, 15], 'ortada kalan ölçü iki numara söyler')
assert.deepEqual(cevrenin(54.8).turkiye, [15, 15])
assert.equal(cevrenin(54.5).avrupa, 55, 'ondalık bölme payı aşağı yuvarlatmaz')

// iç çap (mm) → iç çevre
assert.deepEqual([capinOlculeri(17.3).cevre, capinOlculeri(17.3).abd, capinOlculeri(16.5).abd, capinOlculeri(18.1).abd], [54.3, 7, 6, 8])
assert.equal(cevrenin(54).cap, 17.2)

assert.deepEqual(['54', '54,5', '54.5 mm', '', 'abc'].map(milimetreOku), [54, 54.5, 54.5, null, null])
assert.deepEqual([17.2, 7.5, 14].map(sayiYaz), ['17,2', '7,5', '14'])

// ── Yazıdaki araç işareti ──
assert.deepEqual(aracaBol('<p>a</p>\n<p>[arac: yuzuk-olcer]</p>\n<p>b</p>'), { once: '<p>a</p>\n', arac: 'yuzuk-olcer', sonra: '\n<p>b</p>' })
assert.deepEqual(aracaBol('<p>a</p><p>[araç: Yuzuk-Olcer]</p>'), { once: '<p>a</p>', arac: 'yuzuk-olcer', sonra: '' })
assert.deepEqual(aracaBol('<p>a</p>'), { once: '<p>a</p>', arac: null, sonra: '' })

console.log('✓ yüzük ölçüsü ve araç işareti')
