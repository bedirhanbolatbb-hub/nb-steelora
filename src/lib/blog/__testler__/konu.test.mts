/**
 * Rehber yazısı → konu, ürünler ve gidilecek liste (22 Ara 2026).
 * Çalıştırma: npx tsx src/lib/blog/__testler__/konu.test.mts
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { digerYazilar, elleSecilenler, icerigiBol, konudakiYeri, konununUrunleri, okumaSuresi, yaziKonusu, type RehberUrunu } from '@/lib/blog/kategori'

// 22 Ara 2026'da yayında olan 17 rehber: başlık → liste, düğme.
const REHBERLER: [string, string, string][] = [
  ['İtalyan Bileklik Anlamı: Ne Demek, Neyi Simgeler?', '/kategori/bileklik?tip=italyan', 'İtalyan bileklik modellerini görün'],
  ['Charm Bileklik Nedir? Türleri ve Nasıl Seçilir', '/koleksiyon/charm-bileklikler', 'Charm bileklik modellerini görün'],
  ['Yüzük Ölçüsü Nasıl Belirlenir? Evde İp ve Cetvelle', '/kategori/yuzuk', 'Yüzük modellerini görün'],
  ['Kolye Zinciri Kaç cm Olmalı? 40, 45, 50 ve 60 cm Nerede Durur?', '/kategori/kolye', 'Kolye modellerini görün'],
  ['Bileklik Ölçüsü Nasıl Alınır? Ölçü Tablosu ve Modele Göre Pay', '/kategori/bileklik', 'Bileklik modellerini görün'],
  ['Çelik Küpe Nasıl Seçilir? Halka, Çivi ve Sallantı', '/kategori/celik-kupe', 'Çelik küpe modellerini görün'],
  ['En İyi Günlük Takılar — Sabahtan Geceye', '/urunler', 'Tüm ürünleri görün'],
  ['Terletmeyen Takı Nasıl Seçilir?', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
  ['Kararmayan Takı Nasıl Anlaşılır? Malzeme ve 5 Kontrol', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
  ['Çelik Takı Zararlı mı? Sağlık, Nikel ve Alerji Rehberi', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
  ['Bijuteri Nedir, Ne Demek? Malzemesi ve Çelik Takıdan Farkı', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
  ['En İyi Suya Dayanıklı Takılar — Havuz, Deniz, Duş', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
  ['Uzun Ömürlü Kolye Nasıl Seçilir?', '/kategori/celik-kolye', 'Çelik kolye modellerini görün'],
  ['Çelik Bileklik Nasıl Seçilir? Eksiksiz Rehber', '/kategori/celik-bileklik', 'Çelik bileklik modellerini görün'],
  ['Paslanmaz Çelik Takı Nedir? 316L Çelik Rehberi', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
  ['Çelik Takı Kararır mı? 316L, Kaplama ve Bakım Rehberi', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
  ['Altın Kaplama Takı Kararır mı? PVD ve Elektroliz Farkı', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
  ['En İyi Çelik Takı Markaları — Nasıl Seçilir?', '/koleksiyon/316l-celik-takilar', '316L çelik takıları görün'],
]
for (const [baslik, adres, dugme] of REHBERLER) {
  const k = yaziKonusu(baslik)
  assert.deepEqual([k.adres, k.dugme], [adres, dugme], baslik)
}
assert.equal(yaziKonusu('Halhal Nasıl Takılır?').adres, '/kategori/halhal')
// Modelin kendi sayfası varsa süzgeçli adres yerine oraya (22 Ara 2026).
const sahmeran = yaziKonusu('Şahmeran Bileklik Nedir? Nasıl Takılır?')
assert.deepEqual([sahmeran.adres, sahmeran.dugme], ['/kategori/sahmeran-bileklik', 'Şahmeran bileklik modellerini görün'])
assert.deepEqual(
  ['Erkek Kolye ve Zincir Rehberi', 'Erkek Bileklik Kaç Santim Olmalı?', 'Erkek Küpe Nasıl Takılır?'].map((b) => yaziKonusu(b).adres),
  ['/kategori/erkek-kolye', '/kategori/erkek-bileklik', '/kategori/erkek'],
  'erkek yazısı erkek listesine gider; sayfası olmayan tür erkek takılarına'
)

// 23 Ara 2026 rehberleri: seçkisi olan konu seçkiye, zincir yazısı zincir sayfasına.
for (const [b, adres] of [
  ['Kulak Piercing Çeşitleri ve İsimleri: Hangisi Nereye Takılır?', '/koleksiyon/kulak-piercing'],
  ['Helix Piercing: Kaç mm Olmalı, Ne Zaman İyileşir, Hangi Kulağa?', '/koleksiyon/kulak-piercing'],
  ['Tragus Piercing: Acır mı, Kaç Ayda İyileşir, Kaç mm Olur?', '/kategori/tragus-piercing'],
  ['Göbek Piercing: Kaç mm Olmalı, Ne Zaman İyileşir, Ne Zaman Denize Girilir?', '/kategori/gobek-piercing'],
  ['Piercing Bakımı: İltihap, Şişme, Kabarcık, Krem ve Su Soruları', '/kategori/piercing'],
  ['Zincir Modelleri ve İsimleri: 12 Kolye Zinciri, Çizimleriyle', '/kategori/zincir-kolye'],
  ['Hangi Parmağa Yüzük Takılır, Ne Anlama Gelir? Söz, Nişan, Alyans', '/kategori/yuzuk'],
  ['Halhal Hangi Ayağa Takılır, Ne Anlama Gelir? Ölçüsü ve Takılışı', '/kategori/halhal'],
  ['Küpe Çeşitleri ve İsimleri: Küpe Arkası, Klipsli, Ear Cuff ve Diğerleri', '/kategori/kupe'],
  ['Conch, Daith ve Rook Piercing: Yerleri, Acısı, İyileşmesi ve Takısı', '/koleksiyon/kulak-piercing'],
  ['Burun Piercing ve Hızma: Acır mı, Kaç Ayda İyileşir, Nasıl Takılır?', '/kategori/piercing'],
  ['Doğum Taşları: Aylara Göre Doğum Taşınız ve Anlamı', '/kategori/tasli-kolye'],
  ['Zirkon Taş Nedir? Gerçek mi, Değerli mi, Elmastan Farkı Ne?', '/kategori/tasli-kolye'],
  ['Gerçek İnci Nasıl Anlaşılır? Evde 5 Test ve İnci Takı Bakımı', '/kategori/inci-kolye'],
  ['Su Yolu Bileklik Nedir? Samanyolu, Uzay Yolu ve Akıtma Farkı', '/kategori/bileklik'],
  ['Erkek Kolye ve Bileklik Kaç cm Olmalı? Boy, Kalınlık ve Ölçü', '/kategori/erkek-kolye'],
  ['Takıda Çiçek, Hayvan ve Deniz Sembolleri: 16 Figürün Anlamı', '/koleksiyon/charm-bileklikler'],
  ['Takı Alerjisi: Belirtileri, Hangi Metal Yapar, Nasıl Geçer?', '/koleksiyon/316l-celik-takilar'],
  ['Kaş, Dudak ve Dil Piercing: Acısı, İyileşmesi, Dişe Zararı', '/kategori/piercing'],
  ['Piercing Yaptırmadan Önce: Yaş, Yer, Fiyat, Sınav ve Kan Bağışı', '/kategori/piercing'],
  ['Yüz Şekline Göre Küpe Seçimi: Yuvarlak, Kare, Uzun, Kalp Yüz', '/kategori/kupe'],
  ['Altın Rengi mi, Gümüş Rengi mi Yakışır? Cilt Alt Tonu Testi', '/kategori/kolye'],
  ['Erkek Küpe Hangi Kulağa Takılır? Sağ, Sol ve Anlamı', '/kategori/erkek'],
  ['Bileklik Tek Elle Nasıl Takılır? 5 Yol ve Kilit Çeşitleri', '/kategori/bileklik'],
  ['Takılar Nasıl Saklanır? Kararmayı ve Dolaşmayı Azaltan Yollar', '/koleksiyon/316l-celik-takilar'],
  ['Takı Seti Nasıl Seçilir? Kolye, Küpe ve Bileklik Uyumu', '/kategori/setler'],
  ['Kulak Deldirme: Kaç Yaşında, Nerede, Acır mı, İlk Küpe?', '/kategori/kupe'],
  // 24 Ara 2026, dördüncü grup
  ['Deliksiz Küpe Nasıl Takılır? Ear Cuff, Klipsli, Mıknatıslı', '/kategori/kupe'],
  ['Titanyum mu Çelik mi? Piercing ve Kolyede Farkları', '/koleksiyon/316l-celik-takilar'],
  ['Piercing Ölçüleri: 14G, 16G, 18G Kaç mm? Takı Çeşitleri', '/kategori/piercing'],
  ['Çelik mi Gümüş mü? Farkları ve Gerçek Gümüş Testi', '/koleksiyon/gumus-renkli-celik-takilar'],
  ['Elbise Rengine Göre Takı: Siyah, Kırmızı, Bordo, Yeşil', '/kategori/setler'],
  ['Takı Hediyesi Nasıl Seçilir? Ölçü Bilmeden, Not Örnekleri', '/koleksiyon/hediye-favorileri'],
  ['Erkek Bileklik ve Kolye Nasıl Takılır, Neyle Kombinlenir?', '/kategori/erkek-kolye'],
  ['Nazar Boncuğu Nereye Takılır, Kırılırsa Ne Olur?', '/koleksiyon/charm-bileklikler'],
  ['Choker Kolye Nedir, Kaç cm Olur, Kime Yakışır?', '/kategori/kolye'],
  ['Künye Bileklik Nedir, Hangi Kola Takılır, Ne Yazılır?', '/kategori/bileklik'],
  ['Taş Kesimleri ve İsimleri: Baget, Markiz, Damla, Oval', '/kategori/tasli-kolye'],
  ['Broş Nasıl Takılır, Hangi Tarafa ve Nereye?', '/kategori/kolye'],
  ['Mors Alfabesi Bileklik: Harfler, Anlamı, Nasıl Yazılır?', '/kategori/bileklik'],
]) assert.equal(yaziKonusu(b).adres, adres, b)

// ── Ürünler: konuya uyan malzeme ve model; erkek ve tek harfli ürün yok ──
const urunler: RehberUrunu[] = readFileSync(new URL('../../__testler__/aramaKatalogu.tsv', import.meta.url), 'utf8')
  .trimEnd()
  .split('\n')
  .map((s, i) => {
    const [ad, baslik, tur, , malzeme, cinsiyet, stok, fiyat, tarih, etiket, barkod] = s.split('\t')
    return {
      id: `u${i}`, slug: `u${i}`, display_title: ad || baslik, trendyol_title: baslik, trendyol_category: tur, material_type: malzeme, gender: cinsiyet,
      trendyol_stock: Number(stok), display_price: Number(fiyat), created_at: tarih, variant_label: etiket || null, is_featured: false, trendyol_barcode: barkod,
    }
  })
for (const [baslik] of REHBERLER) {
  const konu = yaziKonusu(baslik)
  const secilen = konununUrunleri(urunler, konu, 6)
  assert.ok(secilen.length >= 5, `${baslik}: ${secilen.length} ürün`)
  assert.equal(new Set(secilen.map((u) => u.display_title)).size, secilen.length, `${baslik}: aynı model iki kez`)
  for (const u of secilen) {
    const satir = urunler.find((x) => x.id === u.id)!
    assert.ok(satir.gender !== 'men' && !/harf/i.test(String(u.display_title)), `${baslik}: ${u.display_title}`)
    if (konu.celik) assert.equal(satir.material_type, 'stainless_steel', `${baslik}: ${u.display_title}`)
    if (konu.tur) assert.ok(konu.tur.patterns!.some((d) => String(satir.trendyol_category).includes(d)), `${baslik}: ${u.display_title}`)
    if (konu.cip) assert.ok(new RegExp(konu.cip.label, 'i').test(`${satir.display_title} ${satir.trendyol_title}`), `${baslik}: ${u.display_title}`)
  }
}
const erkek = konununUrunleri(urunler, yaziKonusu('Erkek Kolye Rehberi'), 6)
assert.ok(erkek.length > 0 && erkek.every((u) => urunler.find((x) => x.id === u.id)!.gender === 'men'), 'erkek yazısında erkek ürünü')
const harfli = konununUrunleri(urunler, yaziKonusu('Harf Kolye Nasıl Seçilir?'), 6)
assert.ok(harfli.length > 0 && harfli.every((u) => /harf/i.test(String(u.display_title)) && Number(u.option_count) >= 0), 'harf yazısında harf takısı')

// Aynı listeye giden yazılar aynı altı ürünü göstermez.
const yazilar = REHBERLER.map(([title], i) => ({ slug: `y${i}`, title }))
const dilimler = yazilar
  .filter((y) => yaziKonusu(y.title).adres === '/koleksiyon/316l-celik-takilar')
  .map((y) => konununUrunleri(urunler, yaziKonusu(y.title), 6, { sira: konudakiYeri(yazilar, y.slug) }).map((u) => u.id))
assert.ok(dilimler.length === 9 && dilimler.every((d) => d.length === 6))
assert.equal(new Set(dilimler.slice(0, 4).flat()).size, 24, 'ilk dört çelik rehberinde 24 ayrı ürün')

// ── Elle seçilen ürünler ──
assert.deepEqual(elleSecilenler('<p>a</p>\n<p>[urunler: NBB013, nbk197]</p>\n<p>b</p>'), { icerik: '<p>a</p>\n\n<p>b</p>', kodlar: ['NBB013', 'NBK197'] })
assert.deepEqual(elleSecilenler('<p>a [Ürünler:NBY033-7;NBB013] b</p>'), { icerik: '<p>a  b</p>', kodlar: ['NBY033-7', 'NBB013'] })
assert.deepEqual(elleSecilenler('<p>[ölçü: 12]</p>').kodlar, [], 'başka köşeli parantez işaret değildir')
const kodu = (u: { id: string }) => String(urunler.find((x) => x.id === u.id)!.trendyol_barcode)
const celikYazisi = yaziKonusu('Çelik Takı Kararır mı?')
const elle = konununUrunleri(urunler, celikYazisi, 6, { kodlar: ['NBKP055', 'YOK999', 'NBY033', 'NBK197'] })
assert.deepEqual([kodu(elle[0]), kodu(elle[1]).slice(0, 7), kodu(elle[2])], ['NBKP055', 'NBY033-', 'NBK197'], 'yazılan sıra; bilinmeyen kod atlanır')
assert.equal(elle[1].option_count, 3, 'ölçülü üründe seçenek sayısı listedekiyle aynı')
assert.ok(elle.length === 6 && elle.slice(3).every((u) => urunler.find((x) => x.id === u.id)!.material_type === 'stainless_steel'), 'boşluğu konu doldurur')
assert.equal(new Set(elle.map((u) => u.display_title)).size, 6, 'elle seçilen model bir kez daha çıkmaz')
const tukenmis = urunler.map((u) => (u.trendyol_barcode === 'NBKP055' ? { ...u, trendyol_stock: 0 } : u))
assert.ok(!konununUrunleri(tukenmis, celikYazisi, 6, { kodlar: ['NBKP055'] }).some((u) => kodu(u) === 'NBKP055'), 'tükenen ürün atlanır')

// ── İçeriğin bölünmesi ──
assert.deepEqual(icerigiBol('<p>a</p><h2>1</h2><p>b</p><h2 id="x">2</h2><p>c</p>'), ['<p>a</p><h2>1</h2><p>b</p>', '<h2 id="x">2</h2><p>c</p>'])
assert.deepEqual(icerigiBol('<h2>1</h2><p>b</p>'), ['<h2>1</h2><p>b</p>', ''], 'tek bölümlü yazı bölünmez')
const kutulu = '<section><h2>1</h2><h2>2</h2></section>'
assert.deepEqual(icerigiBol(kutulu), [kutulu, ''], 'açık kutunun ortasından bölünmez')

// ── Okuma süresi ──
assert.equal(okumaSuresi(`<p>${'kelime '.repeat(121)}</p>`), 1)
assert.equal(okumaSuresi(`<p>${'kelime '.repeat(993)}</p>`), 5)
assert.equal(okumaSuresi(null), 1)

// ── Diğer yazılar: her yazı en az bir kez gösterilir ──
const sayac = new Map<string, number>()
for (const y of yazilar) {
  const diger = digerYazilar(yazilar, y.slug, 3)
  assert.ok(diger.length === 3 && !diger.some((d) => d.slug === y.slug), y.title)
  for (const d of diger) sayac.set(d.slug, (sayac.get(d.slug) ?? 0) + 1)
}
assert.equal(yazilar.filter((y) => !sayac.has(y.slug)).length, 0, 'bağlantı almayan yazı kalmaz')
assert.equal(digerYazilar(yazilar, 'y0', 3)[0].title, REHBERLER[1][0], 'İtalyan bileklik → önce öteki bileklik yazıları')

console.log(`✓ rehber konuları (${REHBERLER.length} yazı)`)
