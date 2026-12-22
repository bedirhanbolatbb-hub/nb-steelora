/**
 * Süzgeçli listelerin testi (22 Ara 2026): /urunler ve /kategori sayfaları.
 *
 * Çalıştırma: npx tsx src/lib/__testler__/liste.test.mts
 * Katalog örneği: aramaKatalogu.tsv (bkz. aramaMotoru.test.mts).
 */
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { CATEGORIES, FILTRE_KATEGORILERI, getCategory, kategoriBul, kategoriyeUyuyor, markaKategoriYolu } from '@/lib/catalog/categories'
import { fiyatKovalari } from '@/lib/catalog/fiyatKovalari'
import { listeKur, listeParametreleri, malzemeyeGoreSuz, sayfaNo, sonSayfaAdresi, type ListeParametreleri, type ListeUrunu } from '@/lib/catalog/listing'
import { materialShort } from '@/lib/catalog/material'
import { renkGrubu, type RenkGrubu } from '@/lib/catalog/renk'
import { secenekGerekir } from '@/lib/catalog/secenek'
import { secenekSayisiEkle } from '@/lib/catalog/variants'
import { aciklamaBol, aciklamaGirisi, seckiKisayollari } from '@/lib/collections'

type Satir = ListeUrunu & { id: string; barkod: string; material_type: string }
const renkler = new Map<string, RenkGrubu>()
const urunler: Satir[] = readFileSync(new URL('./aramaKatalogu.tsv', import.meta.url), 'utf8')
  .trimEnd()
  .split('\n')
  .map((s, i) => {
    const [ad, baslik, tur, renk, malzeme, cinsiyet, stok, fiyat, tarih, etiket, barkod] = s.split('\t')
    const id = `u${i}`
    const grup = renkGrubu(renk, baslik)
    if (grup) renkler.set(id, grup)
    return {
      id, slug: id, barkod, display_title: ad || baslik, trendyol_title: baslik, trendyol_category: tur, material_type: malzeme, gender: cinsiyet,
      trendyol_stock: Number(stok), display_price: Number(fiyat), created_at: tarih, variant_label: etiket || null, is_featured: false,
    }
  })

const urunlerSayfasi = (p: ListeParametreleri, liste = urunler) =>
  listeKur(liste, p, { renkler, kampanyaOrani: null, kategoriler: FILTRE_KATEGORILERI, setlerGeride: true })
const kategoriSayfasi = (slug: string, p: ListeParametreleri, liste = urunler) => {
  const def = getCategory(slug)!
  return listeKur(malzemeyeGoreSuz(liste.filter((u) => kategoriyeUyuyor(def, u)), def.malzeme), p, { renkler, kampanyaOrani: null, cipler: def.chips })
}
/** Bütün sayfaları gezerek kart sırası. */
const butunKartlar = (al: (p: ListeParametreleri) => ReturnType<typeof urunlerSayfasi>, p: ListeParametreleri) => {
  const ilk = al(p)
  return Array.from({ length: ilk.totalPages }, (_, i) => al({ ...p, sayfa: String(i + 1) }).cards.map((c) => c.product.id)).flat()
}

// ── 1) Yazan sayı, tıklanınca çıkan sayıdır; hiçbir seçenek boş listeye götürmez ──
let denenen = 0
const denetle = (al: (p: ListeParametreleri) => ReturnType<typeof urunlerSayfasi>, p: ListeParametreleri, ad: string) => {
  const l = al(p)
  const secenekler: [string, number, ListeParametreleri][] = [
    ...l.kategoriler.map((s): [string, number, ListeParametreleri] => [s.label, s.adet, { kategori: s.value }]),
    ...l.cipler.map((s): [string, number, ListeParametreleri] => [s.label, s.adet, { tip: s.value }]),
    ...l.malzemeler.map((s): [string, number, ListeParametreleri] => [s.label, s.adet, { malzeme: s.value }]),
    ...l.renkler.map((s): [string, number, ListeParametreleri] => [s.label, s.adet, { renk: s.value }]),
    ...l.fiyatlar.map((s): [string, number, ListeParametreleri] => [s.label, s.adet, { min_fiyat: s.min, max_fiyat: s.max }]),
  ]
  for (const [etiket, adet, secim] of secenekler) {
    denenen++
    const { total } = al({ ...p, ...secim })
    assert.equal(total, adet, `${ad} ${JSON.stringify(p)} + ${etiket}: yazan ${adet}, çıkan ${total}`)
  }
  return secenekler.length
}
const SECIMLER: ListeParametreleri[] = [
  {}, { malzeme: 'celik' }, { renk: 'gumus' }, { max_fiyat: '400' }, { malzeme: 'kaplama', renk: 'altin' },
  { malzeme: 'celik', renk: 'gumus', max_fiyat: '400' }, { min_fiyat: '500', malzeme: 'celik' },
]
for (const p of SECIMLER) {
  denetle(urunlerSayfasi, p, '/urunler')
  denetle(urunlerSayfasi, { ...p, kategori: 'Erkek' }, '/urunler')
  for (const c of CATEGORIES) denetle((x) => kategoriSayfasi(c.slug, x), p, `/kategori/${c.slug}`)
}
denetle((x) => kategoriSayfasi('kolye', x), { tip: 'kalp' }, '/kategori/kolye')
console.log(`   ${denenen} seçeneğin sayısı listeyle aynı`)

// ── 2) Fiyat seçilince öteki bölümler yerinde kalır, aralıklar yeniden bölünmez ──
const once = kategoriSayfasi('kolye', {})
const sonra = kategoriSayfasi('kolye', { malzeme: 'celik', renk: 'gumus', max_fiyat: '400' })
assert.ok(once.malzemeler.length > 1 && sonra.malzemeler.length >= 1 && sonra.renkler.length >= 1, 'bölümler durur')
assert.ok(sonra.fiyatlar.every((f) => once.fiyatlar.some((o) => o.label === f.label)), 'aralıklar aynı')
assert.ok(sonra.fiyatlar.some((f) => f.max === '400'), 'seçili aralık listede')

// ── 3) Fiyat aralıkları müşterinin söylediği sınırlardır ──
assert.deepEqual(
  urunlerSayfasi({}).fiyatlar.map((f) => [f.label, f.adet]),
  [['₺400 altı', 145], ['₺400–500', 125], ['₺500 ve üzeri', 16]]
)
assert.deepEqual(fiyatKovalari([399.9, 399.9, 399.9]), [], 'tek aralıkta süzgeç yok')
assert.deepEqual(fiyatKovalari([]), [])
assert.deepEqual(fiyatKovalari([100, 900]).map((k) => k.label), ['₺750 altı', '₺750 ve üzeri'], 'boş aralık komşusuna katılır')
// Süzgeç kartta yazan fiyatla konuşur: %30 indirimde 399,90 ₺'lik ürün 279,93 ₺ görünür.
const indirimde = (p: ListeParametreleri) => listeKur(urunler, p, { renkler, kampanyaOrani: 30 }).total
assert.equal(indirimde({ max_fiyat: '300' }), urunlerSayfasi({ max_fiyat: '428' }).total)

// ── 4) Kategori: /urunler süzgeci ile /kategori sayfası aynı kuralı kullanır ──
for (const c of FILTRE_KATEGORILERI) {
  assert.equal(urunlerSayfasi({ kategori: c.title }).total, kategoriSayfasi(c.slug, {}).total, c.title)
}
assert.equal(urunlerSayfasi({ kategori: 'Erkek' }).total, 10)
assert.equal(urunlerSayfasi({ kategori: 'Setler' }).total, 22)
assert.equal(urunlerSayfasi({ kategori: 'kolye' }).kategori, 'Kolye', 'küçük harfli adreste de seçim işaretli')
assert.equal(urunlerSayfasi({ kategori: 'Çelik Kolye' }).total, kategoriSayfasi('celik-kolye', {}).total)
assert.equal(kategoriBul('Bijuteri Küpe').title, 'Bijuteri Küpe', 'bilinmeyen ad kategori metninde aranır')
assert.deepEqual(markaKategoriYolu('Bijuteri Halhal'), { href: '/kategori/halhal', title: 'Halhal' })
assert.equal(kategoriSayfasi('halhal', {}).total, 6)

// ── 5) Çipler ──
assert.deepEqual(kategoriSayfasi('piercing', {}).cipler.map((c) => [c.label, c.adet]), [['Göbek', 15], ['Tragus', 5], ['Halka ve çubuk', 7]])
assert.ok(kategoriSayfasi('kolye', { tip: 'inci' }).cards.every((c) => !/^Yılan Zincir/.test(String(c.product.display_title))), '"zincir" inci sayılmaz')
assert.equal(kategoriSayfasi('kolye', { tip: 'yok' }).total, kategoriSayfasi('kolye', {}).total, 'bilinmeyen çip listeyi değiştirmez')

// ── 6) Karma hediye seti ──
const set2 = urunler.find((u) => u.barkod === 'NBSET02')!
assert.equal(materialShort(set2.material_type, set2.trendyol_category), 'Çelik ve kaplama pirinç')
assert.equal(materialShort('unknown', 'Çelik Küpe'), null, 'bilinmeyen malzeme uydurulmaz')
assert.equal(kategoriSayfasi('setler', { malzeme: 'kaplama' }).total, 18)
assert.equal(kategoriSayfasi('setler', { malzeme: 'celik' }).total, 4)

// ── 7) Sıra ──
const kimlik = (barkod: string) => {
  const u = urunler.find((x) => x.barkod === barkod)
  assert.ok(u, barkod)
  return u.id
}
const isaretli = urunler.map((u) => ({ ...u, is_featured: ['NBB050-1', 'NBB137'].includes(u.barkod) }))
assert.deepEqual(new Set(kategoriSayfasi('bileklik', {}, isaretli).cards.slice(0, 2).map((c) => c.product.id)), new Set([kimlik('NBB050-1'), kimlik('NBB137')]), 'öne çıkanlar başta')
const enYeni = kategoriSayfasi('bileklik', { siralama: 'yeni' }, isaretli)
assert.ok(![kimlik('NBB050-1'), kimlik('NBB137')].includes(enYeni.cards[0].product.id), '"En yeni" işarete bakmaz')
for (const siralama of ['', 'yeni', 'fiyat-artan', 'fiyat-azalan']) {
  const tukenen = urunler.map((u) => ({ ...u, trendyol_stock: ['NBB006', 'NBSET07'].includes(u.barkod) ? 0 : u.trendyol_stock }))
  const sira = butunKartlar((p) => urunlerSayfasi(p, tukenen), { siralama })
  assert.deepEqual(new Set(sira.slice(-2)), new Set([kimlik('NBB006'), kimlik('NBSET07')]), `tükenen sonda (${siralama || 'önerilen'})`)
  assert.equal(new Set(sira).size, sira.length, 'sayfalar arasında tekrar yok')
  // Aynı adres hep aynı sırayı verir: veritabanının iç düzenine bağlı değil.
  assert.deepEqual(butunKartlar((p) => urunlerSayfasi(p, [...tukenen].reverse()), { siralama }), sira, siralama)
}
assert.ok(urunlerSayfasi({}).cards.slice(0, 12).every((c) => !/set/i.test(String(c.product.display_title))), 'setler ilk satırların arkasında')
assert.ok(urunlerSayfasi({}).cards.every((c) => Number(c.product.trendyol_stock) > 1), 'ilk sayfada tek adetlik ürün yok')

// ── 8) Sayfa numarası ve adres ──
assert.deepEqual(['1', '2', 'abc', '0', '-1', ''].map((sayfa) => sayfaNo({ sayfa })), [1, 2, 1, 1, 1, 1])
assert.deepEqual(listeParametreleri({ renk: ['altin', 'gumus'], sayfa: '2', utm_source: 'x', malzeme: '' }), { renk: 'altin', sayfa: '2' })
const kolye = kategoriSayfasi('kolye', {})
assert.equal(kolye.totalPages, 4)
assert.equal(sonSayfaAdresi('/kategori/kolye', { sayfa: '4' }, 4), null)
assert.equal(sonSayfaAdresi('/kategori/kolye', { sayfa: '99' }, 4), '/kategori/kolye?sayfa=4')
assert.equal(sonSayfaAdresi('/kategori/erkek', { sayfa: '2' }, 1), '/kategori/erkek')
assert.equal(sonSayfaAdresi('/urunler', { sayfa: '9', renk: 'gumus', kategori: 'Küpe' }, 2), '/urunler?renk=gumus&kategori=K%C3%BCpe&sayfa=2')
// Tarayıcıya yalnız kart alanları gider.
assert.ok(!('trendyol_title' in kolye.cards[0].product) && !('is_featured' in kolye.cards[0].product))

// ── 9) Seçki kısayolları ──
const celikSecki = urunler.filter((u) => u.material_type === 'stainless_steel' && u.gender !== 'men')
assert.deepEqual(
  seckiKisayollari(celikSecki, urunler).map((k) => [k.href, k.ad, k.adet]),
  [
    ['/kategori/celik-kolye', 'Çelik kolye', kategoriSayfasi('celik-kolye', {}).total],
    ['/kategori/celik-kupe', 'Çelik küpe', kategoriSayfasi('celik-kupe', {}).total],
    ['/kategori/piercing', 'Piercing', 27],
    ['/kategori/celik-bileklik', 'Çelik bileklik', kategoriSayfasi('celik-bileklik', {}).total],
    ['/kategori/yuzuk?malzeme=celik', 'Çelik yüzük', kategoriSayfasi('yuzuk', { malzeme: 'celik' }).total],
  ]
)
const hediye = urunler.filter((u) => u.trendyol_category === 'Bijuteri Set' || ['NBK201', 'NBK105'].includes(u.barkod))
assert.deepEqual(seckiKisayollari(hediye, urunler).map((k) => [k.href, k.adet]), [['/kategori/setler', 22], ['/kategori/kolye', 92]])
assert.deepEqual(seckiKisayollari(urunler.filter((u) => u.gender === 'men'), urunler), [
  { href: '/kategori/erkek-bileklik', ad: 'Erkek Bileklik', adet: 4 },
  { href: '/kategori/erkek-kolye', ad: 'Erkek Kolye', adet: 4 },
  { href: '/kategori/erkek', ad: 'Erkek takıları', adet: 10 },
])
assert.deepEqual(seckiKisayollari([], urunler), [])

// ── 10) Seçki açıklamasında bağlantı ──
const metin = 'Kısa bilgi: [Charm Bileklik Nedir?](/blog/charm-bileklik-nedir) rehberinde. ' + 'Devamı burada. '.repeat(20)
assert.equal(aciklamaGirisi(metin), 'Kısa bilgi: Charm Bileklik Nedir? rehberinde.', 'soru işareti bağlantıyı bölmez, düz metinde yazım kalmaz')
assert.ok(aciklamaBol(metin).giris.includes('](/blog/charm-bileklik-nedir)') && aciklamaBol(metin).devam?.startsWith('Devamı'))

// ── 11) Karttan sorulmadan eklenmeyen ürün ──
const sayili = secenekSayisiEkle(urunler.filter((u) => u.barkod === 'NBK201'), urunler)
assert.equal(sayili[0].option_count, 1)
assert.ok(secenekGerekir({ display_title: 'Balon Harf Kolye — Gold' }) && secenekGerekir({ display_title: 'Düz Bant Yüzük', variant_label: '7' }))
assert.ok(!secenekGerekir({ display_title: 'Tek İnci Kolye', variant_label: '' }))

console.log('✓ süzgeçli liste')
