import { strict as assert } from 'node:assert'
import { beslemeAciklamasi } from '@/lib/besleme/aciklama'
import { kanalKareleri } from '@/lib/besleme/gorselListeleri'
import { aciklamaBloklari } from '@/lib/catalog/description'
import { aileKimligi, aileler, aileUyeleri, beslemeKalemleri, beslemeXml, renkDegeri, urunAilesi, URUN_KODU_GONDERILSIN, type Alan, type BeslemeUrunu } from '@/lib/besleme/kalemler'
import type { OneriUrunu } from '@/lib/catalog/oneri'

/** Ürün beslemesi — çalıştır: npx tsx src/lib/__testler__/besleme.test.mts */

let gecen = 0
const e = (ne: string, a: unknown, b: unknown) => {
  assert.deepEqual(a, b, ne)
  gecen++
}
const urun = (kod: string, ek: Partial<BeslemeUrunu> = {}): BeslemeUrunu => ({
  id: kod, slug: `urun-${kod}`, trendyol_barcode: kod, trendyol_model_code: kod,
  display_title: 'Kelebek Charm Bileklik', trendyol_title: 'Kelebek Figürlü Charm Tasarımlı Gold Renk Kadın Bileklik',
  display_price: '499.90', display_images: ['https://ornek.test/1.jpg', 'https://ornek.test/2.jpg'],
  trendyol_description: null, override_description: null, trendyol_category: 'Bijuteri Bileklik', trendyol_stock: 3,
  trendyol_color: 'Altın', gender: 'women', created_at: '2026-01-01', variant_label: null, material_type: 'plated_brass', ...ek,
})
const al = (k: Alan[], ad: string) => k.filter(([a]) => a === ad).map(([, d]) => d)
const tek = (k: Alan[], ad: string) => al(k, ad)[0]
const kalem = (u: BeslemeUrunu) => beslemeKalemleri([u], null)[0]

// ── Tek ürün
{
  const k = kalem(urun('Nbb1-'))
  e('kimlik barkodun aynısı, değişmez', tek(k, 'g:id'), 'Nbb1-')
  e('fiyat', tek(k, 'g:price'), '499.90 TRY')
  e('stok', tek(k, 'g:availability'), 'in_stock')
  e('tek üründe aile kimliği yok', al(k, 'g:item_group_id'), [])
  e('ürün tipi malzemeden', tek(k, 'g:product_type'), 'Takı > Bileklik > Bijuteri Bileklik > Charm Bileklik')
  e('en az iki öne çıkan', al(k, 'g:product_highlight').length >= 2, true)
  e('ürün kodu adımı kapalı', [URUN_KODU_GONDERILSIN, tek(k, 'g:identifier_exists'), al(k, 'g:mpn')], [false, 'no', []])
  e('stok bitti', tek(kalem(urun('A', { trendyol_stock: 0 })), 'g:availability'), 'out_of_stock')
  e('görselsiz ürün gitmez', beslemeKalemleri([urun('A', { display_images: [] })], null), [])
  e('fiyatsız ürün gitmez', beslemeKalemleri([urun('A', { display_price: 0 })], null), [])
}

// ── Fotoğrafla tutmayan ad, düzelene kadar beslemeye girmez
{
  const baslik = (ad: string) =>
    tek(kalem(urun('NBKP063', { display_title: ad, trendyol_title: '316L Çelik Gold Renk İşlemeli Figürlü Kadın Küpe', trendyol_category: 'Çelik Küpe', material_type: 'stainless_steel' })), 'g:title')
  e('yanlış kelime başlıkta yok', /Kalp/.test(baslik('Kalp Küpe')), false)
  e('ad düzelince kelime gelir', /V Formlu/.test(baslik('V Formlu Dokulu Küpe')), true)
  e('üç renk virgülle', /Renk: altın rengi, beyaz ve pembe\./.test(beslemeAciklamasi({ govde: 'X', renk: 'Altın rengi/Beyaz/Pembe', malzeme: null, aciklama: null })), true)
  e('iki renk "ve" ile', /Renk: bordo ve altın rengi\./.test(beslemeAciklamasi({ govde: 'X', renk: 'Bordo/Altın rengi', malzeme: null, aciklama: null })), true)
}

// ── İndirim yalnız verildiyse
{
  const k = beslemeKalemleri([urun('A')], { oran: 10, aralik: '2026-12-01T00:00:00.000Z/2026-12-31T00:00:00.000Z' })[0]
  e('indirimli fiyat', tek(k, 'g:sale_price'), '449.91 TRY')
  e('liste fiyatı kalır', tek(k, 'g:price'), '499.90 TRY')
  e('indirim yoksa alan yok', al(kalem(urun('A')), 'g:sale_price'), [])
}

// ── Aile: model kodu; ad ya da fiyat değişince kimlik değişmez
{
  const gold = urun('NBB113', { trendyol_model_code: 'NBB113' })
  const gumus = urun('NBB104', {
    trendyol_model_code: 'NBB113', trendyol_color: 'Gümüş', created_at: '2026-01-02',
    trendyol_title: 'Kelebek Figürlü Charm Tasarımlı Gümüş Renk Kadın Bileklik',
  })
  const k = beslemeKalemleri([gold, gumus], null)
  e('iki renk iki kalem', k.map((x) => tek(x, 'g:item_group_id')), ['A-NBB113', 'A-NBB113'])
  e('seçenek adı ve değeri', k.map((x) => tek(x, 'g:variant_option')), [
    [['g:name', 'Renk'], ['g:value', 'Altın rengi']],
    [['g:name', 'Renk'], ['g:value', 'Gümüş rengi']],
  ])
  e('ortak ad renksiz', tek(k[1], 'g:item_group_title'), 'Kelebek Figürlü Kadın Charm Bileklik')

  // Ürün sayfasının yapısal verisi aynı aileyi bildirir.
  const satir = (u: BeslemeUrunu) => ({ ...u, override_title: u.display_title }) as unknown as OneriUrunu
  e('sayfa ile besleme aynı aile', urunAilesi(satir(gold), [gumus, gold].map(satir)), {
    kimlik: 'A-NBB113', ad: 'Kelebek Figürlü Kadın Charm Bileklik', degisen: ['color'],
  })
  e('tek üründe aile yok', urunAilesi(satir(gold), [satir(gold)]), null)
  e('ayrışmayan ailede yok', urunAilesi(satir(gold), [gold, { ...gold, id: 'x', slug: 'x' }].map(satir)), null)
  const y6 = urun('NBY033-6', { trendyol_model_code: 'NBY033', trendyol_category: 'Bijuteri Yüzük', variant_label: '6' })
  const y7 = urun('NBY033-7', { trendyol_model_code: 'NBY033', trendyol_category: 'Bijuteri Yüzük', variant_label: '7' })
  e('yüzükte ölçü', urunAilesi(satir(y7), [y6, y7].map(satir))?.degisen, ['size'])
  const sonra = beslemeKalemleri([{ ...gold, display_price: '399.90', display_title: 'Yeni Ad' }, gumus], null)
  e('fiyat ve ad değişti, kimlik aynı', tek(sonra[0], 'g:item_group_id'), 'A-NBB113')
  e('aile kimliği 50 karakteri aşmaz', aileKimligi('x'.repeat(80)).length, 50)
  e('ayrı model kodu ayrı ürün', aileler([urun('A'), urun('B')]).size, 2)
}

// ── Harf: vitrin adında yazıyorsa kendi kalemi, yazmıyorsa yalnız kartın kapağı
{
  const harf = (kod: string, ad: string, gun: string) =>
    urun(kod, {
      trendyol_model_code: 'NBK060', display_title: ad, trendyol_title: 'Balon Gold Renk Çelik Harf Kolye',
      trendyol_category: 'Çelik Kolye', material_type: 'stainless_steel', trendyol_color: 'S', created_at: gun,
    })
  const adsiz = [harf('K-1', 'Balon Harf Kolye — Gold', '2026-01-01'), harf('K-2', 'Balon Harf Kolye — Gold', '2026-01-02')]
  e('harfi yazmayan ailede tek kapak', aileUyeleri(adsiz).map((a) => [a.u.id, a.secenekler]), [['K-1', []]])
  const adli = beslemeKalemleri([harf('K-1', 'Balon Harf Kolye — Gold · A', '2026-01-01'), harf('K-2', 'Balon Harf Kolye — Gold · S', '2026-01-02')], null)
  e('harfi yazan ailede hepsi', adli.map((k) => tek(k, 'g:title')), [
    'A Harfli Balon Kadın Çelik Harf Kolye, Gold Renk, 316L Paslanmaz Çelik, Hediye Kutulu',
    'S Harfli Balon Kadın Çelik Harf Kolye, Gold Renk, 316L Paslanmaz Çelik, Hediye Kutulu',
  ])
  e('desen alanı', adli.map((k) => tek(k, 'g:pattern')), ['A harfi', 'S harfi'])
  // 23 Ara 2026: Trendyol adı harfle başlıyor; harf iki kez yazılmaz.
  const yeniAdli = beslemeKalemleri(['A', 'S'].map((h, i) => ({ ...harf(`K-${i}`, `Balon Harf Kolye — Gold · ${h}`, `2026-01-0${i + 1}`), trendyol_title: `${h} Harfli Balon Gold Renk 316L Çelik Harf Kolye` })), null)
  e('Trendyol adındaki harf yinelenmez', yeniAdli.map((k) => tek(k, 'g:title')), adli.map((k) => tek(k, 'g:title')))
}

// ── Yüzük ölçüsü
{
  const yuzuk = (no: string) =>
    urun(`NBY033-${no}`, {
      trendyol_model_code: 'NBY033', display_title: 'Düz Bant Yüzük', trendyol_title: 'Düz Bant Model Kadın Gold Renk Paslanmaz Çelik Yüzük',
      trendyol_category: 'Çelik Yüzük', material_type: 'stainless_steel', variant_label: no,
    })
  const k = beslemeKalemleri([yuzuk('6'), yuzuk('7')], null)
  e('ölçü alanı ve adı', k.map((x) => [tek(x, 'g:size'), String(tek(x, 'g:title')).endsWith(`Ölçü ${tek(x, 'g:size')}, Hediye Kutulu`)]), [['6', true], ['7', true]])
}

// ── Adı aynı ayrı ürünler
{
  const k = beslemeKalemleri([urun('NBB1'), urun('nbb2')], null)
  e('model koduyla ayrılır', k.map((x) => String(tek(x, 'g:title')).split(', ').at(-2)), ['Model NBB1', 'Model NBB2'])
}

// ── "Hediye Kutulu" bir kez ve en sonda; Trendyol adında yazması başlığı değiştirmez
{
  const baslik = (u: BeslemeUrunu) => String(tek(kalem(u), 'g:title'))
  const ad = 'Kelebek Figürlü Charm Tasarımlı Gold Renk Kadın Bileklik'
  e('sona eklenir', baslik(urun('A')), 'Kelebek Figürlü Kadın Charm Bileklik, Gold Renk, Kaplama Pirinç, Hediye Kutulu')
  e('Trendyol adındaki söz yinelenmez', baslik(urun('A', { trendyol_title: `${ad} Hediye Kutulu` })), baslik(urun('A')))
  const uzun = `${'Çok Uzun Figürlü '.repeat(7)}Kadın Bileklik`
  e('sığmıyorsa eklenmez, 150 aşılmaz', [baslik(urun('A', { trendyol_title: uzun, display_title: uzun })).length <= 150], [true])
}

// ── Birkaç ayrı ürünün paylaştığı vitrin adı kanıt sayılmaz; ürüne özel ad kelime verir
{
  const zincir = (kod: string, ad: string) =>
    urun(kod, { display_title: ad, trendyol_title: 'Erkek Çelik Zincir Model Kolye Gümüş Renk', trendyol_color: 'Gümüş', gender: 'men', trendyol_category: 'Çelik Kolye', material_type: 'stainless_steel' })
  const ortak = beslemeKalemleri([zincir('K1', 'Erkek Örgü Zincir Kolye'), zincir('K2', 'Erkek Örgü Zincir Kolye')], null)
  e('ortak ad: "örgü" yazılmaz', ortak.map((k) => String(tek(k, 'g:title')).includes('Örgü')), [false, false])
  const ozel = beslemeKalemleri([zincir('K1', 'Erkek Örgü Zincir Kolye'), zincir('K2', 'Erkek Gurmet Zincir Kolye')], null)
  e('özel ad: kelime gelir', ozel.map((k) => String(tek(k, 'g:title')).split(' Erkek')[0]), ['Örgü Zincir', 'Gurmet Zincir'])
}

// ── Panelden gelen görsel listeleri
{
  const u = urun('NBB9', { display_images: ['https://ornek.test/1.jpg', 'https://ornek.test/yz.jpg'] })
  const liste = { haric: new Set(['https://ornek.test/yz.jpg']), kareler: { NBB9: ['https://ornek.test/kirpik.jpg', 'https://ornek.test/kirpik2.jpg'] } }
  const k = beslemeKalemleri([u], null, liste)[0]
  e('ilk yakın çekim ana görsel', tek(k, 'g:image_link'), 'https://ornek.test/kirpik.jpg')
  e('yapay zekâ karesi gitmez; ikinci yakın çekim ve gerçek fotoğraf kalır', al(k, 'g:additional_image_link'), ['https://ornek.test/kirpik2.jpg', 'https://ornek.test/1.jpg'])
  const yalnizYz = beslemeKalemleri([urun('NBB9', { display_images: ['https://ornek.test/yz.jpg'] })], null, { ...liste, kareler: {} })[0]
  e('başka fotoğrafı yoksa ürün düşmez', tek(yalnizYz, 'g:image_link'), 'https://ornek.test/yz.jpg')
  // Pinterest dikey fotoğraf istiyor: kare yakın çekimler yalnız Google'a gider.
  e('Google kareyi alır', kanalKareleri('google', liste.kareler), liste.kareler)
  const pin = beslemeKalemleri([u], null, { ...liste, kareler: kanalKareleri('pinterest', liste.kareler) })[0]
  // Ürün videosu yalnız listede adresi olan ürüne yazılır.
  e('video adresi', al(beslemeKalemleri([u], null, { ...liste, videolar: { NBB9: 'https://www.youtube.com/watch?v=abcdefghijk' } })[0], 'g:video_link'), ['https://www.youtube.com/watch?v=abcdefghijk'])
  e('videosu yoksa alan yok', al(k, 'g:video_link'), [])
  const dort = urun('NBB8', { display_images: ['1', '2', '3', '4'].map((n) => `https://ornek.test/${n}.jpg`) })
  e('ek fotoğraf sınırı', [undefined, 1, 0].map((ekSiniri) => al(beslemeKalemleri([dort], null, { haric: new Set(), kareler: {}, ekSiniri })[0], 'g:additional_image_link').length), [3, 1, 0])
  e("Pinterest'te ana görsel ürünün kendi fotoğrafı", [tek(pin, 'g:image_link'), al(pin, 'g:additional_image_link')], ['https://ornek.test/1.jpg', []])
}

// ── Set: malzeme ancak her parçada yazıyorsa gider
{
  const set = (parca2: string) =>
    kalem(urun('NBSET1', {
      display_title: 'Yıldız Kolye, Charm Bileklik Gold Renk Hediye Seti', trendyol_title: 'Yıldız Kolye, Charm Bileklik Gold Renk Hediye Seti',
      trendyol_category: 'Bijuteri Set',
      trendyol_description: `<p>İki parça bir arada.</p><p>Set içeriği</p><ul><li>1 adet kolye: yıldızlı. Materyal: çelik.</li><li>1 adet bileklik: charm.${parca2}</li></ul>`,
    }))
  e('hepsi yazıyor', tek(set(' Materyal: pirinç.'), 'g:material'), 'Paslanmaz Çelik/Kaplama Pirinç')
  e('biri eksik: alan boş', al(set(''), 'g:material'), [])
  e('sette söz zaten "Hediye Seti"', /Hediye Seti$/.test(String(tek(set(''), 'g:title'))), true)
  e('kategori ve tür', [tek(set(''), 'g:google_product_category'), tek(set(''), 'g:product_type')], ['Apparel & Accessories > Jewelry > Jewelry Sets', 'Takı > Takı Seti'])
}

// ── Renk
e('ters alan: addaki kazanır', renkDegeri({ trendyol_title: 'Gümüş Renk Kedi Kolye', trendyol_color: 'Altın' }), 'Gümüş rengi')
e('taş rengi önde', renkDegeri({ trendyol_title: 'Bordo Taşlı Gold Renk Küpe', trendyol_color: 'Bordo' }), 'Bordo/Altın rengi')
e('"Çok Renkli" gönderilmez', renkDegeri({ trendyol_title: 'Mavi Balık Figürlü Halhal', trendyol_color: 'Çok Renkli' }), 'Mavi')

// ── Açıklama
{
  const sablon =
    '<p>Kelebek figürlü kadın bileklik, gold.</p><p>Tek başına takılabilir.</p><p>Ürün bilgileri</p><ul><li>Malzeme: pirinç</li><li>Renk: gold</li></ul>' +
    '<p>Kullanım ve bakım</p><ul><li>Kuru bir bezle silin</li></ul><p>Ölçü ya da kullanım hakkında sorunuz olursa ürün sayfasından bize yazabilirsiniz.</p>'
  const m = beslemeAciklamasi({ govde: 'Kelebek Kadın Bileklik', renk: 'Altın rengi', malzeme: 'plated_brass', aciklama: sablon })
  e('başlık ve kalıntı yok, malzeme bir kez', m,
    'Kelebek Kadın Bileklik. Renk: altın rengi. Tek başına takılabilir. Malzeme: kaplama pirinç (bijuteri). Altın ya da gümüş değildir. Kuru bir bezle silin.')
  const eski = beslemeAciklamasi({ govde: 'Halka Küpe', renk: null, malzeme: 'stainless_steel', aciklama: 'Göz alıcı, uzun ömürlü, kararmaya karşı dirençli küpe; şık kutusunda.' })
  assert.doesNotMatch(eski, /göz alıcı|uzun ömürlü|kararmaya|şık/i)
  assert.match(eski, /^Halka Küpe\. Malzeme: 316L paslanmaz çelik\./)
  gecen += 2
  const celisen = beslemeAciklamasi({ govde: 'Yüzük', renk: null, malzeme: 'plated_brass', aciklama: `<p>Yüzük.</p><p>Paslanmaz çelik gövdelidir.</p><p>Ürün bilgileri</p>` })
  assert.doesNotMatch(celisen, /çelik/i, 'malzemeyle çelişen cümle atılır')
  gecen++
  e('set içeriği ayrı bölüm', aciklamaBloklari('<p>Üç parça.</p><p>Set içeriği</p><ul><li>1 adet kolye. Materyal: pirinç.</li><li>1 çift küpe. Materyal: pirinç.</li></ul>').icerik.length, 2)
}

// ── XML
{
  const xml = beslemeXml([[['g:title', `A & B <"'>`], ['g:shipping', [['g:country', 'TR']]]]])
  assert.match(xml, /<g:title>A &amp; B &lt;&quot;&apos;&gt;<\/g:title>/)
  assert.match(xml, /<g:shipping>\n\s+<g:country>TR<\/g:country>\n\s+<\/g:shipping>/)
  gecen += 2
}
console.log(`besleme: ${gecen} kontrol geçti`)
