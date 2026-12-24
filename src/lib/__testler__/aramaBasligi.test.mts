import { strict as assert } from 'node:assert'
import { addakiMetalRengi, aramaBasligi, digerRenk, setParcaSayisi, sinirda, type BaslikGirdisi } from '@/lib/catalog/aramaBasligi'
import { paketsizAd } from '@/lib/catalog/paketsizAd'

/** Besleme başlığı — çalıştır: npx tsx src/lib/__testler__/aramaBasligi.test.mts */

const CELIK = { malzeme: 'stainless_steel', cinsiyet: 'women' } as const
const PIRINC = { malzeme: 'plated_brass', cinsiyet: 'women' } as const

// Örnekler sitedeki gerçek ürünlerden (22 Ara 2026).
const durumlar: [string, BaslikGirdisi, string][] = [
  ['NBKP044 kalp vitrin adından gelir',
    { ...PIRINC, gorunenAd: 'Bombeli Kalp Küpe', trendyolAdi: 'Gold Renk Bomba Model Kadın Çivi Küpe', renk: 'Altın' },
    'Bombeli Kalp Kadın Çivi Küpe, Gold Renk, Kaplama Pirinç'],
  ['NBK124 özelliği yalnız vitrin adında',
    { ...CELIK, gorunenAd: 'Yonca Çift Sıra Kolye', trendyolAdi: 'Çelik Kolye Gold', renk: 'Altın' },
    'Yonca Çift Sıra Kadın Çelik Kolye, Gold Renk, 316L Paslanmaz Çelik'],
  ['NBB104 charm bileklik tek kalıp',
    { ...PIRINC, gorunenAd: 'Kelebek Charm Bileklik', trendyolAdi: 'Kelebek Figürlü Sallantılı Charm Tasarımlı Gümüş Renk Kadın Bileklik', renk: 'Gümüş' },
    'Kelebek Figürlü Sallantılı Kadın Charm Bileklik, Gümüş Renk, Kaplama Pirinç'],
  ['NBY027 "Gold Kaplama" ve "Zarif" gider',
    { ...PIRINC, gorunenAd: 'Minimal Ayarlanabilir Yüzük — Gold', trendyolAdi: 'Gold Kaplama Minimal Kadın Yüzük Ayarlanabilir Zarif Tasarım', renk: 'Altın' },
    'Ayarlanabilir Minimal Kadın Yüzük, Gold Renk, Kaplama Pirinç'],
  ['NBK069 renk alanı ters, addaki kazanır',
    { ...CELIK, gorunenAd: 'Zincir Kedi Kolye', trendyolAdi: 'Gümüş Renk Zincir Zirkon Taşlı Kedi Figürlü Çelik Kadın Kolye', renk: 'Altın' },
    'Kedi Figürlü Zirkon Taşlı Kadın Çelik Kolye, Gümüş Renk, 316L Paslanmaz Çelik'],
  ['NBK050 iki adın rengi çelişiyor: vitrinden ekleme yok',
    { ...CELIK, gorunenAd: 'Mor Mineli Oval Çiçek Kolye', trendyolAdi: '316L Çelik Gold Renk Zincir Mavi Mineli Çiçek İşlemeli Zirkon Taşlı Kelebek Detay Portre Model Kolye', renk: 'Altın' },
    'Mavi Mineli Çiçek İşlemeli Zirkon Taşlı Kelebek Detaylı Portre Kadın Çelik Kolye, Gold Renk, 316L Paslanmaz Çelik'],
  ['NBKP031 gümüş olan yalnız çivisi, sona yazılır',
    { ...PIRINC, gorunenAd: 'Siyah Taşlı Çivi Küpe Seti', trendyolAdi: 'Gold Renk 925 Ayar Gümüş Çivi Kadın Küpe Seti', renk: 'Altın' },
    'Kadın Çivi Küpe Seti, Gold Renk, Kaplama Pirinç, Çivisi 925 Ayar Gümüş'],
  ['NBKP072 "Kalın Kadın" olmaz',
    { ...CELIK, gorunenAd: 'Kalın Halka Küpe', trendyolAdi: 'Kalın Halka Model Kadın Çelik Küpe Gold Renk', renk: 'Altın' },
    'Kadın Kalın Çelik Halka Küpe, Gold Renk, 316L Paslanmaz Çelik'],
  ['NBK144 özelliksiz ürün',
    { malzeme: 'stainless_steel', cinsiyet: 'men', gorunenAd: 'Erkek Çelik Kolye', trendyolAdi: 'Erkek Çelik Kolye 60 cm', renk: 'Gümüş', olcu: '60 cm' },
    'Erkek Çelik Kolye, Gümüş Renk, 316L Paslanmaz Çelik, 60 cm'],
  ['NBP001 piercingde cinsiyet yazmıyorsa eklenmez',
    { ...CELIK, gorunenAd: 'At Nalı Piercing — Silver', trendyolAdi: 'Taşlı At Nalı Model Gümüş Renk Çelik Piercing', renk: 'Gümüş' },
    'Taşlı At Nalı Çelik Piercing, Gümüş Renk, 316L Paslanmaz Çelik'],
  ['NBKP104 renk türden sonra yazılmış',
    { ...PIRINC, gorunenAd: 'Yengeç Deniz Kabuğu Küpe', trendyolAdi: 'Yengeç Figürlü Deniz Kabuğu Detaylı Sallantılı Kadın Küpe Kırmızı', renk: 'Kırmızı' },
    'Yengeç Figürlü Deniz Kabuğu Detaylı Sallantılı Kadın Küpe, Kırmızı, Kaplama Pirinç'],
  ['NBB075 VIP gider, el zinciri kalır',
    { ...PIRINC, gorunenAd: 'VIP Şahmeran', trendyolAdi: 'Gold Renk Kaplama Kadın Şahmeran Bileklik Yüzüklü El Zinciri', renk: 'Altın' },
    'Kadın Şahmeran Bileklik, Yüzüklü El Zinciri, Gold Renk, Kaplama Pirinç'],
  ['NBK064 yazım düzeltilir',
    { ...CELIK, gorunenAd: 'Fotoğraf Makinesi Kolye', trendyolAdi: '316L Çelik Gold Renk Zirkon Taşlı Sallantı Fotoğraf Makinası Figür Charm Kolye', renk: 'Altın' },
    'Zirkon Taşlı Sallantılı Fotoğraf Makinesi Figürlü Charm Kadın Çelik Kolye, Gold Renk, 316L Paslanmaz Çelik'],
  ['NBSET01 hediye seti',
    { ...PIRINC, trendyolAdi: 'Ay ve Yıldız Figürlü Gold Renk Kolye, Charm Bileklik ve Küpe Hediye Seti', renk: 'Altın' },
    'Kadın Takı Seti: Ay ve Yıldız Figürlü Kolye, Charm Bileklik ve Küpe, Gold Renk, Hediye Seti'],
  ['NBK164-12 harf (adı S5-05 eki yazılmış hâliyle)',
    { ...CELIK, gorunenAd: 'Balon Harf Kolye — Gold · S', trendyolAdi: 'Balon Gold Renk Çelik Harf Kolye', renk: 'S', harf: 'S' },
    'S Harfli Balon Kadın Çelik Harf Kolye, Gold Renk, 316L Paslanmaz Çelik'],
  ['NBY033-7 yüzük ölçüsü',
    { ...CELIK, gorunenAd: 'Düz Bant Yüzük', trendyolAdi: 'Düz Bant Model Kadın Gold Renk Paslanmaz Çelik Yüzük', renk: 'Altın', beden: '7' },
    'Düz Bant Kadın Çelik Yüzük, Gold Renk, 316L Paslanmaz Çelik, Ölçü 7'],
]
let gecen = 0
for (const [ne, girdi, beklenen] of durumlar) {
  assert.equal(aramaBasligi(girdi).baslik, beklenen, ne)
  gecen++
}

// Trendyol adına eklenen "Hediye Kutulu" (24 Ara 2026) hiçbir başlığı değiştirmez.
for (const [ne, girdi, beklenen] of durumlar) {
  const ad = String(girdi.trendyolAdi)
  const yeniAd = /Hediye Seti$/.test(ad) ? ad.replace(/Hediye Seti$/, 'Hediye Kutulu Takı Seti') : `${ad} Hediye Kutulu`
  assert.equal(aramaBasligi({ ...girdi, trendyolAdi: yeniAd }).baslik, beklenen, `${ne}, yeni adıyla`)
  gecen++
}
for (const [ad, beklenen] of [
  ['Sarmal Küpe Hediye Takı Seti', 'Sarmal Küpe Hediye Seti'],
  ['Hediye Kutulu Çelik Kolye', 'Çelik Kolye'],
  ['Hediye Seti', 'Hediye Seti'],
  [null, ''],
] as const) {
  assert.equal(paketsizAd(ad), beklenen)
  gecen++
}

// Kurallar: pirinç ürün hiçbir girdide çelik ya da altın kaplama diye anılmaz.
for (const ad of ['Çelik Kolye Gold Kaplama', '316L Çelik Gold Renk Zincir Kelebek Kolye', 'Altın Kaplama Şık Kolye']) {
  const b = aramaBasligi({ ...PIRINC, trendyolAdi: ad }).baslik
  assert.doesNotMatch(b, /çelik|316L|(altın|gold) kaplama|şık/i, b)
  assert.match(b, /Kaplama Pirinç/)
  gecen++
}

// Varyantların ortak adında renk ve harf yok, baştaki "ve" kalmaz.
const inci = aramaBasligi({ ...PIRINC, gorunenAd: 'Kalp İnci Bileklik — Beyaz', trendyolAdi: 'Beyaz ve İnci Detaylı Sallantılı Charm Kadın Bileklik Gold Renk', renk: 'Altın' })
assert.equal(inci.aileAdi, 'İnci Görünümlü Sallantılı Kalp Kadın Charm Bileklik')

assert.equal(addakiMetalRengi('Gold Renk 925 Ayar Gümüş Çivi Kadın Küpe'), 'Gold Renk')
assert.equal(addakiMetalRengi('Gold ve Gümüş Renk Kolye'), null)
assert.equal(digerRenk('S'), null)
assert.equal(digerRenk('Altın'), null)
assert.equal(digerRenk('bordo'), 'Bordo')
assert.equal(setParcaSayisi('Gold renk üç parça bu sette bir arada'), '3')
assert.equal(setParcaSayisi('Tek kolye'), null)
assert.equal(sinirda(['a'.repeat(140), 'Gold Renk', '45 cm']), 'a'.repeat(140), 'sınırı aşan parça ve sonrası atılır')
gecen += 9
console.log(`aramaBasligi: ${gecen} kontrol geçti`)
