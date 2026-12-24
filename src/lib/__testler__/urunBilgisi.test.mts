import { strict as assert } from 'node:assert'
import { aciklamaBloklari, cleanDescription } from '../catalog/description.ts'
import { CELIK_KAPLAMA_METNI, CELIK_SU_METNI } from '../catalog/material.ts'
import { bakimBolumu, urunKunyesi, urunRengi, yuzukOlcusu } from '../catalog/urunBilgisi.ts'
import { sssUrun } from '../legal/sss.ts'

/**
 * Ürün açıklamasının bölümlere ayrılması ve künye (22 Ara 2026).
 * Girdiler gerçek Trendyol açıklamalarının kısaltılmış hâlidir.
 */
let gecen = 0
function esit(ad: string, gelen: unknown, beklenen: unknown) {
  assert.deepEqual(gelen, beklenen, ad)
  gecen++
}

const celikKolye = `<div><p>Zirkon taşlı kar tanesi figürlü kolye, gold. Kendi kutusunda gönderilir; hediye olarak verilebilir.</p>
<p><strong>Ürün bilgileri</strong></p><ul><li>Malzeme: 316L paslanmaz çelik</li><li>Renk: gold</li><li>Zincir uzunluğu: 45 cm</li>
<li>Çelik takıdır; altın ya da gümüş değildir.</li></ul>
<p><strong>Kullanım ve bakım</strong></p><ul>
<li>Paslanmaz çelik, bijuteriye göre suya ve tere daha dayanıklıdır; rengin uzun süre korunması için parfüm, krem ve temizlik ürünleriyle temas ettirmeyin.</li>
<li>Duş, deniz, havuz ve spor öncesinde çıkarmanızı öneririz.</li><li>Kullandıktan sonra yumuşak, kuru bir bezle silip kutusunda saklayın.</li></ul>
<p>Ölçü ya da kullanım hakkında sorunuz olursa ürün sayfasından bize yazabilirsiniz.</p></div>`

const b1 = aciklamaBloklari(celikKolye)
esit('başlıklar bölüm açar, metne girmez', b1, {
  giris: ['Zirkon taşlı kar tanesi figürlü kolye, altın rengi.'],
  icerik: [],
  bilgiler: ['Renk: gold', 'Zincir uzunluğu: 45 cm'],
  bakim: [
    'Duş, deniz, havuz ve spor öncesinde çıkarmanızı öneririz.',
    'Kullandıktan sonra yumuşak, kuru bir bezle silip kutusunda saklayın.',
  ],
})
esit('besleme aynı metinden, bakım maddesi olmadan', cleanDescription(celikKolye), {
  paragraphs: b1.giris,
  bullets: ['Renk: gold', 'Zincir uzunluğu: 45 cm'],
})

const k1 = urunKunyesi(b1, { trendyol_title: 'Çelik Kolye Gold 45cm', trendyol_category: 'Çelik Kolye', trendyol_color: 'Altın' })
esit('kolye: renk + zincir boyu', k1.satir, 'Altın rengi · zincir 45 cm')
esit('kolye: tablo', k1.tablo, [['Renk', 'Altın rengi'], ['Zincir uzunluğu', '45 cm']])

// ── Çelik ve su: sayfanın her yerinde TEK cevap ──
const celikBakim = bakimBolumu(b1.bakim, 'stainless_steel', 'altin')
esit('çelikte su cevabı tek kaynaktan, altın renginde kaplama notuyla', celikBakim.metin, `${CELIK_SU_METNI} ${CELIK_KAPLAMA_METNI}`)
esit('açıklamanın aynı konudaki maddesi ikinci kez basılmaz', celikBakim.maddeler, [
  'Kullandıktan sonra yumuşak, kuru bir bezle silip kutusunda saklayın.',
])
esit('gümüş renkli çelikte kaplama cümlesi yok', bakimBolumu([], 'stainless_steel', 'gumus').metin, CELIK_SU_METNI)
for (const altinRengi of [true, false]) {
  const cevaplar = sssUrun('stainless_steel', true, { altinRengi }).map((s) => s.cevap).join(' ')
  esit(`soru-cevap aynı su cevabını verir (altın: ${altinRengi})`, cevaplar.includes(CELIK_SU_METNI), true)
  esit('çelikte dayanıklılık vaadi yok', /parfüme dayanıklı|sorun çıkarmaz|kararmaz|nikel içermez|alerji/i.test(cevaplar), false)
}
const pirincBakim = bakimBolumu(
  ['Su, parfüm, krem ve temizlik ürünleriyle temas ettirmeyin; duş, deniz, havuz ve spor öncesinde çıkarın.'],
  'plated_brass',
  'altin'
)
esit('pirinçte açıklamanın kendi maddesi yeter', [pirincBakim.metin, pirincBakim.maddeler.length], [null, 1])

// ── Küpe çivisi, set, düz metin ──
const kupe = aciklamaBloklari(
  '<p>Çiçek küpe.</p><p><strong>Ürün bilgileri</strong></p><ul><li>Malzeme: pirinç (bijuteri); çivisi 925 ayar gümüş</li><li>Renk: gold, zirkon taş detaylı</li><li>Çift olarak gönderilir.</li></ul>'
)
const k2 = urunKunyesi(kupe, { trendyol_title: 'Çiçek Küpe', trendyol_category: 'Bijuteri Küpe' })
esit('küpe çivisi kaybolmaz', [k2.gumusCivi, k2.tablo], [
  true,
  [['Renk', 'Altın rengi, zirkon taş detaylı'], ['Küpe çivisi', '925 ayar gümüş'], ['Paket içeriği', '1 çift küpe']],
])
esit('satır taşacaksa renk ayrıntısı düşer', k2.satir, 'Altın rengi · çivisi 925 ayar gümüş')

const set = aciklamaBloklari(
  '<p>Üç parça bir arada.</p><p><strong>Set içeriği</strong></p><ul><li>1 adet kolye: gold renk, 45 cm. Materyal: pirinç.</li><li>1 adet bileklik: gold renk.</li><li>1 çift küpe: gold renk. Materyal: pirinç.</li></ul><p>Her parça kendi kutusunda gönderilir; hediye olarak vermeye hazırdır.</p>'
)
esit('sette parçalar kendi malzemesiyle kalır', set.icerik.length, 3)
esit('sette künye', urunKunyesi(set, { trendyol_title: 'Gold Renk Set', trendyol_category: 'Takı Seti' }).satir, '3 parça · her biri kendi kutusunda')

esit('düz metinde cümle içindeki ";" bölmez', aciklamaBloklari('Ürün materyali pirinçtir; Bakımı kolaydır; yumuşak bir bezle silin.').giris, [
  'Bakımı kolaydır; yumuşak bir bezle silin.',
])
{
  const k = urunKunyesi(aciklamaBloklari('<p>Bileklik.</p><p>Uzunluk: yaklaşık 16-17 cm, uzatma zinciri ile ayarlanır.</p>'), { trendyol_category: 'Bijuteri Bileklik' })
  esit('cümle gibi yazılmış ölçü: nokta düşer, büyük harfle başlar', k.tablo, [['Uzunluk', 'Yaklaşık 16-17 cm, uzatma zinciri ile ayarlanır']])
  esit('başlığın altındaki satırda nokta yok', k.satir.endsWith('ayarlanır'), true)
}
esit('elle yazılan yeni satır tabloya girer', urunKunyesi(aciklamaBloklari('<p>Bileklik.</p><p>Uzunluk: 18 cm</p><p>Paket içeriği: 2 bileklik</p>'), { trendyol_category: 'Çelik Bileklik' }).tablo, [
  ['Uzunluk', '18 cm'],
  ['Paket içeriği', '2 bileklik'],
])

// ── Renk: yazılan satır → ad → alan ──
esit('ad ile renk alanı çelişirse ad kazanır', urunRengi({ trendyol_title: 'Gümüş Renk Bileklik', trendyol_color: 'Altın' })?.grup, 'gumus')
esit('ad renk söylemiyorsa alan', urunRengi({ trendyol_title: 'Yıldız Bileklik', trendyol_color: 'Altın' })?.metin, 'Altın rengi')
esit('adda iki renk varsa ve alan boşsa renk yok', urunRengi({ trendyol_title: 'Gold ve Gümüş Zincir Bileklik', trendyol_color: null }), null)
esit('"925 ayar gümüş" renk sayılmaz', urunRengi({ trendyol_title: '925 Ayar Gümüş Çivili Gold Renk Küpe' })?.grup, 'altin')
esit('hiç bilgi yoksa satır boş', urunKunyesi(aciklamaBloklari(''), { trendyol_category: 'Çelik Bileklik' }).satir, '')

// ── Yüzük numarası ──
const yuzuk = { trendyol_category: 'Çelik Yüzük' }
esit('etiket önce gelir', yuzukOlcusu({ ...yuzuk, variant_label: '8', override_description: 'Ölçü: 7.' }), '8')
esit('etiketi silinen son ölçü metinden okunur', yuzukOlcusu({ ...yuzuk, variant_label: null, override_description: '<p>Gold renk. Ölçü: 7. Zirkon taşlı.</p>' }), '7')
esit('birimli değer numara değildir', yuzukOlcusu({ ...yuzuk, trendyol_description: 'Ölçü: 6,5 cm' }), null)
esit('yüzük değilse numara yok', yuzukOlcusu({ trendyol_category: 'Çelik Kolye', variant_label: '45 cm' }), null)

console.log(`✓ ${gecen} ürün bilgisi testi geçti`)
