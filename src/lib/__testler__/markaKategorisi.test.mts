import { strict as assert } from 'node:assert'
import { getCategory, markaKategorisi, urunUstSayfalari } from '../catalog/categories.ts'

const durumlar: [string, string][] = [
  ['Bijuteri Bileklik', 'Bileklik'],
  ['Çelik Bileklik', 'Bileklik'],
  ['Çelik Kolye', 'Kolye'],
  ['Bijuteri Kolye', 'Kolye'],
  ['Çelik Küpe', 'Küpe'],
  ['Bijuteri Küpe', 'Küpe'],
  ['Çelik Yüzük', 'Yüzük'],
  ['Piercing', 'Piercing'],
  ['Bijuteri Halhal', 'Halhal'],
  ['Bilezik', 'Bileklik'],
  ['', ''],
  ['Bilinmeyen Kategori', 'Bilinmeyen Kategori'],
]
for (const [girdi, beklenen] of durumlar) {
  const c = markaKategorisi(girdi)
  assert.equal(c, beklenen, `"${girdi}" → "${c}" (beklenen "${beklenen}")`)
  console.log(`   ${(girdi || '(boş)').padEnd(22)} → ${c || '(boş)'}`)
}
console.log(`✓ ${durumlar.length}/${durumlar.length} marka kategorisi testi geçti`)

// Ürün sayfasının kırıntı yolu (22 Ara 2026): kategori + varsa çelik/charm listesi.
const yollar: [Parameters<typeof urunUstSayfalari>[0], string[], string | undefined][] = [
  [{ trendyol_category: 'Çelik Kolye', material_type: 'stainless_steel', gender: 'women' }, ['Kolye', 'Çelik Kolye'], '/kategori/celik-kolye'],
  [{ trendyol_category: 'Bijuteri Kolye', material_type: 'plated_brass', gender: 'women' }, ['Kolye'], undefined],
  [{ trendyol_category: 'Çelik Kolye', material_type: 'stainless_steel', gender: 'men' }, ['Erkek', 'Erkek Kolye'], '/koleksiyon/erkek-celik-takilar'],
  [{ trendyol_category: 'Çelik Bileklik', material_type: 'stainless_steel', gender: 'men' }, ['Erkek', 'Erkek Bileklik'], '/koleksiyon/erkek-celik-takilar'],
  [{ trendyol_category: 'Çelik Küpe', material_type: 'stainless_steel', gender: 'men' }, ['Erkek'], '/koleksiyon/erkek-celik-takilar'],
  [{ trendyol_category: 'Bijuteri Bileklik', material_type: 'plated_brass', gender: 'women', display_title: 'Tek Taşlı Şahmeran Bileklik' }, ['Bileklik', 'Şahmeran Bileklik'], undefined],
  [{ trendyol_category: 'Çelik Kolye', material_type: 'stainless_steel', gender: 'women', display_title: 'Yılan Zincir Kolye' }, ['Kolye', 'Zincir Kolye'], '/kategori/celik-kolye'],
  [{ trendyol_category: 'Çelik Kolye', material_type: 'stainless_steel', gender: 'women', display_title: 'Zirkon Taşlı Kalp Kolye' }, ['Kolye', 'Kalpli Kolye'], '/kategori/celik-kolye'],
  [{ trendyol_category: 'Çelik Kolye', material_type: 'stainless_steel', gender: 'women', display_title: 'Tek İnci Kolye' }, ['Kolye', 'İnci Kolye'], '/kategori/celik-kolye'],
  [{ trendyol_category: 'Bijuteri Kolye', material_type: 'plated_brass', gender: 'women', display_title: 'Zirkon Nota Kolye' }, ['Kolye', 'Taşlı Kolye'], undefined],
  [{ trendyol_category: 'Bijuteri Küpe', material_type: 'plated_brass', gender: 'women', display_title: 'Kalın Halka Küpe' }, ['Küpe', 'Halka Küpe'], undefined],
  [{ trendyol_category: 'Bilezik', material_type: 'stainless_steel', gender: 'women', display_title: 'Zigzag Ajda Bilezik' }, ['Bileklik', 'Kelepçe Bileklik'], '/kategori/celik-bileklik'],
  [{ trendyol_category: 'Piercing', material_type: 'stainless_steel', gender: 'women', display_title: 'Zirkon Çiçek Tragus Küpe' }, ['Piercing', 'Tragus Piercing'], '/koleksiyon/316l-celik-takilar'],
  [{ trendyol_category: 'Bijuteri Bileklik', material_type: 'plated_brass', gender: 'women', trendyol_title: 'Damla Figürlü Charm Kadın Bileklik' }, ['Bileklik', 'Charm Bileklikler'], undefined],
  [{ trendyol_category: 'Piercing', material_type: 'stainless_steel', gender: 'women' }, ['Piercing'], '/koleksiyon/316l-celik-takilar'],
  [{ trendyol_category: 'Bijuteri Halhal', material_type: 'beaded', gender: 'women' }, ['Halhal'], undefined],
  [{ trendyol_category: 'Bijuteri Set', material_type: 'unknown', gender: 'women' }, ['Setler'], undefined],
  [{ trendyol_category: null }, ['Ürünler'], undefined],
]
for (const [urun, yol, malzeme] of yollar) {
  const u = urunUstSayfalari(urun)
  assert.deepEqual(u.yol.map((y) => y.ad), yol)
  assert.equal(u.malzeme?.path, malzeme)
  for (const { path } of u.yol) {
    const m = path.match(/^\/kategori\/(.+)$/)
    if (m) assert.ok(getCategory(m[1]), `${path} sayfası var`)
  }
}
console.log(`✓ ${yollar.length} sayfa yolu`)
