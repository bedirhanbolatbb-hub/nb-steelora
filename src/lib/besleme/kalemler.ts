import {
  aramaBasligi,
  digerRenk,
  setParcaSayisi,
  sinirda,
  urunMetalRengi,
  type AramaBasligi,
} from '@/lib/catalog/aramaBasligi'
import { yuzdeIndirimli } from '@/lib/campaigns/vitrinFiyat'
import { aciklamaBloklari } from '@/lib/catalog/description'
import { urunOlcusu } from '@/lib/catalog/olculer'
import type { OneriUrunu } from '@/lib/catalog/oneri'
import { compareForCover, groupProducts, normalizeTitle, type GroupableProduct } from '@/lib/catalog/variants'
import { ORG_NAME, SITE_URL } from '@/lib/seo'
import { HAZIRLIK_IS_GUNU, TASIMA_IS_GUNU } from '@/lib/shipping'
import { beslemeAciklamasi, gumusCiviliMi } from './aciklama'
import { gercekFotograflar } from './gorselListeleri'

/**
 * Ürün beslemesinin kalemleri (22 Ara 2026) — saf hesap, veritabanı yok.
 * Rota (app/feed.xml) veriyi okur, burası kalemlere çevirir.
 *
 * KİM GÖNDERİLİR. Eskiden sitedeki grubun (ad + kategori + fiyat + cinsiyet)
 * yalnız kapağı gidiyordu: 411 aktif ürünün 108'i Google'a hiç ulaşmıyordu
 * (61 harf, 21 erkek takısı, stoğu 14 ve 8 olan iki yıldız-yonca bileklik…).
 * Oysa o grup bir vitrin kolaylığı; gerçek ürün ailesi Trendyol model kodudur
 * (trendyol_model_code, 411/411 dolu):
 *   · Model kodu başka olan ürün AYRI üründür, kendi kalemiyle gider.
 *   · Aynı model kodundakiler varyanttır: renk, harf ya da ölçüyle ayrışan her
 *     üye gider.
 *   · Neyle ayrıldığı yazmayan ailede (harfi vitrin adına eklenmemiş harf
 *     takıları) eskisi gibi yalnız sitedeki kartın kapağı gider.
 *
 * AİLE KİMLİĞİ de model kodundan gelir. Eskiden ad ve fiyattan türetiliyordu:
 * fiyat ya da ad değişince kimlik değişiyordu; Google değişmemesini istiyor
 * (support.google.com/merchants/answer/6324507).
 *
 * GTIN gönderilmez: yok, uydurulmaz.
 */

/**
 * ÜRÜN KODU — iki adımda açılır. Google'ın iki sayfası farklı söylüyor:
 *   · Kendi markasıyla satılan üründe "Include a unique identifier number of
 *     your choice (for example, your product SKU) in the MPN field"
 *     (support.google.com/merchants/answer/160161)
 *   · Üretici olmayan satıcı kendi MPN'ini oluşturmasın (answer/6324482)
 * false: bugünkü gibi identifier_exists=no gider (onaylı kalemler bununla onaylı).
 * true : onun yerine g:mpn = barkod gider. Yeni başlıklar ve yeni kalemler
 * Merchant Center'da oturduktan sonra (en az bir hafta) denenir; ret çıkarsa
 * tek satırla geri alınır.
 */
export const URUN_KODU_GONDERILSIN: boolean = false

export type BeslemeUrunu = {
  id: string
  slug: string | null
  display_title: string | null
  trendyol_title: string | null
  display_price: number | string | null
  display_images: string[] | null
  trendyol_description: string | null
  override_description: string | null
  trendyol_category: string | null
  trendyol_stock: number | null
  trendyol_barcode: string | null
  trendyol_color: string | null
  trendyol_model_code: string | null
  gender: string | null
  created_at: string | null
  variant_label: string | null
  material_type: string | null
}

/** Vitrinde herkese görünen kampanya; yalnız koşulsuzsa dolu gelir. */
export type BeslemeIndirimi = { oran: number; aralik: string | null } | null

/** Panelden gelen görsel listeleri (lib/besleme/gorselListeleri); ikisi de boş olabilir. */
export type BeslemeGorselleri = {
  /** yz_gorselleri — yapay zekâ ile üretilmiş kareler; beslemeye girmez. */
  haric: ReadonlySet<string>
  /** besleme_gorselleri — BARKOD → takının büyük göründüğü kareler; ilki ana görsel. */
  kareler: Readonly<Record<string, readonly string[]>>
  /** urun_videolari — BARKOD → videonun adresi (yalnız Google; lib/besleme/gorselListeleri kanalVideolari). */
  videolar?: Readonly<Record<string, string>>
  /** Ana fotoğraftan sonra en çok kaç fotoğraf gider; verilmezse Google'ın sınırı (10). */
  ekSiniri?: number
}
const GORSEL_LISTESI_YOK: BeslemeGorselleri = { haric: new Set(), kareler: {} }

/** [etiket, değer] — değer dizi ise iç içe etiketlerdir. */
export type Alan = [string, string | Alan[]]

const GOOGLE_KATEGORI: Record<string, string> = {
  Kolye: 'Apparel & Accessories > Jewelry > Necklaces',
  Küpe: 'Apparel & Accessories > Jewelry > Earrings',
  Bileklik: 'Apparel & Accessories > Jewelry > Bracelets',
  Yüzük: 'Apparel & Accessories > Jewelry > Rings',
  Halhal: 'Apparel & Accessories > Jewelry > Anklets',
  Piercing: 'Apparel & Accessories > Jewelry > Body Jewelry',
  'Takı Seti': 'Apparel & Accessories > Jewelry > Jewelry Sets',
}
const VARSAYILAN_KATEGORI = 'Apparel & Accessories > Jewelry'

/** Trendyol kategorisi → ana tür ("Bijuteri Kolye" → "Kolye"). */
function anaTur(kategori: string | null): string {
  const k = String(kategori ?? '')
  if (/Set$/.test(k)) return 'Takı Seti'
  if (/Bilezik$/.test(k)) return 'Bileklik'
  return ['Kolye', 'Küpe', 'Bileklik', 'Yüzük', 'Halhal', 'Piercing'].find((t) => k.endsWith(t)) ?? ''
}

/**
 * "Takı > Bileklik > Bijuteri Bileklik > Charm Bileklik". Üçüncü basamak
 * Trendyol kategorisinden değil malzemeden gelir: 20 üründe kategori "Bijuteri
 * Kolye", ürün 316L çelik (ya da tersi); besleme kendi içinde çelişiyordu.
 */
function urunTipi(u: BeslemeUrunu, tur: string): string {
  const ana = anaTur(u.trendyol_category)
  if (!ana) return 'Takı'
  const yol = ['Takı', ana]
  if (ana === 'Takı Seti') return yol.join(' > ')
  if (u.material_type === 'stainless_steel') yol.push(`Çelik ${ana}`)
  if (u.material_type === 'plated_brass') yol.push(`Bijuteri ${ana}`)
  if (tur && tur !== ana && !yol.includes(tur)) yol.push(tur)
  return yol.join(' > ')
}

const HARF_ADI = /(^|\s)Harf(\s|$)/
/**
 * Harf ürününün harfi YALNIZ vitrin adındaki " · S" ekinden okunur (panelden
 * yazılır). Trendyol "Renk" alanı 37 üründe harfi taşıyor ama sayfada yazmıyor;
 * Google beslemedeki bilginin açılan sayfada da görünmesini istiyor
 * (support.google.com/merchants/answer/17085214). Ad yazıldığı gün 70 harfin
 * hepsi kendiliğinden kendi kalemiyle gider.
 */
export function harfi(u: Pick<BeslemeUrunu, 'display_title' | 'trendyol_title'>): string | null {
  if (!HARF_ADI.test(String(u.trendyol_title ?? ''))) return null
  return String(u.display_title ?? '').match(/·\s*([A-ZÇĞİÖŞÜ])$/)?.[1] ?? null
}

const TAS_RENKLERI = ['Siyah', 'Beyaz', 'Pembe', 'Mor', 'Mavi', 'Yeşil', 'Kırmızı', 'Bordo', 'Turkuaz', 'Turuncu']
/**
 * g:color — ana renk önde, en çok üç renk, "/" ile. "Çok Renkli" Google'ın kabul
 * etmediği genel bir değer; adda yazan renklere çevrilir, yoksa alan boş kalır.
 * Maden değil RENK: "Altın rengi / Gümüş rengi" (site süzgeciyle aynı sözcük).
 */
export function renkDegeri(
  u: Pick<BeslemeUrunu, 'trendyol_title' | 'trendyol_color'> & { display_title?: string | null; override_title?: string | null }
): string | null {
  const ad = String(u.trendyol_title ?? '')
  const metal = urunMetalRengi({ gorunenAd: u.display_title ?? u.override_title, trendyolAdi: ad, renk: u.trendyol_color })
  const diger = digerRenk(u.trendyol_color)
  const addaki = TAS_RENKLERI.filter((r) => new RegExp(`(?<!\\p{L})${r}(?!\\p{L})`, 'u').test(ad))
  const metalAdi = metal === 'Gold Renk' ? 'Altın rengi' : metal === 'Gümüş Renk' ? 'Gümüş rengi' : null
  const belirgin = diger && !/renkli/i.test(diger) ? diger : null
  const sira = [belirgin, ...(belirgin ? [metalAdi, ...addaki] : [metalAdi, ...addaki])]
  const renkler = [...new Set(sira.filter((r): r is string => Boolean(r)))].slice(0, 3)
  return renkler.length > 0 ? renkler.join('/') : null
}

/** Sette her parçanın malzemesi yazıyorsa hepsi; biri bile eksikse null (yarım bilgi yanlış olur). */
function setMalzemesi(aciklama: string | null): string | null {
  const parcalar = aciklamaBloklari(aciklama).icerik.join(' ').split(/(?=(?:^|\s)\d+ (?:adet|çift|set) )/).filter((p) => p.trim())
  const adlar = parcalar.map((p) => (/çelik/i.test(p) ? 'Paslanmaz Çelik' : /pirinç/i.test(p) ? 'Kaplama Pirinç' : null))
  if (adlar.length === 0 || adlar.some((a) => !a)) return null
  return [...new Set(adlar)].join('/')
}

const MALZEME: Record<string, string> = {
  stainless_steel: '316L Paslanmaz Çelik',
  plated_brass: 'Kaplama Pirinç',
  beaded: 'Boncuk/Doğal Taş',
}

const MALZEME_VURGUSU: Record<string, string> = {
  stainless_steel: 'Malzemesi 316L paslanmaz çelik',
  plated_brass: 'Malzemesi kaplama pirinç',
  beaded: 'Malzemesi boncuk ve doğal taş',
}

/**
 * Vitrin adındaki kelimesi fotoğrafla tutmayan dört ürün: NBKP007 şimşek, NBKP063
 * V biçimli, NBB019 düz zincirli, NBY017 sıra taşlı. O kelime adda durduğu sürece
 * vitrin adı ne beslemeye ne Google başlığına girer; ad panelden düzelince kural
 * kendiliğinden düşer.
 */
const ADI_BEKLEYEN: Record<string, RegExp> = { NBKP007: /Dal/, NBKP063: /Kalp/, NBB019: /Charm/, NBY017: /Kalp/ }
export const adiBekliyorMu = (u: Pick<BeslemeUrunu, 'trendyol_barcode' | 'display_title'>): boolean =>
  ADI_BEKLEYEN[urunKodu(u)]?.test(String(u.display_title ?? '')) ?? false

/** Aynı vitrin adı + aynı metal rengi: "erkek örgü zincir kolye|Gümüş Renk". */
const adAnahtari = (u: BeslemeUrunu) =>
  `${normalizeTitle(u.display_title)}|${urunMetalRengi({ gorunenAd: u.display_title, trendyolAdi: u.trendyol_title, renk: u.trendyol_color }) ?? ''}`

/**
 * Birkaç AYRI ürünün paylaştığı vitrin adları. Ad, kartın kapağına bakılarak bir
 * kez verilmiş ve ötekilere kopyalanmıştır (docs/isim-kampanyasi-v2-oneri.csv:
 * NBK037 "yassı örgü … teyit iyi olur" → 12 kolye); ötekiler için kanıt değildir,
 * başlığa kelime vermez. Ürüne panelden kendi adı verilince kelime gelir.
 */
function paylasilanAdlar(aile: Map<string, BeslemeUrunu[]>): Set<string> {
  const kodlar = new Map<string, Set<string>>()
  for (const [kod, uyeler] of aile) {
    for (const u of uyeler) {
      const a = adAnahtari(u)
      kodlar.set(a, (kodlar.get(a) ?? new Set()).add(kod))
    }
  }
  return new Set([...kodlar].filter(([, k]) => k.size > 1).map(([a]) => a))
}

type Secenek = { ad: 'Harf' | 'Renk' | 'Ölçü'; deger: string }
type Aday<T = BeslemeUrunu> = { u: T; secenekler: Secenek[] }
/** Aile kuralının okuduğu alanlar; ürün sayfası da aynı kuralı kullanır (urunAilesi). */
type AileUrunu = GroupableProduct &
  Pick<BeslemeUrunu, 'display_title' | 'trendyol_title' | 'trendyol_color' | 'variant_label'>

/** Ailenin gönderilecek üyeleri; tek üründe ya da ayrışmayan ailede seçeneksiz. */
export function aileUyeleri<T extends AileUrunu>(uyeler: T[]): Aday<T>[] {
  const sirali = [...uyeler].sort(compareForCover)
  if (sirali.length === 1) return [{ u: sirali[0], secenekler: [] }]
  const boyutlar: [Secenek['ad'], (u: T) => string | null][] = [
    ['Harf', harfi],
    ['Renk', renkDegeri],
    ['Ölçü', (u) => String(u.variant_label ?? '').trim() || null],
  ]
  // Yalnız üyeler arasında gerçekten değişen boyutlar seçenektir.
  const degisen = boyutlar.filter(([, al]) => new Set(sirali.map(al)).size > 1)
  const gorulen = new Set<string>()
  const ayrisan: Aday<T>[] = []
  for (const u of sirali) {
    const secenekler = degisen.map(([ad, al]) => ({ ad, deger: al(u) ?? '' }))
    const anahtar = JSON.stringify(secenekler)
    if (secenekler.length === 0 || secenekler.some((s) => !s.deger) || gorulen.has(anahtar)) continue
    gorulen.add(anahtar)
    ayrisan.push({ u, secenekler })
  }
  if (ayrisan.length > 1) return ayrisan
  return groupProducts(sirali).map((g) => ({ u: g.cover, secenekler: [] }))
}

/** Trendyol'da model kodu aynı olanlar tek ailedir; kod yoksa ürün tek başınadır. */
export function aileler(urunler: BeslemeUrunu[]): Map<string, BeslemeUrunu[]> {
  const m = new Map<string, BeslemeUrunu[]>()
  for (const u of urunler) {
    const kod = String(u.trendyol_model_code ?? '').trim() || u.id
    const kova = m.get(kod)
    if (kova) kova.push(u)
    else m.set(kod, [u])
  }
  return m
}

/** Barkod, büyük harf ve sondaki tire olmadan ("Nbgp001" → "NBGP001"). */
const urunKodu = (u: Pick<BeslemeUrunu, 'trendyol_barcode'>) =>
  String(u.trendyol_barcode ?? '').trim().toLocaleUpperCase('en').replace(/-+$/, '')

/**
 * Ürün ailesinin kimliği (en çok 50 karakter). Yapısal verideki productGroupID
 * de buradan okunmalı; iki yerde ayrı kimlik üretilmesin. "A-" öneki: aile kodu
 * çoğu zaman üyelerden birinin barkodu, iki kimlik karışmasın.
 */
export const aileKimligi = (modelKodu: string) => `A-${modelKodu}`.slice(0, 50)

const DEGISEN = { Renk: 'color', Ölçü: 'size', Harf: 'pattern' } as const
export type UrunAilesi = { kimlik: string; ad: string; degisen: (typeof DEGISEN)[Secenek['ad']][] }

/**
 * Ürün sayfasının yapısal verisindeki aile (isVariantOf): beslemenin
 * g:item_group_id değeriyle aynı kimlik, aynı üyelik kuralı. Beslemede tek başına
 * giden üründe null.
 */
export function urunAilesi(
  urun: Pick<OneriUrunu, 'id' | 'trendyol_model_code'>,
  hepsi: OneriUrunu[]
): UrunAilesi | null {
  const kod = String(urun.trendyol_model_code ?? '').trim()
  if (!kod) return null
  const uyeler = hepsi
    .filter((u) => String(u.trendyol_model_code ?? '').trim() === kod)
    .map((u) => ({ ...u, display_title: u.override_title ?? u.trendyol_title }))
  if (uyeler.length < 2) return null
  const secilen = aileUyeleri(uyeler)
  const bu = secilen.find((a) => a.u.id === urun.id)
  if (!bu || bu.secenekler.length === 0) return null
  const kapak = secilen[0].u
  return {
    kimlik: aileKimligi(kod),
    ad: aramaBasligi({
      gorunenAd: kapak.display_title,
      trendyolAdi: kapak.trendyol_title,
      malzeme: kapak.material_type,
      cinsiyet: kapak.gender,
      renk: kapak.trendyol_color,
    }).aileAdi,
    degisen: bu.secenekler.map((s) => DEGISEN[s.ad]),
  }
}

/** Yapay zekâ kareleri çıkar, varsa yakın çekimler başa gelir. Başka fotoğrafı yoksa ürün görselsiz kalmaz. */
function gorselSirasi(u: BeslemeUrunu, liste: BeslemeGorselleri): string[] {
  const sira = gercekFotograflar(u.display_images, liste.haric)
  const kareler = liste.kareler[String(u.trendyol_barcode ?? '').trim().toLocaleUpperCase('en')] ?? []
  return sira.length > 0 ? [...kareler, ...sira] : sira
}

function kalem(
  a: Aday & { b: AramaBasligi; aileKodu: string; aileBasligi: string },
  indirim: BeslemeIndirimi,
  gorselListesi: BeslemeGorselleri
): Alan[] | null {
  const { u, secenekler, b } = a
  const gorseller = gorselSirasi(u, gorselListesi)
  const liste = Number(u.display_price) || 0
  if (!u.slug || gorseller.length === 0 || liste <= 0) return null

  const indirimli = indirim ? yuzdeIndirimli(liste, indirim.oran) : null
  const barkod = String(u.trendyol_barcode ?? '').trim()
  const set = b.tur === 'Takı Seti'
  const harf = harfi(u)
  const beden = String(u.variant_label ?? '').trim() || null
  const renk = renkDegeri(u)
  // Sette parçalar farklı malzemeden; tek etiket (NBSET01 "kaplama pirinç") yanıltır.
  const malzeme = set ? setMalzemesi(u.trendyol_description) : (MALZEME[String(u.material_type ?? '')] ?? null)
  const metin = `${u.trendyol_title} ${u.trendyol_description}`
  const olcu = set ? null : urunOlcusu({ trendyol_title: u.trendyol_title, trendyol_description: u.trendyol_description })
  const kolyeBoyu = olcu && anaTur(u.trendyol_category) === 'Kolye' && olcu.endsWith('cm') ? olcu : null
  const parca = set ? setParcaSayisi(u.trendyol_description) : null
  const ayarli = /Ayarlanabilir modeldir/i.test(metin)
  const uzatmali = !set && /uzatma zinciri/i.test(metin)
  const civi = !set && gumusCiviliMi(metin)

  const x: Alan[] = []
  const ekle = (ad: string, deger: string | null | undefined) => {
    const d = String(deger ?? '').trim()
    if (d) x.push([ad, d])
  }

  ekle('g:id', barkod || u.slug.slice(-50))
  ekle('g:title', b.baslik)
  ekle(
    'g:description',
    beslemeAciklamasi({
      govde: b.govde,
      renk,
      malzeme: u.material_type,
      aciklama: u.trendyol_description,
      panelAciklamasi: u.override_description,
      harf,
      beden,
    })
  )
  ekle('g:link', `${SITE_URL}/urun/${u.slug}`)
  ekle('g:image_link', gorseller[0])
  for (const g of gorseller.slice(1, 1 + (gorselListesi.ekSiniri ?? 10))) ekle('g:additional_image_link', g)
  ekle('g:video_link', gorselListesi.videolar?.[barkod.toLocaleUpperCase('en')])
  ekle('g:availability', (Number(u.trendyol_stock) || 0) > 0 ? 'in_stock' : 'out_of_stock')
  ekle('g:price', `${liste.toFixed(2)} TRY`)
  if (indirim && indirimli && indirimli < liste) {
    ekle('g:sale_price', `${indirimli.toFixed(2)} TRY`)
    ekle('g:sale_price_effective_date', indirim.aralik)
  }
  ekle('g:condition', 'new')
  ekle('g:brand', ORG_NAME)
  if (URUN_KODU_GONDERILSIN && barkod) ekle('g:mpn', urunKodu(u))
  else ekle('g:identifier_exists', 'no')
  ekle('g:google_product_category', GOOGLE_KATEGORI[anaTur(u.trendyol_category)] ?? VARSAYILAN_KATEGORI)
  ekle('g:product_type', urunTipi(u, b.tur))

  if (secenekler.length > 0) {
    ekle('g:item_group_id', aileKimligi(a.aileKodu))
    ekle('g:item_group_title', a.aileBasligi)
    for (const s of secenekler) x.push(['g:variant_option', [['g:name', s.ad], ['g:value', s.deger]]])
  }
  ekle('g:color', renk)
  ekle('g:age_group', 'adult')
  ekle('g:gender', { men: 'male', women: 'female', unisex: 'unisex' }[String(u.gender ?? '')])
  ekle('g:material', malzeme)
  ekle('g:size', beden)
  // Harf bir desen gibi bildirilir: variant_option'ı okumayan kanallar (Pinterest, Meta) da ayırsın.
  if (harf) ekle('g:pattern', `${harf} harfi`)
  if (kolyeBoyu) ekle('g:product_length', kolyeBoyu.replace(',', '.'))

  // Öne çıkanlar yalnız ürünün kendisi; Google en az iki satır istiyor.
  const vurgular = [
    !set ? (MALZEME_VURGUSU[String(u.material_type ?? '')] ?? '') : '',
    parca ? `${parca} parça takı seti` : '',
    kolyeBoyu ? `Zincir uzunluğu ${kolyeBoyu}` : '',
    ayarli ? 'Ölçüsü parmağa göre ayarlanabilir' : '',
    uzatmali ? 'Uzatma zinciriyle uzunluğu ayarlanabilir' : '',
    civi ? 'Çivisi 925 ayar gümüş' : '',
    // "gönderilir" yazılmaz: Google bu alanda teslimat cümlesi istemiyor.
    set ? 'Her parça kendi hediye kutusunda' : 'Hediye kutusuyla gelir',
  ].filter(Boolean)
  if (vurgular.length > 1) for (const v of vurgular) ekle('g:product_highlight', v)

  // Başka alanda yazan bilgi (renk, malzeme) burada tekrarlanmaz.
  const ayrintilar: [string, string | null][] = [
    ['Harf', harf],
    ['Yüzük ölçüsü', beden],
    ['Zincir uzunluğu', kolyeBoyu],
    ['Ölçü', !kolyeBoyu ? olcu : null],
    ['Ayarlanabilir', ayarli || uzatmali ? 'Evet' : null],
    ['Küpe çivisi', civi ? '925 ayar gümüş' : null],
    ['Parça sayısı', parca],
  ]
  for (const [ad, deger] of ayrintilar) {
    if (!deger) continue
    x.push(['g:product_detail', [['g:section_name', 'Ürün bilgileri'], ['g:attribute_name', ad], ['g:attribute_value', deger]]])
  }

  // Kargo her siparişte ücretsiz; süreler iş günü (lib/shipping.ts tek kaynak).
  x.push(['g:shipping', [
    ['g:country', 'TR'],
    ['g:price', '0.00 TRY'],
    ['g:min_handling_time', String(HAZIRLIK_IS_GUNU.min)],
    ['g:max_handling_time', String(HAZIRLIK_IS_GUNU.max)],
    ['g:min_transit_time', String(TASIMA_IS_GUNU.min)],
    ['g:max_transit_time', String(TASIMA_IS_GUNU.max)],
  ]])
  return x
}

export function beslemeKalemleri(
  urunler: BeslemeUrunu[],
  indirim: BeslemeIndirimi,
  gorselListesi: BeslemeGorselleri = GORSEL_LISTESI_YOK
): Alan[][] {
  const aile = aileler(urunler)
  const paylasilan = paylasilanAdlar(aile)
  const adaylar = [...aile].flatMap(([aileKodu, uyeler]) => {
    const secilen = aileUyeleri(uyeler).map((a) => ({
      ...a,
      aileKodu,
      b: aramaBasligi({
        gorunenAd: adiBekliyorMu(a.u) || paylasilan.has(adAnahtari(a.u)) ? null : a.u.display_title,
        trendyolAdi: a.u.trendyol_title,
        malzeme: a.u.material_type,
        cinsiyet: a.u.gender,
        renk: a.u.trendyol_color,
        olcu: urunOlcusu({ trendyol_title: a.u.trendyol_title, trendyol_description: a.u.trendyol_description }),
        beden: a.u.variant_label,
        harf: harfi(a.u),
      }),
    }))
    return secilen.map((a) => ({ ...a, aileBasligi: secilen[0].b.aileAdi }))
  })

  // Adı aynı kalan ayrı ürünler (12 örgü zincir erkek kolye) model koduyla ayrılır.
  // En sonda "Hediye Kutulu": her ürün kutusunda gider ve söz aramada yazılıyor;
  // ürünü anlatan kelimelerin önüne geçmesin diye sığarsa sona eklenir (24 Ara 2026).
  const sayi = new Map<string, number>()
  for (const a of adaylar) sayi.set(a.b.baslik, (sayi.get(a.b.baslik) ?? 0) + 1)
  return adaylar
    .map((a) => {
      const kod = (sayi.get(a.b.baslik) ?? 0) < 2 ? '' : urunKodu(a.u)
      const paket = a.b.tur === 'Takı Seti' ? '' : 'Hediye Kutulu'
      return { ...a, b: { ...a.b, baslik: sinirda([a.b.baslik, kod && `Model ${kod}`, paket]) } }
    })
    .map((a) => kalem(a, indirim, gorselListesi))
    .filter((k): k is Alan[] => k !== null)
}

/** XML'de özel anlamı olan harfler. Rehber akışı da bunu kullanır (lib/blog/rss). */
export const kacir = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

function yaz(alanlar: Alan[], girinti: string): string {
  return alanlar
    .map(([ad, deger]) =>
      typeof deger === 'string'
        ? `${girinti}<${ad}>${kacir(deger)}</${ad}>\n`
        : `${girinti}<${ad}>\n${yaz(deger, `${girinti}  `)}${girinti}</${ad}>\n`
    )
    .join('')
}

export function beslemeXml(kalemler: Alan[][]): string {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n' +
    '<channel>\n' +
    `  <title>${kacir(ORG_NAME)}</title>\n` +
    `  <link>${kacir(SITE_URL)}</link>\n` +
    '  <description>NB Steelora ürün beslemesi — çelik ve bijuteri takı.</description>\n' +
    kalemler.map((k) => `  <item>\n${yaz(k, '    ')}  </item>\n`).join('') +
    '</channel>\n</rss>\n'
  )
}
