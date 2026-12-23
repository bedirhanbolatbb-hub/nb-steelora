/**
 * Yakın çekim kareler (23 Ara 2026): listeyi okuma, arama motoruna verilen adres
 * ve Pinterest'e verilen adres.
 * Çalıştırma: npx tsx src/lib/gorsel/__testler__/aramaAdresi.test.mts
 */
import { strict as assert } from 'node:assert'

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://ornekproje.supabase.co'
const { MEDYA_YOLU, aramaAdresi } = await import('@/lib/gorsel/aramaAdresi')
const { gercekFotograflar, gorselListesiHatasi, urunKareleri, yakinKareler } = await import('@/lib/besleme/gorselListeleri')

const DEPO = 'https://ornekproje.supabase.co/storage/v1/object/public/media/'
const YOL = '2026-12-24/samanyolu-bileklik-nbb083-x7k2ab.jpg'

// Depo adresi kendi alan adımıza çevrilir; başka adrese dokunulmaz.
assert.equal(aramaAdresi(DEPO + YOL), `https://www.nbsteelora.com/gorsel/${YOL}`)
assert.equal(aramaAdresi(`${DEPO}${YOL}?v=2`), `https://www.nbsteelora.com/gorsel/${YOL}`)
for (const a of [
  'https://cdn.dsmcdn.com/ty1/prod/QC/1/1_org_zoom.jpg',
  `${DEPO}yorumlar/abc/foto.jpg`,
  `https://kotu.example/storage/v1/object/public/media/${YOL}`,
  '',
])
  assert.equal(aramaAdresi(a), a)

// Rotanın kabul ettiği yol: yalnız gün klasörü + harf, rakam, tire + görsel uzantısı.
for (const y of [YOL, '2026-08-27/mtbp6zp9-3dyd58.webp']) assert.match(y, MEDYA_YOLU)
for (const y of [
  '2026-12-24/../gizli.jpg', '2026-12-24/a/b.jpg', 'yorumlar/a.jpg', '2026-12-24/a.svg', '2026-12-24/a.jpg?x=1',
  '2026-12-24/%2e%2e/a.jpg', '2026-12-24/-a.jpg', '/2026-12-24/a.jpg',
])
  assert.doesNotMatch(y, MEDYA_YOLU)

// Liste: tam adres ya da medya yolu; kod büyük harfe çevrilir; bozuk satır okunmaz.
const YOL2 = '2026-12-25/samanyolu-bileklik-nbb083-p4m8zz.jpg'
const liste = `nbb083 ${YOL} ${YOL2}\nNBKP091- ${DEPO}${YOL}\nNBB1 http://a.b/1.jpg\nNBB2 ../x.jpg\n\nNBB3 a b\nNBB4 ${YOL} b\nNBB5`
assert.deepEqual(yakinKareler(liste), { NBB083: [DEPO + YOL, DEPO + YOL2], 'NBKP091-': [DEPO + YOL] })
assert.deepEqual(urunKareleri(liste, ' Nbb083 '), [DEPO + YOL, DEPO + YOL2])
assert.deepEqual(urunKareleri(liste, 'NBB9'), [])
assert.deepEqual(urunKareleri(null, null), [])
assert.equal(gorselListesiHatasi('besleme_gorselleri', `NBB083 ${YOL} ${YOL2}`), null)
assert.match(gorselListesiHatasi('besleme_gorselleri', liste) ?? '', /^3\. satır/)

// Yapay zekâ karesi çıkar; ürünün tek fotoğrafı oysa kalır.
const yz = new Set(['b'])
assert.deepEqual(gercekFotograflar(['a', 'b', 'c'], yz), ['a', 'c'])
assert.deepEqual(gercekFotograflar(['b'], yz), ['b'])
assert.deepEqual(gercekFotograflar(null, yz), [])

console.log('✓ yakın çekim kareler: adres, liste, yapay zekâ ayrımı')
