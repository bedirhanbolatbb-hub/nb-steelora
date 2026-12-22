import { strict as assert } from 'node:assert'
import { gorselKimligi, odakAc, odakBul, odakHaritasi, odakPaketle, odakStili } from '../vitrinOdagi.ts'
import { odakPikselden } from '../odakHesapla.ts'

/** Vitrin kadrajı — çalıştır: npx tsx src/lib/gorsel/__testler__/vitrinOdagi.test.mts */
const url = (k: string) => `https://cdn.dsmcdn.com/mnresize/480/960/ty1/prod/QC/20251108/22/${k}-c0aa-34c7-950b-6351eed956f0/1_org_zoom.jpg`
assert.equal(gorselKimligi(url('63ef2797')), '63ef2797')
assert.equal(gorselKimligi('https://x.supabase.co/storage/v1/object/public/media/a.webp'), null)
assert.equal(gorselKimligi(null), null)

const icerik = {
  vitrin_odak: JSON.stringify({
    '63ef2797': [1.5, 70, 47], '919d1f07': null, d5187cb8: [1, 50, 50], '2dd87b0d': [1, 100, 50],
    bozuk: [1, 2, 3], aaaaaaaa: [9, 1, 1], bbbbbbbb: 'x',
  }),
}
assert.deepEqual(Object.keys(odakHaritasi(icerik.vitrin_odak)).sort(), ['2dd87b0d', '63ef2797', '919d1f07', 'd5187cb8'])
assert.deepEqual(odakHaritasi('bozuk'), {})

const paket = odakPaketle(icerik)
assert.equal(paket.length, 2 * 9, 'kapalı ve ortadaki fotoğraf taşınmaz')
const harita = odakAc(paket)
const o = odakBul(harita, url('63ef2797'))!
assert.ok(Math.abs(o[0] - 1.5) <= 0.025 && Math.abs(o[1] - 70) <= 1.5 && Math.abs(o[2] - 47) <= 1.5, String(o))
assert.equal(odakBul(harita, url('919d1f07')), null)
assert.equal(odakBul(harita, null), null)
assert.equal(odakPaketle({ ...icerik, vitrin_kadraj: 'kapali' }), '')

assert.equal(odakStili(null), undefined)
assert.deepEqual(odakStili([1, 100, 50]), { objectPosition: '50% 100%' })
assert.deepEqual(odakStili([1.5, 70, 47]), { objectPosition: '50% 70%', transform: 'scale(1.5)', transformOrigin: '47% 70%' })

// 240×360 gri zeminde, sağ alttaki küçük altın kare: kart oraya yakınlaşır.
const en = 240, boy = 360
const p = new Uint8Array(en * boy * 3).fill(170)
for (let y = 270; y < 290; y++) for (let x = 170; x < 190; x++) {
  const i = (y * en + x) * 3
  p[i] = 220; p[i + 1] = 170; p[i + 2] = 60
}
const [olcek, dikey, yatay] = odakPikselden(p, en, boy, 3)
assert.ok(olcek > 1.9 && olcek <= 2.1, `ölçek ${olcek}`)
// Kırpımın içinde kare ortada mı? Kırpım: genişlik en/ölçek, yükseklik 1,25 katı.
const g = en / olcek, h = (g * 5) / 4
const sol = (yatay / 100) * (en - g), ust = (dikey / 100) * (boy - h)
assert.ok(Math.abs(sol + g / 2 - 180) < 12 && Math.abs(ust + h / 2 - 280) < 12, `merkez ${sol + g / 2}, ${ust + h / 2}`)
console.log('✓ vitrin kadrajı')
