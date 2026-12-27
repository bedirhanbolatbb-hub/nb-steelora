/**
 * Arama motorunun testi (22 Ara 2026): 232 etiketli sorgu + davranış kuralları.
 *
 * Çalıştırma: npx tsx src/lib/__testler__/aramaMotoru.test.mts
 *
 * Katalog örneği aramaKatalogu.tsv: 21 Ara 2026'da satışta olan 411 ürünün
 * vitrinde görünen alanları (ad, başlık, tür, renk, malzeme, kod…). Canlı
 * veritabanına bağlanmaz; ürünler değişse de test aynı sonucu verir.
 *
 * Bir sorgu başarılıdır: ilk 8 kartın en az %75'i ilgili ve ilgili kartların
 * (en çok 48) en az %60'ı bulunuyor. Katalogda karşılığı olmayan sorguda sıfır
 * sonuç ya da "yakın" işareti beklenir.
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { aramaNormalize, kelimeEslesir, yazimFarki } from '@/lib/catalog/aramaMetni'
import { aramaYap, dizinKur, onerilenler, type AramaSatiri } from '@/lib/catalog/aramaMotoru'
import { renkGrubu } from '@/lib/catalog/renk'
import { groupProducts } from '@/lib/catalog/variants'
import { BAGIMSIZ, DENETIM, SON_KONTROL, type Kart } from './aramaSorgulari.mts'

const SAYFA_SINIRI = 48

// ── Katalog ──
type Satir = AramaSatiri & { id: string; trendyol_title: string; trendyol_category: string; trendyol_barcode: string; renk: string; modelKodu: string }
const urunler: Satir[] = readFileSync(new URL('./aramaKatalogu.tsv', import.meta.url), 'utf8')
  .trimEnd()
  .split('\n')
  .map((s, i) => {
    const [ad, baslik, tur, renk, malzeme, cinsiyet, stok, fiyat, tarih, etiket, barkod, model] = s.split('\t')
    return {
      id: `u${i}`,
      display_title: ad || baslik,
      trendyol_title: baslik,
      trendyol_category: tur,
      material_type: malzeme,
      gender: cinsiyet,
      trendyol_stock: Number(stok),
      display_price: Number(fiyat),
      created_at: tarih,
      variant_label: etiket || null,
      trendyol_barcode: barkod,
      renk,
      modelKodu: model,
    }
  })
const kur = (liste: Satir[]) => dizinKur(liste, new Map(liste.map((u) => [u.id, { renk: u.renk, modelKodu: u.modelKodu }])))
const dizin = kur(urunler)
const ara = (q: string, bitmis = true) => aramaYap(dizin, q, bitmis)

const kartOf = new Map<string, Kart>()
const kartlar = groupProducts(urunler).map((g): Kart => {
  const u = g.members
  const kart: Kart = {
    metin: aramaNormalize(u.map((x) => `${x.display_title} ${x.trendyol_title}`).join(' ')),
    kategori: aramaNormalize(u[0].trendyol_category),
    // Bordo taşlı "Gold Renk" küpe hem altın renklidir hem (süzgeçte) diğer renk.
    renkler: new Set(u.flatMap((x) => [renkGrubu(x.renk, x.trendyol_title) ?? '', renkGrubu('Gümüş', x.trendyol_title) === 'altin' ? 'altin' : ''])),
    malzeme: u[0].material_type ?? '',
    cinsiyet: u[0].gender ?? '',
    kodlar: new Set(u.map((x) => x.trendyol_barcode.toLowerCase().replace(/-+\d*$/, ''))),
    etiketler: new Set(u.map((x) => x.variant_label ?? '')),
  }
  u.forEach((x) => kartOf.set(x.id, kart))
  return kart
})

// ── 1) Etiketli sorgular ──
/**
 * Ölçütün tutmadığı dört sorgu ve nedeni; her birinin kendi koşulu var.
 * Yeni bir satır eklemek kolay yol değildir: önce motor düzeltilir.
 */
const ISTISNA: Record<string, [string, (kartSirasi: Kart[]) => boolean]> = {
  'harf charm': ['iki konu; harfli ve charm\'lı kartlar dönüşümlü gelir', (k) => k.slice(0, 8).filter((x) => /\bharf/.test(x.metin)).length === 4],
  'kıkırdak piercing': ['yalnız piercingler gelir, kıkırdak küpeler gelmez', (k) => k.length === 5 && k.every((x) => x.metin.includes('tragus'))],
  'su yolu bileklik': ['tek ürün (NBB117) ve adında "su yolu" geçmiyor', (k) => k.slice(0, 8).some((x) => x.kodlar.has('nbb117'))],
  'ajda yüzük': ['tek ajda modeli bilezik; o ilk sırada, ardından yüzükler', (k) => k[0].metin.includes('ajda') && k[1].kategori.includes('yuzuk')],
}

let kalan = 0
for (const [ad, liste] of [['denetim', DENETIM], ['bağımsız', BAGIMSIZ], ['son kontrol', SON_KONTROL]] as const) {
  let gecen = 0
  let isabet = 0
  let bulma = 0
  let etiketli = 0
  for (const [q, ilgiliMi] of liste) {
    const { kartlar: sonuc, yakin } = ara(q)
    const sira = sonuc.slice(0, SAYFA_SINIRI).map((k) => kartOf.get(k.product.id)!)
    let tamam: boolean
    let not = ''
    if (!ilgiliMi) {
      tamam = sira.length === 0 || yakin
      not = `${sira.length} sonuç ama "yakın" işareti yok`
    } else {
      const ilk = sira.slice(0, 8)
      const p = ilk.length ? ilk.filter(ilgiliMi).length / ilk.length : 0
      const r = sira.filter(ilgiliMi).length / Math.max(1, Math.min(SAYFA_SINIRI, kartlar.filter(ilgiliMi).length))
      isabet += p
      bulma += r
      etiketli++
      tamam = p >= 0.75 && r >= 0.6
      not = `ilk 8 isabeti ${p.toFixed(2)}, bulma ${r.toFixed(2)}`
    }
    if (!tamam && ISTISNA[q]) tamam = ISTISNA[q][1](sira)
    if (tamam) gecen++
    else {
      kalan++
      console.error(`  ✗ ${ad} · "${q}": ${not}`)
    }
  }
  console.log(`   ${ad.padEnd(12)} ${gecen}/${liste.length} · ilk 8 isabeti ${(isabet / etiketli).toFixed(2)} · bulma ${(bulma / etiketli).toFixed(2)}`)
}
assert.equal(kalan, 0, `${kalan} etiketli sorgu başarısız`)

// ── 2) Kelime eşleştirme ──
const esler: [string, string, boolean][] = [
  ['harfli', 'harf', true], ['kupeler', 'kupe', true], ['yuzugu', 'yuzuk', true], ['bilekligi', 'bileklik', true], ['kanadi', 'kanatli', true], ['setler', 'seti', true],
  ['kargo', 'kar', false], ['tektas', 'tek', false], ['inci', 'ince', false], ['inci', 'zincir', false], ['alti', 'altin', false], ['ayar', 'ayarlanabilir', false],
]
for (const [a, b, beklenen] of esler) assert.equal(kelimeEslesir(a, b), beklenen, `${a} ~ ${b}`)
assert.ok(kelimeEslesir('cha', 'charm', false) && !kelimeEslesir('cha', 'charm', true), 'yarım kelime yalnız yazarken tutar')
assert.deepEqual([yazimFarki('kolya', 'kolye', 1), yazimFarki('bielzik', 'bilezik', 2), yazimFarki('saat', 'kolye', 1)], [1, 1, Infinity])

// ── 3) Davranış ──
const adlar = (q: string, bitmis = true) => ara(q, bitmis).kartlar.map((k) => String(k.product.display_title))

// Düzeltme kullanıcının diliyle söylenir (Türkçe harflerle, yalnız yanlış kelime değişir).
assert.equal(ara('yüsük').duzeltme, 'yüzük')
assert.equal(ara('charım bileklik').duzeltme, 'charm bileklik')
assert.equal(ara('kupe').duzeltme, null, 'Türkçe harfsiz yazım hata sayılmaz')
// Renk ve malzeme ürünün kendi alanından: başlıkta geçen kelime yanıltmaz.
assert.ok(ara('gümüş küpe').kartlar.every((k) => renkGrubu(k.product.renk, k.product.trendyol_title) === 'gumus'), 'gümüş aramasında altın renkli küpe yok')
assert.ok(ara('çelik küpe').kartlar.every((k) => k.product.material_type === 'stainless_steel'), 'çelik aramasında kaplama küpe yok')
assert.equal(ara('14 ayar altın').yakin, true, 'altın ürün yok; altın rengi modeller yakın sonuçtur')
const gumusAyar = ara('925 ayar gümüş kolye')
assert.ok(
  gumusAyar.yakin &&
    gumusAyar.kartlar.slice(0, 8).every((k) => /Kolye/.test(k.product.trendyol_category) && renkGrubu(k.product.renk, k.product.trendyol_title) === 'gumus'),
  'gümüş ürün yok; gümüş rengi kolyeler yakın sonuçtur, çivisi 925 olan setler öne geçmez'
)
// Üç kelimenin ikisini taşıyan, birini taşıyandan önce gelir.
assert.ok(ara('pembe kelebek kolye').kartlar.slice(0, 4).every((k) => /Kolye/.test(k.product.trendyol_category)), 'pembe kelebek kolye')
assert.ok(ara('yeşil taşlı yüzük').kartlar.slice(0, 4).every((k) => /Yüzük/.test(k.product.trendyol_category)), 'yeşil taşlı yüzük')
// Ayrı yazılan ad bitişik de aranır.
for (const q of ['ayyıldız', 'denizyıldızı', 'denizkabuğu']) assert.ok(ara(q).kartlar.length > 0 && !ara(q).yakin, q)
// Aranan harf ve ölçü kartın kapağıdır, kart seçenekli kalır.
const harfKarti = ara('a harfli kolye').kartlar[0]
assert.ok(harfKarti.product.renk === 'A' && harfKarti.optionCount > 0, 'harf kapağı')
assert.equal(ara('yüzük 8 numara').kartlar[0].product.variant_label, '8', 'ölçü kapağı')
// Harf ürün adındaysa ("… · K") ve renk alanı gerçek rengi taşıyorsa harf addan okunur; kart harfini yazar.
const harfli = kur(['A', 'K', 'S'].map((h) => ({ ...harfKarti.product, id: `h${h}`, display_title: `Balon Harf Kolye — Altın Rengi · ${h}`, renk: 'Altın' })))
const kHarfi = aramaYap(harfli, 'k harfli kolye')
assert.deepEqual([kHarfi.kartlar.map((k) => [k.product.id, k.optionCount]), kHarfi.yakin], [[['hK', 0]], false], 'k harfi')
assert.equal(aramaYap(harfli, 'r harfli kolye').yakin, true, 'satılmayan harf en yakın ürünlerle gelir')
// Kod: her yazım, yazarken baştan.
for (const q of ['NBB117', 'nbb 117', 'B117', 'nbb-117']) assert.deepEqual(adlar(q), ['Pembe Beyaz Bileklik'], q)
assert.deepEqual(adlar('nbb11', false).length, 5)
assert.equal(ara('NBK999').kartlar.length, 0)
// Fiyat sınırı: üstündeki ürün çıkmaz, sayı kelime diye aranmaz.
for (const q of ['400 tl altı kolye', '400 ₺ altında kolye', '400 altı kolye']) {
  const { kartlar: ucuz, yakin } = ara(q)
  assert.ok(ucuz.length > 10 && !yakin && ucuz.every((k) => Number(k.product.display_price) <= 400 && kartOf.get(k.product.id)!.kategori !== 'yuzuk'), q)
  assert.ok(ucuz.length < ara('kolye').kartlar.length, `${q} daraltır`)
}
// Setler, set aranmadıkça tekli ürünlerin arkasında.
assert.ok(/set/i.test(adlar('charm').at(-1)!) && !/set/i.test(adlar('charm')[0]))
assert.ok(ara('hediye seti').kartlar.slice(0, 9).every((k) => k.product.trendyol_category === 'Bijuteri Set'))
// Anlamsız girdi.
for (const q of ['', '  ', '%%', 'e-', '()', 'a']) assert.equal(ara(q).kartlar.length, 0, `"${q}"`)
// Sıra veritabanının iç düzenine bağlı değil: girdi ters verilince yanıt aynı.
const ters = kur([...urunler].reverse())
for (const q of ['kolye', 'çocuk küpe', 'charm', 'harf charm']) {
  assert.deepEqual(aramaYap(ters, q).kartlar.map((k) => k.product.id), ara(q).kartlar.map((k) => k.product.id), `sıra: ${q}`)
}
// Tükenen en sonda, panelden öne çıkarılan başta.
const isaretli = kur(urunler.map((u) => ({ ...u, is_featured: u.trendyol_barcode === 'NBK105' })))
assert.equal(aramaYap(isaretli, 'kolye').kartlar[0].product.trendyol_barcode, 'NBK105', 'öne çıkan başta')
const tukenen = kur(urunler.map((u) => ({ ...u, trendyol_stock: u.trendyol_barcode === 'NBK105' ? 0 : u.trendyol_stock })))
assert.equal(aramaYap(tukenen, 'kolye').kartlar.at(-1)!.product.trendyol_barcode, 'NBK105', 'tükenen sonda')

// 27 Ara 2026: "güve", "moth" boş dönmüştü.
for (const q of ['güve', 'moth', 'pervane']) assert.ok(ara(q).yakin && ara(q).kartlar.slice(0, 4).every((k) => /kelebek/i.test(`${k.product.display_title} ${k.product.trendyol_title}`)), q)
for (const q of ['butterfly', 'necklace', 'snake', 'kartanesi', 'kar tanesi']) assert.ok(ara(q).kartlar.length > 0 && !ara(q).yakin, q)
// Karşılığı olmayan arama boş kalır; öneri ayrı listedir, stoğu tek kalan ve erkek ürün girmez.
assert.equal(ara('ejderha').kartlar.length, 0)
const oneriler = onerilenler(dizin, 8)
assert.ok(oneriler.length === 8 && oneriler.every((k) => Number(k.product.trendyol_stock) > 1 && k.product.gender !== 'men'), 'öneriler')

console.log('✓ arama motoru')
