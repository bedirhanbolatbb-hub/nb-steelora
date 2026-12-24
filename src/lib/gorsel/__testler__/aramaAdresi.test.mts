/**
 * Yakın çekim kareler (23 Ara 2026): listeyi okuma, arama motoruna verilen adres
 * ve Pinterest'e verilen adres.
 * Çalıştırma: npx tsx src/lib/gorsel/__testler__/aramaAdresi.test.mts
 */
import { strict as assert } from 'node:assert'

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://ornekproje.supabase.co'
const { MEDYA_YOLU, aramaAdresi } = await import('@/lib/gorsel/aramaAdresi')
const { gercekFotograflar, gorselListesiHatasi, kanalVideolari, urunKareleri, urunVideolari, urunVideosu, yakinKareler } =
  await import('@/lib/besleme/gorselListeleri')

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
// Trendyol, üründe başka bir fotoğraf değişince adresin klasörünü değiştirir; kimlik aynı kalır.
const adres = (klasor: string, kimlik: string) =>
  `https://cdn.dsmcdn.com/${klasor}/${kimlik}-1710-3cfb-bbef-8eedb4cb9f87/1_org_zoom.jpg`
assert.deepEqual(
  gercekFotograflar([adres('ty1/20261224/12', '395e3b41'), adres('ty1/20261224/12', 'cc1a59b0')], new Set([adres('ty9/20261224/00', '395e3b41')])),
  [adres('ty1/20261224/12', 'cc1a59b0')]
)

// Ürün videoları: kod, depodaki dosya ve/ya YouTube adresi. Google yalnız YouTube'dakini alır; dosyasız satırda sitede düğme çıkmaz.
const VIDEO = '2026-12-24/kelebek-charm-bileklik-nbb104-x7k2ab.mp4'
const VIDEO_DEPO = 'https://ornekproje.supabase.co/storage/v1/object/public/video/'
const videolar = `nbb104 ${VIDEO} https://youtube.com/shorts/QRdneLQI4xI\nNBKP091- ${VIDEO}\nNBB1 ${VIDEO} https://kotu.example/a\nNBB2 ../x.mp4\nNBB3 ${YOL}\nNBB4\nNBB5 https://youtu.be/QRdneLQI4xI\nNBB6 https://youtu.be/QRdneLQI4xI ${VIDEO}`
assert.deepEqual(urunVideolari(videolar), {
  NBB104: { dosya: VIDEO_DEPO + VIDEO, youtube: 'QRdneLQI4xI' },
  'NBKP091-': { dosya: VIDEO_DEPO + VIDEO, youtube: null },
  NBB5: { dosya: null, youtube: 'QRdneLQI4xI' },
})
assert.equal(urunVideosu(videolar, ' nbkp091- ')?.dosya, VIDEO_DEPO + VIDEO)
assert.equal(urunVideosu(videolar, 'NBB2'), null)
assert.equal(urunVideosu(null, null), null)
assert.deepEqual(kanalVideolari('google', urunVideolari(videolar)), {
  NBB104: 'https://www.youtube.com/watch?v=QRdneLQI4xI',
  NBB5: 'https://www.youtube.com/watch?v=QRdneLQI4xI',
})
assert.deepEqual(kanalVideolari('pinterest', urunVideolari(videolar)), {})
for (const a of ['https://www.youtube.com/watch?v=QRdneLQI4xI', 'https://youtu.be/QRdneLQI4xI', 'https://www.youtube.com/shorts/QRdneLQI4xI?feature=share'])
  assert.equal(urunVideosu(`A ${VIDEO} ${a}`, 'A')?.youtube, 'QRdneLQI4xI')
assert.equal(gorselListesiHatasi('urun_videolari', `NBB104 ${VIDEO}`), null)
assert.match(gorselListesiHatasi('urun_videolari', videolar) ?? '', /^3\. satır "ürün kodu, boşluk, video dosyası/)

console.log('✓ yakın çekim kareler ve ürün videoları: adres, liste, yapay zekâ ayrımı')
