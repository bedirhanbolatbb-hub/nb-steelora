import assert from 'node:assert/strict'
import { sayfaAciklamasi, sayfaBasligi } from '../catalog/sayfaBasligi.ts'
import { dizinHedefi, dizinSayfalari } from '../catalog/dizinHedefi.ts'

/** Ürün sayfasının Google başlığı ve dizine giren sayfa kuralı (22 Ara 2026). */
let gecen = 0
const sinama = (f: () => void) => {
  f()
  gecen++
}

const celik = { malzeme: 'stainless_steel', cinsiyet: 'women' }
const pirinc = { malzeme: 'plated_brass', cinsiyet: 'women' }

// ── Başlık: tür öne, renk sona; marka eki yalnız sığarsa
sinama(() =>
  assert.equal(
    sayfaBasligi({ ...celik, trendyolAdi: 'Samanyolu Kalın Zincir Kadın Çelik Kolye Gold Renk', gorunenAd: 'Samanyolu Kolye' }),
    'Samanyolu Kalın Zincir Kadın Çelik Kolye, Gold Renk'
  )
)
sinama(() =>
  assert.equal(
    sayfaBasligi({ ...celik, trendyolAdi: '316L Çelik Güneş Figürlü Gold Renk Kadın Kolye', gorunenAd: 'Güneş Kolye' }),
    'Güneş Figürlü Kadın Çelik Kolye, Gold Renk | NB Steelora'
  )
)
// Sığmayınca önce "Kadın", sonra dolgular, sonra "Zirkon Taşlı" düşer; renk düşmez.
sinama(() =>
  assert.equal(
    sayfaBasligi({
      ...celik,
      trendyolAdi: 'Zirkon Taşlı Sallantılı Kelebek Figürlü Çelik Göbek Piercing Gümüş Renk',
      gorunenAd: 'Sallantılı Kelebek Piercing',
    }),
    'Kelebek Sallantılı Çelik Göbek Piercing, Gümüş Renk'
  )
)
// Erkek ürününde cinsiyet aranan kelimedir, düşmez.
sinama(() =>
  assert.match(
    sayfaBasligi({ malzeme: 'stainless_steel', cinsiyet: 'men', trendyolAdi: 'Gümüş Renk Kalın Zincir Model Erkek Çelik Bileklik 19 cm', gorunenAd: 'Erkek Kalın Zincir Bileklik', olcu: '19 cm' }),
    /^Kalın Zincir Erkek Çelik Bileklik, Gümüş Renk, 19 cm/
  )
)
// Kaplama üründe "çelik" yazılmaz, malzeme sığarsa eklenir.
sinama(() =>
  assert.equal(
    sayfaBasligi({ ...pirinc, trendyolAdi: 'Gold Renk Bomba Model Kadın Çivi Küpe', gorunenAd: 'Bomba Kalp Küpe' }),
    'Kalp Kadın Çivi Küpe, Gold Renk, Kaplama Pirinç'
  )
)
// Set: panelde ad verilmişse o; yoksa adın teması.
sinama(() =>
  assert.equal(
    sayfaBasligi({
      cinsiyet: 'women',
      malzeme: 'unknown',
      trendyolAdi: 'Ay ve Güneş Figürlü Gold Renk Kolye, Ay Yıldız Bileklik ve Sarmal Küpe Hediye Seti',
      gorunenAd: 'Ay ve Güneş Seti: Kolye, Bileklik, Küpe',
    }),
    'Ay ve Güneş Hediye Takı Seti: Kolye, Bileklik, Küpe, Gold Renk'
  )
)
sinama(() =>
  assert.equal(
    sayfaBasligi({
      cinsiyet: 'women',
      malzeme: 'unknown',
      trendyolAdi: 'Ay ve Güneş Figürlü Gold Renk Kolye, Ay Yıldız Bileklik ve Sarmal Küpe Hediye Seti',
      gorunenAd: 'Ay ve Güneş Figürlü Gold Renk Kolye, Ay Yıldız Bileklik ve Sarmal Küpe Hediye Seti',
    }),
    'Ay ve Güneş Hediye Takı Seti: Kolye, Bileklik, Küpe, Gold Renk'
  )
)

// Aynı setin iki rengi panelde "…, Üç Parça — Altın Rengi" diye adlanınca
// parçalar başlıkta yazılır, renk Trendyol adından gelir.
sinama(() =>
  assert.equal(
    sayfaBasligi({
      cinsiyet: 'women',
      malzeme: 'unknown',
      trendyolAdi: 'Ay Yıldız Figürlü Gümüş Renk Kolye, Bileklik ve Küpe Hediye Seti',
      gorunenAd: 'Ay Yıldız Seti, Üç Parça — Gümüş Rengi',
    }),
    'Ay Yıldız Hediye Takı Seti: Kolye, Bileklik, Küpe, Gümüş Renk'
  )
)

// ── Açıklama: tam ad, gerçek malzeme, fiyat ve koşullar
sinama(() =>
  assert.equal(
    sayfaAciklamasi(
      { ...celik, trendyolAdi: '316L Çelik Güneş Figürlü Gold Renk Kadın Kolye', gorunenAd: 'Güneş Kolye' },
      '₺449,90'
    ),
    'Güneş Figürlü Kadın Çelik Kolye, Gold Renk. 316L paslanmaz çelik. ₺449,90; ücretsiz kargo, hediye kutusu, 14 gün iade.'
  )
)

// ── Dizine giren sayfa: rengi başka olan kendi sayfasını gösterir
const uye = (slug: string, ad: string, renk: string | null, gun: number, stok = 3) => ({
  id: slug,
  slug,
  trendyol_title: ad,
  trendyol_color: renk,
  trendyol_stock: stok,
  created_at: `2026-0${gun}-01T00:00:00Z`,
})
const gold = uye('gold', 'Kelebek Charm Bileklik Gold Renk', 'Altın', 1)
const goldYeni = uye('gold-yeni', 'Kelebek Charm Bileklik Gold Renk', 'Altın', 2)
const gumus = uye('gumus', 'Kelebek Charm Bileklik Gümüş Renk', 'Gümüş', 3)
sinama(() => assert.equal(dizinHedefi(gumus, [gold, goldYeni, gumus])?.slug, 'gumus'))
sinama(() => assert.equal(dizinHedefi(goldYeni, [gold, goldYeni, gumus])?.slug, 'gold'))
sinama(() => assert.deepEqual(dizinSayfalari([goldYeni, gumus, gold]).map((u) => u.slug), ['gold', 'gumus']))
// Renk adda yoksa alandan okunur; harf (tek karakter) renk sayılmaz.
const pembe = uye('pembe', 'Yengeç Küpe Pembe', 'Pembe', 1)
const kirmizi = uye('kirmizi', 'Yengeç Küpe Kırmızı', 'Kırmızı', 2)
sinama(() => assert.equal(dizinSayfalari([pembe, kirmizi]).length, 2))
const s = uye('s', 'Balon Gold Renk Çelik Harf Kolye', 'S', 1)
const t = uye('t', 'Balon Gold Renk Çelik Harf Kolye', 'T', 2)
sinama(() => assert.deepEqual(dizinSayfalari([s, t]).map((u) => u.slug), ['s']))
// Harfi adında yazan takı kendi sayfasını gösterir; aynı harfin ikinci kaydı kapağını.
const harfli = (slug: string, harf: string, gun: number) => ({
  ...uye(slug, 'Balon Gold Renk Çelik Harf Kolye', harf, gun),
  display_title: `Balon Harf Kolye — Altın Rengi · ${harf}`,
})
const harfler = [harfli('a', 'A', 1), harfli('b', 'B', 2), harfli('b2', 'B', 3)]
sinama(() => assert.deepEqual(dizinSayfalari(harfler).map((u) => u.slug), ['a', 'b']))
sinama(() => assert.equal(dizinHedefi(harfler[2], harfler)?.slug, 'b'))

console.log(`sayfaBasligi ve dizinHedefi: ${gecen} kontrol geçti`)
