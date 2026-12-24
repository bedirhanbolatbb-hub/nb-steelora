/**
 * Menü ve /kategori/[slug] sayfalarının tek kaynağı.
 *
 * Kural: hiçbir aktif ürün menüden erişilemez kalmayacak. Veride 11 farklı
 * trendyol_category var; aşağıdaki tanımlar bunların tamamını kapsar:
 *   Kolye    → Çelik Kolye, Bijuteri Kolye
 *   Küpe     → Çelik Küpe, Bijuteri Küpe
 *   Bileklik → Çelik Bileklik, Bijuteri Bileklik, Bilezik, Bijuteri Halhal
 *   Yüzük    → Çelik Yüzük, Bijuteri Yüzük
 *   Piercing → Piercing
 * Erkek (gender='men') ve Setler (başlıkta "set" geçenler) bu kümelerin
 * kesitleridir, kapsama ek yapmazlar.
 */

import { aramaNormalize } from './aramaMetni'

/**
 * Liste üstündeki daraltma çipi (?tip=). Takı biçim ve temaya göre seçiliyor;
 * bu bilgi ayrı bir alanda yok, ürünün adında ve pazaryeri başlığında geçiyor.
 */
export type CategoryChip = {
  value: string
  label: string
  /** Sadeleşmiş (küçük harf, Türkçe harfsiz) metinde kelime başından arar. */
  desen: RegExp
  /** Yalnız görünen adda ara: "zincir" uçlu kolyelerin başlığında da geçiyor. */
  yalnizAd?: boolean
}

export type CategoryDef = {
  slug: string
  title: string
  /** trendyol_category üzerinde ilike ile eşleşen desenler */
  patterns?: string[]
  /** gender kolonu eşitliği (erkek segmenti). `patterns` ile birlikte: o segmentin yalnız o türü. */
  gender?: string
  /** display_title üzerinde ilike — kategori verisi olmayan gruplar için */
  titlePatterns?: string[]
  /** Liste üstünde gösterilen daraltma çipleri */
  chips?: CategoryChip[]
  /**
   * Sabit malzeme süzgeci (MALZEME_SUZGECI değeri, ör. 'celik'). Doluysa
   * sayfa yalnız o malzemedeki ürünleri listeler ve malzeme süzgeci basılmaz.
   */
  malzeme?: string
  /** Üst kategori slug'ı — kırıntı yolu için (ör. çelik kolye → kolye). */
  ust?: string
  /** Üst kategorinin çipi (`ust` ile birlikte): sayfa yalnız o çipin ürünlerini listeler. */
  cip?: string
}

/*
 * Çipler (22 Ara 2026): 92 kolye, 71 küpe ve 65 bileklikte süzgeç yalnız
 * malzeme, renk ve fiyattı; kalp ya da halka arayan dört sayfayı geziyordu.
 * Piercing listesinin ilk 15 kartı göbek modeliydi, kulak piercingi arayan
 * 3,5 ekran aşağı iniyordu. Sayılar listeden çıkar, boş çip basılmaz.
 */
export const CATEGORIES: CategoryDef[] = [
  {
    slug: 'kolye',
    title: 'Kolye',
    patterns: ['Kolye'],
    chips: [
      { value: 'kalp', label: 'Kalp', desen: /\bkalp/ },
      { value: 'harf', label: 'Harf', desen: /\bharf/ },
      { value: 'ay-yildiz', label: 'Ay ve yıldız', desen: /\b(ay|yildiz|gunes)\b/ },
      { value: 'inci', label: 'İnci', desen: /\binci/ },
      { value: 'tasli', label: 'Taşlı', desen: /\b(tasli|zirkon)/ },
      { value: 'nazar-yonca', label: 'Nazar ve yonca', desen: /\b(nazar|yonca|dort yaprak)/ },
      { value: 'zincir', label: 'Zincir', desen: /\b(zincir|arpa) kolye/, yalnizAd: true },
    ],
  },
  {
    slug: 'kupe',
    title: 'Küpe',
    patterns: ['Küpe'],
    chips: [
      { value: 'halka', label: 'Halka', desen: /\bhalka/ },
      { value: 'set', label: 'Set', desen: /\bset/ },
      { value: 'vintage', label: 'Vintage', desen: /\bvintage/ },
      { value: 'civi', label: 'Çivi', desen: /\bcivi/ },
      { value: 'sallantili', label: 'Sallantılı', desen: /\bsallanti/ },
      { value: 'kikirdak', label: 'Kıkırdak', desen: /\bkikirdak/ },
    ],
  },
  {
    slug: 'bileklik',
    title: 'Bileklik',
    // Bilezik (1 ürün) ve Halhal (9 ürün) ayrı menü maddesi değil, bu listenin içinde.
    patterns: ['Bileklik', 'Bilezik', 'Halhal'],
    chips: [
      { value: 'charm', label: 'Charm', desen: /\bcharm/ },
      { value: 'sahmeran', label: 'Şahmeran', desen: /\bsahmeran/ },
      { value: 'kelepce', label: 'Kelepçe', desen: /\b(kelepce|bilezik)/ },
      { value: 'italyan', label: 'İtalyan', desen: /\bitalyan/ },
      { value: 'halhal', label: 'Halhal', desen: /\bhalhal/ },
    ],
  },
  { slug: 'yuzuk', title: 'Yüzük', patterns: ['Yüzük'] },
  {
    slug: 'piercing',
    title: 'Piercing',
    patterns: ['Piercing'],
    chips: [
      { value: 'gobek', label: 'Göbek', desen: /\bgobek/ },
      { value: 'tragus', label: 'Tragus', desen: /\btragus/ },
      { value: 'halka-cubuk', label: 'Halka ve çubuk', desen: /\b(at nali|labret|kavisli|duz)\b/ },
    ],
  },
  { slug: 'erkek', title: 'Erkek', gender: 'men' },
  { slug: 'setler', title: 'Setler', titlePatterns: ['set'] },
]

/**
 * Malzeme sayfaları (21 Ara 2026) — "çelik kolye", "çelik bileklik", "çelik
 * küpe" aramalarının karşılığı.
 *
 * Arama sonuçlarının ilk sayfasındaki sitelerin hepsinde aramayla birebir aynı
 * adlı bir liste sayfası var; bizim kategori sayfalarımız çelik ve kaplama
 * pirinci birlikte listelediği için bu aramaya dürüstçe karşılık veremiyordu.
 * Bu sayfalar aynı kategori sorgusunu kullanır, üstüne malzeme süzgecini sabit
 * uygular. MENÜDE, ana sayfa şeridinde ve panel seçimlerinde YOKTUR (CATEGORIES
 * dışında tutulur); alt bilgiden, üst kategoriden ve rehberlerden bağlanır.
 */
export const MALZEME_SAYFALARI: CategoryDef[] = [
  { slug: 'celik-kolye', title: 'Çelik Kolye', patterns: ['Kolye'], malzeme: 'celik', ust: 'kolye' },
  { slug: 'celik-bileklik', title: 'Çelik Bileklik', patterns: ['Bileklik', 'Bilezik'], malzeme: 'celik', ust: 'bileklik' },
  { slug: 'celik-kupe', title: 'Çelik Küpe', patterns: ['Küpe'], malzeme: 'celik', ust: 'kupe' },
]

/**
 * Menüde olmayan ama kendi sayfası olan alt kategori (22 Ara 2026). Halhal
 * "Bileklik Modelleri" başlığının içindeydi; "halhal" arayana ve halhal
 * ürününden geri dönene verilecek bir sayfa yoktu (/kategori/halhal 404).
 */
export const ALT_KATEGORILER: CategoryDef[] = [
  { slug: 'halhal', title: 'Halhal', patterns: ['Halhal'], ust: 'bileklik' },
]

/**
 * Bir çipin kendi sayfası (22 Ara 2026). Google'dan en çok tık alan kategori
 * piercing; 27 kartının 15'i göbek modeli, ama "göbek piercing" ne başlıkta ne
 * açıklamada geçiyordu. Süzgeçteki çiple aynı kuralı kullanır; ürünün kategori
 * adı ("Piercing") ve menü değişmez.
 *
 * Aynı akşam eklenenler Google'ın kendi arama verisinden seçildi (Merchant
 * Center arama terimleri + Trendler, Türkiye): inci kolye, zincir kolye, halka
 * küpe, tragus, taşlı kolye, şahmeran ve kelepçe bileklik, kalpli kolye çok
 * aranıyor, ürünü var, sayfası yoktu. Arama sonuçlarının ilk sayfasındaki sitelerin hepsinde aramayla aynı
 * adlı bir liste var. Yeni sayfa açmadan önce iki şart: aranıyor olması ve
 * stokta en az altı ürün.
 */
export const CIP_SAYFALARI: CategoryDef[] = [
  { slug: 'gobek-piercing', title: 'Göbek Piercing', patterns: ['Piercing'], ust: 'piercing', cip: 'gobek' },
  { slug: 'tragus-piercing', title: 'Tragus Piercing', patterns: ['Piercing'], ust: 'piercing', cip: 'tragus' },
  { slug: 'sahmeran-bileklik', title: 'Şahmeran Bileklik', patterns: ['Bileklik'], ust: 'bileklik', cip: 'sahmeran' },
  { slug: 'zincir-kolye', title: 'Zincir Kolye', patterns: ['Kolye'], ust: 'kolye', cip: 'zincir' },
  { slug: 'kalp-kolye', title: 'Kalpli Kolye', patterns: ['Kolye'], ust: 'kolye', cip: 'kalp' },
  { slug: 'inci-kolye', title: 'İnci Kolye', patterns: ['Kolye'], ust: 'kolye', cip: 'inci' },
  { slug: 'halka-kupe', title: 'Halka Küpe', patterns: ['Küpe'], ust: 'kupe', cip: 'halka' },
  // 24 Ara 2026: mağazanın en çok satan küpe ailesi; satıştaki 9 modelin ortak adı.
  { slug: 'vintage-kupe', title: 'Vintage Küpe', patterns: ['Küpe'], ust: 'kupe', cip: 'vintage' },
  { slug: 'kelepce-bileklik', title: 'Kelepçe Bileklik', patterns: ['Bileklik', 'Bilezik'], ust: 'bileklik', cip: 'kelepce' },
  // Taş en geniş ayrım: kalpli ya da incili taşlı kolyenin üst sayfası kendi modelidir, bu yüzden sonda.
  { slug: 'tasli-kolye', title: 'Taşlı Kolye', patterns: ['Kolye'], ust: 'kolye', cip: 'tasli' },
]

/**
 * Erkek takılarının tür sayfaları (22 Ara 2026). "Erkek bileklik" ve "erkek
 * kolye", satabildiğimiz takılar içinde Google'da en çok aranan iki ad
 * (şahmeran bilekliğin 11 ve 6 katı); erkek ürünleri tek karışık listedeydi.
 */
export const ERKEK_SAYFALARI: CategoryDef[] = [
  { slug: 'erkek-bileklik', title: 'Erkek Bileklik', gender: 'men', patterns: ['Bileklik'], ust: 'erkek' },
  { slug: 'erkek-kolye', title: 'Erkek Kolye', gender: 'men', patterns: ['Kolye'], ust: 'erkek' },
]

/** Bütün liste sayfaları — site haritası, llms.txt, alt bilgi ve panel metinleri için. */
export const LISTE_SAYFALARI: CategoryDef[] = [
  ...CATEGORIES,
  ...ALT_KATEGORILER,
  ...CIP_SAYFALARI,
  ...ERKEK_SAYFALARI,
  ...MALZEME_SAYFALARI,
]

export const MENU_LINKS = [
  ...CATEGORIES.map((c) => ({ href: `/kategori/${c.slug}`, label: c.title })),
  { href: '/blog', label: 'Rehber' },
]

export function getCategory(slug: string): CategoryDef | undefined {
  return LISTE_SAYFALARI.find((c) => c.slug === slug)
}

/** Sorguya uygulanacak filtre tanımı — Supabase tiplerinden bağımsız tutulur. */
export type CategoryFilter =
  | { kind: 'eq'; column: string; value: string }
  | { kind: 'or'; expression: string }

/**
 * Kategori tanımını filtre tanımına çevirir.
 * Yalnızca görüntüleme katmanı — ürün slug/URL'lerine dokunmaz.
 */
export function buildCategoryFilter(def: CategoryDef): CategoryFilter {
  if (def.gender) {
    return { kind: 'eq', column: 'gender', value: def.gender }
  }

  if (def.titlePatterns) {
    return {
      kind: 'or',
      expression: def.titlePatterns.map((p) => `display_title.ilike.%${p}%`).join(','),
    }
  }

  return {
    kind: 'or',
    expression: (def.patterns ?? []).map((p) => `trendyol_category.ilike.%${p}%`).join(','),
  }
}

// Bilerek yerelsiz: 'tr-TR' çevirisi 50 kat yavaş ve desenlerde I/İ geçmiyor.
const kucuk = (metin: unknown) => String(metin ?? '').toLowerCase()

/**
 * Aynı kuralın bellekteki karşılığı: ürün bu listede mi? (22 Ara 2026)
 *
 * /urunler süzgeci kuralı kendi başına kuruyor, "Erkek" ve "Setler"i de
 * tedarikçi kategorisi sanıyordu: Erkek 0, Setler 22 yerine 9 kart gösteriyordu.
 */
export function kategoriyeUyuyor(
  def: CategoryDef,
  urun: { gender?: unknown; display_title?: unknown; trendyol_title?: unknown; trendyol_category?: unknown }
): boolean {
  if (def.gender && urun.gender !== def.gender) return false
  if (def.gender && !def.patterns) return true
  const metin = kucuk(def.titlePatterns ? urun.display_title : urun.trendyol_category)
  const uyuyor = (def.titlePatterns ?? def.patterns ?? []).some((d) => metin.includes(kucuk(d)))
  return uyuyor && (!def.cip || cipVar(def.ust, def.cip, urun))
}

/** Ürün, kategorinin bu çipine giriyor mu? */
function cipVar(kategori: string | undefined, cip: string, urun: Parameters<typeof urunCipleri>[1]): boolean {
  const cipler = CATEGORIES.find((c) => c.slug === kategori)?.chips ?? []
  return urunCipleri(cipler.filter((c) => c.value === cip), urun).length > 0
}

/** Ürünün altına girdiği çipler. Ad, pazaryeri başlığı ve kategori birlikte aranır. */
export function urunCipleri(
  cipler: CategoryChip[],
  urun: { display_title?: unknown; trendyol_title?: unknown; trendyol_category?: unknown }
): string[] {
  if (cipler.length === 0) return []
  const ad = aramaNormalize(String(urun.display_title ?? ''))
  const tumu = `${ad} ${aramaNormalize(`${urun.trendyol_title ?? ''} ${urun.trendyol_category ?? ''}`)}`
  return cipler.filter((c) => c.desen.test(c.yalnizAd ? ad : tumu)).map((c) => c.value)
}

/**
 * /urunler filtresinde gösterilecek kategoriler (Faz 11A).
 *
 * Menüdeki 7 kategori + Halhal. Halhal menüde ayrı madde değil ama katalogda
 * 9 ürünü var ve filtrede aranabilir olması gerekiyor. Trendyol'un ham
 * kategori adları HİÇ görünmez.
 */
export const FILTRE_KATEGORILERI: CategoryDef[] = [...CATEGORIES, ...ALT_KATEGORILER]

/**
 * Adresteki ad → liste tanımı: "Kolye", "kolye", "Çelik Kolye". Bilinmeyen ad
 * (dışarıdaki eski bağlantılarda tedarikçi kategorisi olabiliyor) kategori
 * metninde aranır.
 */
export function kategoriBul(ad: string): CategoryDef {
  const aranan = aramaNormalize(ad)
  return LISTE_SAYFALARI.find((c) => aramaNormalize(c.title) === aranan || c.slug === aranan) ?? { slug: '', title: ad, patterns: [ad] }
}

/**
 * Ham Trendyol kategorisini MARKA kategorisine çevirir (Faz 11A).
 *
 * Müşteriye "Bijuteri Bileklik" ya da "Çelik Kolye" diye tedarikçi
 * sınıflandırması gösteriliyordu — arama sonucunda, kartın altında, sepet
 * satırında. Menüde ve süzgeçte "Bileklik" yazarken aynı ürünün altında
 * "Bijuteri Bileklik" yazması iki ayrı taksonomi izlenimi veriyor.
 *
 * Eşleşme bulunamazsa ham değer OLDUĞU GİBİ döner: uydurma etiket basmaktansa
 * elimizdekini göstermek daha dürüst.
 */
export function markaKategorisi(ham: string | null | undefined): string {
  const metin = String(ham ?? '').trim()
  if (!metin) return ''
  // Halhal, Bileklik'in desenlerinde de geçiyor; önce daha özel olan denenir.
  const k = [...ALT_KATEGORILER, ...CATEGORIES].find((c) =>
    (c.patterns ?? c.titlePatterns ?? [c.title]).some((d) => kucuk(metin).includes(kucuk(d)))
  )
  return k?.title ?? metin
}

/**
 * Marka kategorisinin liste sayfası (24 Kas 2026 tasarım denetimi).
 * Ürün sayfasında telefonda kırıntı satırı yerine tek "‹ Bileklik" bağlantısı
 * basılır; hedef buradan gelir.
 */
export function markaKategoriYolu(
  ham: string | null | undefined
): { href: string; title: string } | null {
  const baslik = markaKategorisi(ham)
  const k = FILTRE_KATEGORILERI.find((c) => c.title === baslik)
  if (!k) return null
  return { href: `/kategori/${k.slug}`, title: k.title }
}

export type SayfaBagi = { ad: string; path: string }

/**
 * Ürünün üst sayfaları (22 Ara 2026) — kırıntı yolu, BreadcrumbList ve başlığın
 * üstündeki satır aynı yerden okur.
 *
 * KUSUR: 233 çelik ürünün hiçbiri "çelik kolye / küpe / bileklik" sayfasına
 * bağlanmıyordu, kırıntı yolunda kategori yoktu; 31 erkek ürününün geri yolu
 * kadın takılarıyla karışık genel kategoriydi.
 *
 *   · Kolye, çelik          → Kolye / Çelik Kolye
 *   · Bileklik, adında charm → Bileklik / Charm Bileklikler
 *   · Göbek piercing         → Piercing / Göbek Piercing (CIP_SAYFALARI'nın tümü böyle)
 *   · Erkek bileklik, kolye  → Erkek / Erkek Bileklik
 */
export function urunUstSayfalari(urun: {
  trendyol_category?: string | null
  material_type?: string | null
  gender?: string | null
  display_title?: string | null
  trendyol_title?: string | null
}): {
  /** Başlığın üstündeki geri bağlantısı. */
  kategori: SayfaBagi | null
  /** Malzeme yazısının açtığı liste; yalnız çelikte. */
  malzeme: SayfaBagi | null
  /** Ana sayfa ile ürün arasındaki basamaklar. */
  yol: SayfaBagi[]
} {
  const celik = urun.material_type === 'stainless_steel'
  const listeBagi = (d: CategoryDef | undefined) => (d ? { ad: d.title, path: `/kategori/${d.slug}` } : null)
  if (urun.gender === 'men') {
    const kategori = { ad: 'Erkek', path: '/kategori/erkek' }
    const tur = listeBagi(ERKEK_SAYFALARI.find((d) => kategoriyeUyuyor(d, urun)))
    return {
      kategori,
      malzeme: celik ? { ad: 'Erkek Çelik Takılar', path: '/koleksiyon/erkek-celik-takilar' } : null,
      yol: [kategori, ...(tur ? [tur] : [])],
    }
  }

  const k = markaKategoriYolu(urun.trendyol_category)
  const slug = k?.href.split('/').pop()
  const kategori = k ? { ad: k.title, path: k.href } : null
  const malzemeSayfasi = celik ? listeBagi(MALZEME_SAYFALARI.find((m) => m.ust === slug)) : null
  const alt = cipVar(slug, 'charm', urun)
    ? { ad: 'Charm Bileklikler', path: '/koleksiyon/charm-bileklikler' }
    : (listeBagi(CIP_SAYFALARI.find((c) => c.ust === slug && cipVar(slug, c.cip!, urun))) ?? malzemeSayfasi)
  return {
    kategori,
    malzeme: celik ? (malzemeSayfasi ?? { ad: '316L Çelik Takılar', path: '/koleksiyon/316l-celik-takilar' }) : null,
    yol: kategori ? [kategori, ...(alt ? [alt] : [])] : [{ ad: 'Ürünler', path: '/urunler' }],
  }
}
