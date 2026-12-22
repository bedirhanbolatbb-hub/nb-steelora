/**
 * Trendyol açıklaması iki biçimde gelebiliyor: HTML ve ";" ile ayrılmış düz
 * metin. Site ikisini de aynı okumalı (22 Ara 2026: ürün sayfasının ilk
 * sekmesinde görünsün diye ilanlar düz metinle güncellendi).
 * Çalıştırma: npx tsx src/lib/catalog/__testler__/duzAciklama.test.mts
 */
import { strict as assert } from 'node:assert'
import { aciklamaBloklari, iddiaTemizle } from '@/lib/catalog/description'
import { urunKunyesi } from '@/lib/catalog/urunBilgisi'
import { setParcaSayisi } from '@/lib/catalog/aramaBasligi'
import { beslemeAciklamasi } from '@/lib/besleme/aciklama'

const HTML = `<div id="rich-content-wrapper">
 <p>Ay yıldız figürlü zirkon taşlı kolye, gold. Tek başına ya da başka kolyelerle katmanlı takılabilir. Kendi kutusunda gönderilir, hediye olarak verilebilir.</p>
 <p><strong>Ürün bilgileri</strong></p>
 <ul>
  <li>Malzeme: pirinç (bijuteri)</li>
  <li>Renk: gold</li>
  <li>Zincir uzunluğu: 45 cm</li>
  <li>Bijuteri üründür, altın ya da gümüş değildir.</li>
 </ul>
 <p><strong>Kullanım ve bakım</strong></p>
 <ul>
  <li>Parfüm ve kremi takmadan önce kullanın, kuruduktan sonra takın.</li>
  <li>Metale karşı hassasiyetiniz varsa kullanmadan önce bunu göz önünde bulundurun.</li>
 </ul>
</div>`
const DUZ =
  'Ay yıldız figürlü zirkon taşlı kolye, gold.; Tek başına ya da başka kolyelerle katmanlı takılabilir.; ' +
  'Kendi kutusunda gönderilir, hediye olarak verilebilir.; Ürün bilgileri; - Malzeme: pirinç (bijuteri); - Renk: gold; ' +
  '- Zincir uzunluğu: 45 cm; - Bijuteri üründür, altın ya da gümüş değildir.; Kullanım ve bakım; ' +
  '- Parfüm ve kremi takmadan önce kullanın, kuruduktan sonra takın.; ' +
  '- Metale karşı hassasiyetiniz varsa kullanmadan önce bunu göz önünde bulundurun.;'

const h = aciklamaBloklari(HTML)
const d = aciklamaBloklari(DUZ)
assert.equal(d.giris.join(' '), h.giris.join(' '))
assert.deepEqual(d.bilgiler, h.bilgiler)
assert.deepEqual(d.bakim, h.bakim)
assert.deepEqual(d.bilgiler, ['Renk: gold', 'Zincir uzunluğu: 45 cm'])

const urun = { trendyol_title: 'Ay Yıldız Figürlü Kolye', trendyol_category: 'Bijuteri Kolye' }
assert.deepEqual(
  urunKunyesi(d, { ...urun, trendyol_description: DUZ }),
  urunKunyesi(h, { ...urun, trendyol_description: HTML })
)

const besleme = (aciklama: string) =>
  beslemeAciklamasi({ govde: 'Ay Yıldız Kolye', renk: 'Altın rengi', malzeme: 'plated_brass', aciklama })
assert.equal(besleme(DUZ), besleme(HTML))
assert.match(besleme(DUZ), /Zincir uzunluğu: 45 cm\./)
// Şablonumuz dışındaki düz metin beslemeye girmez.
assert.doesNotMatch(besleme('- Göz alıcı bir görünüm sunar.; - Uzun ömürlü kullanım sağlar.;'), /göz alıcı|uzun ömürlü/i)

const SET =
  'Ay ve yıldız temalı üç parçalı takı seti, gold.; Her parça kendi kutusunda gönderilir, hediye olarak verilebilir.; Set içeriği; ' +
  '- 1 adet kolye: ay yıldız figürlü, gold renk, 45 cm, pirinç.; - 1 çift küpe: yıldız figürlü, gold, paslanmaz çelik.; ' +
  'Kullanım ve bakım; - Kullandıktan sonra yumuşak, kuru bir bezle silip kutusunda saklayın.;'
const s = aciklamaBloklari(SET)
assert.deepEqual(s.icerik, [
  '1 adet kolye: ay yıldız figürlü, altın rengi, 45 cm, pirinç.',
  '1 çift küpe: yıldız figürlü, altın rengi, paslanmaz çelik.',
])
assert.equal(s.bakim.length, 1)
assert.equal(setParcaSayisi(SET), '3')

assert.equal(iddiaTemizle('Bordo mineli küpe, gold renk.'), 'Bordo mineli küpe, altın rengi.')
assert.equal(iddiaTemizle('Damla kolye, gold.'), 'Damla kolye, altın rengi.')
assert.equal(iddiaTemizle('Damla kolye, gümüş renk.'), 'Damla kolye, gümüş rengi.')

console.log('duzAciklama: tamam')
