/**
 * Rehber başlıkları, soruları ve konu grupları (23 Ara 2026).
 * Çalıştırma: npx tsx src/lib/blog/__testler__/bolumler.test.mts
 */
import { strict as assert } from 'node:assert'
import { basliklariAdresle, ilkParagrafiAyir, rehberleriGrupla, yaziSorulari } from '@/lib/blog/bolumler'
import { icerigiBol } from '@/lib/blog/kategori'

const YAZI = `<p><strong>Kısa cevap:</strong> Bir.</p>
<p><img src="/gorsel/x.jpg" alt="a"></p>
<h2>Tragus ne demek, İĞNE mi?</h2>
<p>İki.</p>
<h2 class="x">Kaç mm &amp; kaç <em>cm</em>?</h2>
<ul><li>Üç</li></ul>
<h2 id="eski-kimlik">Bakım</h2>
<h2>Bakım</h2>
<h2>Bakım</h2>
<h2>Sık sorulan sorular</h2>
<h3>Acır mı?</h3>
<p>Evet &quot;biraz&quot; (kaynak: <a href="https://a.b">X</a>).</p>
<h3>Kapanır mı?</h3>
<p>Kapanır.</p>
<p>Modeller: <a href="/kategori/kupe">küpe</a>.</p>`

const { icerik, basliklar } = basliklariAdresle(YAZI)
assert.deepEqual(basliklar, [
  { kimlik: 'tragus-ne-demek-igne-mi', metin: 'Tragus ne demek, İĞNE mi?' },
  { kimlik: 'kac-mm-kac-cm', metin: 'Kaç mm & kaç cm?' },
  { kimlik: 'eski-kimlik', metin: 'Bakım' },
  { kimlik: 'bakim', metin: 'Bakım' },
  { kimlik: 'bakim-2', metin: 'Bakım' },
  { kimlik: 'sik-sorulan-sorular', metin: 'Sık sorulan sorular' },
])
assert.ok(icerik.includes('<h2 class="x" id="kac-mm-kac-cm">Kaç mm &amp; kaç <em>cm</em>?</h2>'), 'öznitelik ve iç etiket korunur')
assert.equal(icerik.replace(/ id="(?!eski)[^"]*"/g, ''), YAZI, 'kimlikten başka bir şey değişmez')
assert.equal(new Set(basliklar.map((b) => b.kimlik)).size, basliklar.length)

// Sorular: yalnız "Sık sorulan" bölümü, cevap sorunun altındaki paragraf.
assert.deepEqual(yaziSorulari(icerik), [
  { soru: 'Acır mı?', cevap: 'Evet "biraz" (kaynak: X).' },
  { soru: 'Kapanır mı?', cevap: 'Kapanır.' },
])
assert.deepEqual(yaziSorulari('<h2>Başka</h2><h3>S?</h3><p>C</p>'), [])
assert.deepEqual(yaziSorulari('<h2>Sık sorulanlar</h2><h3>S?</h3><ul><li>C</li></ul><h2>Son</h2><h3>T?</h3><p>D</p>'), [], 'paragrafsız cevap ve sonraki bölüm alınmaz')

// Kısa cevap, ürün kartlarının girdiği ilk bölümden ayrılır; parçalar toplanınca yazı aynı kalır.
const [ilk] = icerigiBol(icerik)
const [cevap, kalan] = ilkParagrafiAyir(ilk)
assert.equal(cevap, '<p><strong>Kısa cevap:</strong> Bir.</p>')
assert.equal(cevap + kalan, ilk)
assert.deepEqual(ilkParagrafiAyir('<h2>A</h2><p>b</p>'), ['', '<h2>A</h2><p>b</p>'])

// Yayındaki ve 23 Ara'da eklenen rehberler: her biri tek grupta.
const GRUPLAR: Record<string, string[]> = {
  piercing: ['kulak-piercing-cesitleri', 'tragus-piercing', 'helix-piercing', 'gobek-piercing', 'piercing-bakimi', 'piercing-nasil-cikarilir', 'conch-daith-rook-piercing', 'burun-piercing-hizma', 'kas-dudak-dil-piercing', 'piercing-yaptirmadan-once', 'kulak-deldirme', 'piercing-takilari-ve-olculeri'],
  'temizlik-ve-bakim': [
    'kararan-taki-nasil-temizlenir', 'celik-kolye-nasil-parlatilir', 'kolye-dugumu-nasil-acilir', 'celik-taki-kararir-mi', 'cinko-taki-kararir-mi',
    'kararmayan-taki-nasil-anlasilir', 'en-iyi-suya-dayanikli-takilar', 'kupe-deligi-iltihabi', 'takilar-nasil-saklanir',
  ],
  'olcu-ve-takilis': [
    'hangi-parmaga-yuzuk-takilir', 'italyan-bileklik-nasil-takilir', 'halhal-hangi-ayaga-takilir', 'hangi-yakaya-hangi-kolye', 'yuzuk-olcusu-nasil-belirlenir',
    'kolye-zinciri-kac-santim-olmali', 'celik-kupe-nasil-secilir', 'celik-bileklik-nasil-secilir', 'en-iyi-gunluk-takilar',
    'bileklik-hangi-kola-takilir', 'erkek-kolye-bileklik-olcusu', 'katmanli-kolye-nasil-takilir', 'kolye-nasil-kisaltilir', 'parmaga-sikisan-yuzuk-nasil-cikarilir',
    'yuz-sekline-gore-kupe', 'altin-mi-gumus-mu-yakisir', 'erkek-kupe-hangi-kulaga-takilir', 'bileklik-tek-elle-nasil-takilir', 'taki-seti-nasil-secilir',
    'deliksiz-kupe-ear-cuff', 'elbise-rengine-gore-taki', 'taki-hediyesi-nasil-secilir', 'erkek-taki-nasil-kombinlenir', 'bros-nasil-takilir',
  ],
  'modeller-ve-anlamlar': [
    'zincir-modelleri-ve-isimleri', 'taki-sembolleri-ve-anlamlari', 'kupe-cesitleri-ve-isimleri', 'kugu-kolye-anlami', 'sahmeran-bileklik-nedir',
    'italyan-bileklik-anlami-ne-demek-neyi-simgeler', 'charm-bileklik-nedir', 'kirmizi-ip-bileklik-anlami', 'cicek-ve-hayvan-sembolleri-anlami', 'dogum-taslari',
    'bileklik-cesitleri-ve-isimleri', 'kolye-cesitleri-ve-isimleri', 'yuzuk-cesitleri-ve-isimleri', 'su-yolu-bileklik-nedir', 'vintage-kupe-nedir',
    'choker-kolye-nedir', 'kunye-bileklik-nedir', 'nazar-boncugu-takisi', 'mors-alfabesi-bileklik', 'tas-kesimleri-ve-isimleri',
  ],
  malzeme: [
    'taki-damgalari-18k-gp-925-316l-ve-fashion-jewelry-ne-demek', 'bijuteri-ile-celik-taki-farki', 'celik-taki-saglikli-mi', 'premium-kaplama-taki-nedir',
    'en-iyi-celik-taki-markalari', 'paslanmaz-celik-taki-nedir', 'taki-alerjisi', 'zirkon-tas-nedir', 'pirinc-taki-nedir', 'gercek-inci-nasil-anlasilir',
    'titanyum-mu-celik-mi', 'celik-mi-gumus-mu',
  ],
}
const hepsi = Object.values(GRUPLAR).flat().map((slug) => ({ slug }))
assert.deepEqual(Object.fromEntries(rehberleriGrupla(hepsi).map((g) => [g.kimlik, g.yazilar.map((y) => y.slug)])), GRUPLAR)
assert.deepEqual(rehberleriGrupla([{ slug: 'bijuteri' }]).map((g) => g.kimlik), ['malzeme'], 'boş bölüm basılmaz')

console.log(`✓ rehber bölümleri, ${hepsi.length} yazı ${Object.keys(GRUPLAR).length} grupta`)
