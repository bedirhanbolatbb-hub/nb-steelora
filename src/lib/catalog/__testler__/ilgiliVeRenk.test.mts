/**
 * İki kural (31 Ara 2026):
 *  1. Ürün anlatımındaki "ilgili ürünler" paragrafı yalnız sayfada görünür;
 *     beslemeye, yapısal veriye ve ölçüye karışmaz.
 *  2. Mağaza adında yazan metal rengi, Trendyol'un "Renk" alanını yener.
 * Çalıştırma: npx tsx src/lib/catalog/__testler__/ilgiliVeRenk.test.mts
 */
import { strict as assert } from 'node:assert'
import { beslemeAciklamasi } from '@/lib/besleme/aciklama'
import { renkDegeri } from '@/lib/besleme/kalemler'
import { aramaBasligi, urunMetalRengi } from '@/lib/catalog/aramaBasligi'
import { ilgiliSiz } from '@/lib/catalog/description'
import { ayiranRenk } from '@/lib/catalog/dizinHedefi'
import { urunOlcusu } from '@/lib/catalog/olculer'
import { renkGrubu } from '@/lib/catalog/renk'
import { sayfaBasligi } from '@/lib/catalog/sayfaBasligi'
import { plainText } from '@/lib/seo'

const ANLATIM =
  '<div class="space-y-3"><p>Altın renginde ince bir halka; ne taşı ne deseni vardır.</p>' +
  '<p>Küçük boyu kulağa yakın durur. Altın rengi kaplama pirinçtir.</p>' +
  '<p data-ilgili="1">6 cm\'lik boyu <a href="/urun/x" class="y">İnce Halka Küpe, büyük boy</a>. Çelik hâli için sayfaya bakın.</p></div>'

// 1) ilgili paragraf
const kalan = plainText(ilgiliSiz(ANLATIM))
assert.equal(kalan, 'Altın renginde ince bir halka; ne taşı ne deseni vardır. Küçük boyu kulağa yakın durur. Altın rengi kaplama pirinçtir.')
assert.equal(ilgiliSiz('<p>Tek paragraf.</p>'), '<p>Tek paragraf.</p>')
assert.equal(ilgiliSiz(null), '')

const kupe = { trendyol_title: 'Gold Renk İnce Halka Kadın Küpe Küçük Boy', trendyol_description: '', display_title: 'İnce Halka Küpe, Küçük Boy' }
assert.equal(urunOlcusu({ ...kupe, override_description: ANLATIM }), null)
assert.equal(urunOlcusu({ ...kupe, override_description: ANLATIM.replace('Küçük boyu', '2,5 cm çapındaki boyu') }), '2,5 cm')

const besleme = beslemeAciklamasi({
  govde: 'İnce Halka Kadın Küpe',
  renk: 'Altın rengi',
  malzeme: 'plated_brass',
  aciklama: '',
  panelAciklamasi: ANLATIM,
})
assert.ok(!/büyük boy|6 cm|sayfaya bakın/.test(besleme), besleme)
assert.ok(besleme.includes('Küçük boyu kulağa yakın durur.'), besleme)

// 2) renk sırası
const NBKP088 = { gorunenAd: 'Bordo Mineli Vintage Küpe — Altın Rengi', trendyolAdi: 'Bordo Mineli Vintage Model Kadın Küpe', renk: 'Gümüş' }
assert.equal(urunMetalRengi(NBKP088), 'Gold Renk')
assert.equal(aramaBasligi({ ...NBKP088, malzeme: 'plated_brass', cinsiyet: 'women' }).parcalar.renk, 'Gold Renk')
assert.ok(sayfaBasligi({ ...NBKP088, malzeme: 'plated_brass', cinsiyet: 'women' }).includes('Gold Renk'))
const satir = { display_title: NBKP088.gorunenAd, trendyol_title: NBKP088.trendyolAdi, trendyol_color: NBKP088.renk }
assert.equal(renkDegeri(satir), 'Altın rengi/Bordo')
assert.equal(renkDegeri({ override_title: NBKP088.gorunenAd, trendyol_title: NBKP088.trendyolAdi, trendyol_color: 'Gümüş' }), 'Altın rengi/Bordo')
assert.equal(ayiranRenk(satir as never), 'Gold Renk')
assert.equal(renkGrubu('Gümüş', NBKP088.trendyolAdi, NBKP088.gorunenAd), 'altin')

// Mağaza adı renk söylemiyorsa eski sıra: Trendyol adı → alan.
assert.equal(urunMetalRengi({ gorunenAd: 'Kedi Kolye', trendyolAdi: 'Gümüş Renk Kedi Kolye', renk: 'Altın' }), 'Gümüş Renk')
assert.equal(urunMetalRengi({ gorunenAd: 'Kedi Kolye', trendyolAdi: 'Kedi Kolye', renk: 'Altın' }), 'Gold Renk')
assert.equal(renkGrubu('Bordo', 'Vintage Küpe', 'Vintage Küpe — Altın Rengi'), 'diger')
assert.equal(renkGrubu('A', 'Gold Renk Harf Kolye', 'Balon Harf Kolye — Altın Rengi · A'), 'altin')

console.log('ilgiliVeRenk: tamam')
