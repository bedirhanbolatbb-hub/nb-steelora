/**
 * 21 Ara 2026 · Kategori ve malzeme sayfalarının rehber metinleri.
 *
 * Denetlenen: marka sesi yasakları (docs/marka-sesi.md), garanti dili,
 * bağlantıların yalnız var olan site içi sayfalara gitmesi, malzeme
 * sayfalarının başlık/tanıtım/meta uzunluğu.
 */
import { strict as assert } from 'node:assert'
import { KATEGORI_REHBERLERI, rehberDuzMetin } from '@/lib/metin/kategoriRehberi'
import { CIP_SAYFALARI, ERKEK_SAYFALARI, LISTE_SAYFALARI, MALZEME_SAYFALARI, getCategory } from '@/lib/catalog/categories'
import { kategoriMetaAciklamasi, kategoriSeoBasligi, kategoriTanitimi } from '@/lib/metin/kategoriMetni'
import { FREE_SHIPPING_LABEL } from '@/lib/shipping'
import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'

// Yayındaki rehber ve seçki adresleri.
const BLOG = [
  'italyan-bileklik-anlami-ne-demek-neyi-simgeler', 'charm-bileklik-nedir', 'yuzuk-olcusu-nasil-belirlenir',
  'kolye-zinciri-kac-santim-olmali', 'celik-kupe-nasil-secilir', 'en-iyi-gunluk-takilar',
  'kararmayan-taki-nasil-anlasilir', 'celik-taki-saglikli-mi',
  'bijuteri-ile-celik-taki-farki', 'en-iyi-suya-dayanikli-takilar', 'celik-bileklik-nasil-secilir',
  'celik-taki-kararir-mi', 'paslanmaz-celik-taki-nedir',
  'premium-kaplama-taki-nedir', 'en-iyi-celik-taki-markalari', 'sahmeran-bileklik-nedir', 'kugu-kolye-anlami',
  'cinko-taki-kararir-mi', 'taki-damgalari-18k-gp-925-316l-ve-fashion-jewelry-ne-demek',
  // 23 Ara 2026
  'kulak-piercing-cesitleri', 'tragus-piercing', 'helix-piercing', 'gobek-piercing', 'piercing-bakimi', 'piercing-nasil-cikarilir',
  'hangi-parmaga-yuzuk-takilir', 'kararan-taki-nasil-temizlenir', 'celik-kolye-nasil-parlatilir', 'kolye-dugumu-nasil-acilir',
  'zincir-modelleri-ve-isimleri', 'taki-sembolleri-ve-anlamlari', 'italyan-bileklik-nasil-takilir', 'halhal-hangi-ayaga-takilir',
  'kupe-cesitleri-ve-isimleri', 'hangi-yakaya-hangi-kolye',
  // 23 Ara 2026 akşam
  'conch-daith-rook-piercing', 'burun-piercing-hizma', 'kupe-deligi-iltihabi', 'taki-alerjisi',
  'kolye-nasil-kisaltilir', 'kirmizi-ip-bileklik-anlami', 'dogum-taslari', 'zirkon-tas-nedir',
  'pirinc-taki-nedir', 'gercek-inci-nasil-anlasilir', 'bileklik-hangi-kola-takilir', 'su-yolu-bileklik-nedir',
  'erkek-kolye-bileklik-olcusu', 'katmanli-kolye-nasil-takilir', 'parmaga-sikisan-yuzuk-nasil-cikarilir', 'cicek-ve-hayvan-sembolleri-anlami',
  'bileklik-cesitleri-ve-isimleri', 'kolye-cesitleri-ve-isimleri', 'yuzuk-cesitleri-ve-isimleri', 'vintage-kupe-nedir',
  // 23 Ara 2026, üçüncü grup
  'kas-dudak-dil-piercing', 'piercing-yaptirmadan-once', 'yuz-sekline-gore-kupe', 'altin-mi-gumus-mu-yakisir',
  'erkek-kupe-hangi-kulaga-takilir', 'bileklik-tek-elle-nasil-takilir', 'takilar-nasil-saklanir', 'taki-seti-nasil-secilir', 'kulak-deldirme',
  // 24 Ara 2026, dördüncü grup
  'deliksiz-kupe-ear-cuff', 'titanyum-mu-celik-mi', 'piercing-takilari-ve-olculeri', 'celik-mi-gumus-mu', 'elbise-rengine-gore-taki',
  'taki-hediyesi-nasil-secilir', 'erkek-taki-nasil-kombinlenir', 'nazar-boncugu-takisi', 'choker-kolye-nedir', 'kunye-bileklik-nedir',
  'tas-kesimleri-ve-isimleri', 'bros-nasil-takilir', 'mors-alfabesi-bileklik',
]
const KOLEKSIYON = [
  'gunluk-zarafet', 'hediye-favorileri', 'statement-pieces', '316l-celik-takilar', 'charm-bileklikler', 'erkek-celik-takilar',
  'harf-kolye', 'sevgiliye-hediye-taki', 'ay-yildiz-gunes-takilari',
  'celik-halka-kupe', 'arkadasa-hediye-taki',
]
const GECERLI = new Set([
  '/kargo-ve-iade',
  ...BLOG.map((s) => `/blog/${s}`),
  ...KOLEKSIYON.map((s) => `/koleksiyon/${s}`),
  ...LISTE_SAYFALARI.map((c) => `/kategori/${c.slug}`),
])

const YASAK: [RegExp, string][] = [
  [/!/, 'ünlem'],
  [/\ben iyi\b/i, '"en iyi"'],
  [/eşsiz|muhteşem|inanılmaz/i, 'kanıtlanamaz sıfat'],
  [/\bşık\b|zarif/i, '"şık/zarif"'],
  [/hemen|kaçırma|son şans|fırsat/i, 'baskı dili'],
  [/garantilidir|garanti ediyoruz|asla kararmaz|hiç kararmaz|ömür boyu/i, 'garanti dili'],
  [/tasarlıyoruz|üretiyoruz|özel tasarımımız/i, 'üretici iddiası'],
  // 22 Ara 2026: ölçü ürünlerin bir bölümünde var; süzgeç telefonda solda değil.
  [/her ürün sayfasında[^.]*(uzunlu|ölçü)|soldaki/i, 'tutulamayan söz'],
]

const BAGLANTI = /\[([^\]]+)\]\(([^)\s]*)\)/g
let metinSayisi = 0
let baglantiSayisi = 0

for (const [slug, r] of Object.entries(KATEGORI_REHBERLERI)) {
  assert.ok(getCategory(slug), `${slug}: rehberi var ama sayfa tanımı yok`)
  const metinler = [
    r.h1, r.giris ?? '', r.baslik,
    ...r.bolumler.flatMap((b) => [b.baslik, ...b.paragraflar]),
    ...r.sss.flatMap((q) => [q.soru, q.cevap]),
    ...(r.baglantilar ?? []).map((b) => b.label),
  ]
  for (const m of metinler) {
    metinSayisi++
    for (const [re, ad] of YASAK) assert.ok(!re.test(m), `${slug}: ${ad} → "${m.slice(0, 80)}"`)
    // "kararmaz" yalnız "kolay kararmaz" biçiminde (kesinlik yok).
    for (const k of m.matchAll(/kararmaz/gi)) {
      const once = m.slice(Math.max(0, (k.index ?? 0) - 6), k.index)
      assert.equal(once.toLocaleLowerCase('tr-TR'), 'kolay ', `${slug}: kesin "kararmaz" → "${m.slice(0, 80)}"`)
    }
    for (const b of m.matchAll(BAGLANTI)) {
      baglantiSayisi++
      assert.ok(GECERLI.has(b[2]), `${slug}: bilinmeyen bağlantı ${b[2]}`)
    }
    assert.ok(!/\[[^\]]+\]\(/.test(rehberDuzMetin(m)), `${slug}: düz metinde bağlantı kaldı`)
  }
  for (const b of r.baglantilar ?? []) {
    assert.ok(GECERLI.has(b.href), `${slug}: bilinmeyen kısa bağlantı ${b.href}`)
    assert.notEqual(b.href, `/kategori/${slug}`, `${slug}: kendine bağlantı`)
  }
  // SSS cevapları sayfada ve şemada aynı; boş cevap yok.
  for (const q of r.sss) assert.ok(q.soru.endsWith('?') && q.cevap.length > 40, `${slug}: eksik soru/cevap`)
  console.log(`   ${slug.padEnd(16)} H1 "${r.h1}" · ${r.bolumler.length} bölüm · ${r.sss.length} soru`)
}

const hizmet = `${FREE_SHIPPING_LABEL}, hediye kutusu ve ${CAYMA_SURESI_GUN} gün iade.`
for (const def of MALZEME_SAYFALARI) {
  const r = KATEGORI_REHBERLERI[def.slug]
  assert.ok(r, `${def.slug}: rehber yok`)
  assert.ok(def.malzeme && def.ust && getCategory(def.ust), `${def.slug}: malzeme/üst eksik`)
  const baslik = kategoriSeoBasligi(def.slug, def.title)
  assert.ok(baslik.startsWith(def.title), `${def.slug}: arama başlığı "${baslik}"`)
  assert.equal(kategoriTanitimi(def.slug, def.title)[0], r.giris, `${def.slug}: varsayılan tanıtım rehber girişiyle aynı olmalı`)
  const meta = kategoriMetaAciklamasi(r.giris ?? '', hizmet)
  assert.ok(meta.length <= 160 && meta.includes(FREE_SHIPPING_LABEL), `${def.slug}: meta ${meta.length} kr.`)
  // Üst kategori malzeme sayfasına bağlanıyor (iç bağlantı).
  const ust = KATEGORI_REHBERLERI[def.ust!]
  assert.ok(ust?.baglantilar?.some((b) => b.href === `/kategori/${def.slug}`), `${def.ust}: ${def.slug} bağlantısı yok`)
  console.log(`   ${def.slug.padEnd(16)} "${baslik}" · meta ${meta.length} kr.`)
}

// Her liste sayfasının rehberi ve "X Modelleri" gibi açık bir başlığı var; tek
// kelimelik başlık ("Erkek") ne sayfada ne aramada bir şey söylüyordu.
for (const def of LISTE_SAYFALARI) {
  const r = KATEGORI_REHBERLERI[def.slug]
  assert.ok(r && r.h1.split(' ').length > 1, `${def.slug}: rehber ya da açık başlık yok`)
  if (def.ust) {
    assert.ok(KATEGORI_REHBERLERI[def.ust]?.baglantilar?.some((b) => b.href === `/kategori/${def.slug}`), `${def.ust}: ${def.slug} bağlantısı yok`)
  }
  const meta = kategoriMetaAciklamasi(r.giris ?? kategoriTanitimi(def.slug, def.title)[0], hizmet)
  assert.ok(meta.length <= 160 && meta.includes(FREE_SHIPPING_LABEL), `${def.slug}: meta ${meta.length} kr.`)
}

// Çok aranan modellerin sayfaları: başlık aranan adla başlar, 60 karakteri
// (marka soneki dahil) aşmaz; varsayılan tanıtım rehberin girişidir.
for (const def of [...CIP_SAYFALARI, ...ERKEK_SAYFALARI]) {
  const baslik = kategoriSeoBasligi(def.slug, def.title)
  assert.ok(baslik.startsWith(def.title), `${def.slug}: arama başlığı "${baslik}"`)
  assert.ok(`${baslik} | NB Steelora`.length <= 61, `${def.slug}: başlık ${baslik.length + 14} kr.`)
  assert.equal(kategoriTanitimi(def.slug, def.title)[0], KATEGORI_REHBERLERI[def.slug].giris, `${def.slug}: varsayılan tanıtım`)
}

// Kolye/küpe/yüzük kaplama pirinç de listeliyor: başlıkta "Çelik" yazmamalı.
for (const s of ['kolye', 'kupe', 'yuzuk']) {
  assert.ok(!/çelik/i.test(kategoriSeoBasligi(s, s)), `${s}: karışık malzemeli sayfanın başlığında "çelik"`)
}

console.log(`✓ ${Object.keys(KATEGORI_REHBERLERI).length} rehber, ${metinSayisi} metin, ${baglantiSayisi} bağlantı denetlendi`)
