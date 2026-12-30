/**
 * Arama başlığı — ürün beslemesi (g:title) için tek kaynak (22 Ara 2026).
 *
 * NEDEN: beslemeye trendyol_title olduğu gibi gidiyordu. 303 kalemde ölçülen:
 *   · 115 başlık renk ya da malzemeyle başlıyor ("316L Çelik Gold Renk Zincir …"),
 *     ürünün ne olduğu en sonda; Google aramada çoğu zaman yalnız ilk 70
 *     karakteri gösteriyor (support.google.com/merchants/answer/6324415).
 *   · 23 kalp ürününün başlığında "kalp" yok: Trendyol adından düşmüş, vitrin
 *     adında duruyor ("Bombeli Kalp Küpe" ↔ "Gold Renk Bomba Model Kadın Çivi Küpe").
 *   · 12 başlıkta kanıtlanamayan sıfat var (Şık, Zarif, Modern, Luxury…).
 *   · 10 başlık 22 üründe birebir aynı.
 *
 * KURULUŞ: "{özellik} {cinsiyet} {çelik} {tür}, {renk}, {malzeme}, {ölçü}"
 *   "Yıldız Figürlü Sallantılı Zirkon Taşlı Kadın Çelik Y Kolye, Gold Renk,
 *    316L Paslanmaz Çelik, 45 cm"
 *
 * KURALLAR
 *   · Yalnız veride yazan bilgi: Trendyol adı + vitrin adı + ürün alanları.
 *     Malzeme beyanı ADDAN DEĞİL material_type'tan gelir (kaplama pirinç üründe
 *     "çelik", "altın kaplama" ya da "gold kaplama" geçemez).
 *   · Vitrin adındaki tasarım kelimesi (kalp, yonca, yaprak…) Trendyol adında
 *     yoksa eklenir. İki adın rengi çelişiyorsa ekleme yapılmaz.
 *   · Renk "Gold Renk / Gümüş Renk": maden değil renk beyanı.
 *   · Sayfadaki H1 değişmez; müşteri yine vitrin adını görür.
 */

import { paketsizAd } from './paketsizAd'

export type BaslikGirdisi = {
  /** Vitrin adı (display_title). */
  gorunenAd?: string | null
  /** Trendyol adı (trendyol_title). */
  trendyolAdi?: string | null
  /** material_type */
  malzeme?: string | null
  /** gender: women | men | unisex */
  cinsiyet?: string | null
  /** trendyol_color — harf ürününde harfi taşır. */
  renk?: string | null
  /** "45 cm" (lib/catalog/olculer urunOlcusu) */
  olcu?: string | null
  /** Yüzük ölçüsü (variant_label) */
  beden?: string | null
  /** Harf ürününün harfi */
  harf?: string | null
}

export type AramaBasligi = {
  /** Beslemeye giden tam başlık. */
  baslik: string
  /** Renk, malzeme ve ölçü eklenmemiş gövde — açıklamanın ilk cümlesi. */
  govde: string
  /** Harfi ve taş/mine rengi de olmayan gövde — varyantların ortak adı (item_group_title). */
  aileAdi: string
  /** Ürün türü: "Charm Bileklik", "Y Kolye", "Göbek Piercing"… */
  tur: string
  /** Başlığın parçaları — sayfa başlığı aynı kelimeleri daha kısa dizer (lib/seo/urunBasligi). */
  parcalar: BaslikParcalari
}

export type BaslikParcalari = {
  harf: string
  ozellik: string
  cinsiyet: string
  /** "Çelik" ya da boş. */
  celik: string
  tur: string
  /** Türden sonra gelen ayrı parça: "Yüzüklü El Zinciri". */
  ek: string
  renk: string
  malzeme: string
  civi: string
  olcu: string
  beden: string
}

export type MetalRengi = 'Gold Renk' | 'Gümüş Renk'

const kucuk = (s: string) => s.toLocaleLowerCase('tr')
const topla = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Türkçe harflerde \b çalışmaz; kelime sınırı elle kurulur. */
const kelime = (desen: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${desen})(?![\\p{L}\\p{N}])`, 'gu')

/** "Gold Renk", "Altın Renk", "Silver", "Gold Kaplama"… ("925 Ayar Gümüş Çivi" renk değildir.) */
const ALTIN = kelime('(?:Gold|Altın)(?:\\s+Renk(?:li)?)?(?:\\s+Kaplama)?')
const GUMUS = kelime('Silver(?:\\s+Renk(?:li)?)?|(?<!Ayar\\s)Gümüş(?:\\s+Renk(?:li)?)?(?!\\s+Çivi)')
const MALZEME = kelime('316L|Paslanmaz|Çelik|Kaplama|Pirinç')
const CINSIYET = kelime('Kadın|Erkek')
const OLCU = kelime('\\d{1,3}(?:[.,]\\d)?\\s?(?:cm|mm)')
/** Kanıtlanamayan ya da boş kelimeler (docs/marka-sesi.md) ve Trendyol dolguları. */
const DOLGU = kelime('Şık|Zarif|Luxury|Lüks|Modern|Romantik|VIP|Premium|Couple|Model|Tasarımlı|Tasarım|Kombin')

/** Yalnız .test/.replace için; "g" yok ki arama konumu taşınmasın. */
const CHARM = /(?<!\p{L})Charm(?!\p{L})/u
const Y_MODEL = /(?<!\p{L})Y(?!\p{L})/u

const DUZELT: [RegExp, string][] = [
  [/[’´`]/g, "'"],
  [/\s*&\s*/g, ' ve '],
  [/[()]/g, ' '],
  [/Ayarlanbilir/g, 'Ayarlanabilir'],
  [/Yusufcuk/g, 'Yusufçuk'],
  [/Makinası/g, 'Makinesi'],
  // "Bomba model" tedarikçi sözü; ürün "Bombeli" diye anlatılıyor (NBKP044).
  [/(?<!\p{L})Bomba\s+/gu, ''],
  // İncinin gerçek olduğuna dair belge yok; mevzuatta inci kıymetli taş sayılıyor.
  [/İnci(?:li)?(?:\s+Detay(?:lı)?)?(?!\p{L})(?!\s+Görünümlü)/gu, 'İnci Görünümlü'],
  [/(\d)(cm|mm)(?!\p{L})/gu, '$1 $2'],
  // "Siyah Renk" → "Siyah"; "Pembe Renk Detaylı" ve "Karışık Renk Mineli" kalır.
  [/(Siyah|Beyaz)\s+Renk(?!li|\s+Detay)/g, '$1'],
]

/** Ek almadan kalan kelimeler, silinen "Model/Tasarım"dan sonra havada kalıyordu. */
const EK_TAMAMLA: [RegExp, string][] = [
  [kelime('Taş\\s+Detaylı|Taş\\s+Detay'), 'Taşlı'],
  [kelime('Taş(?!\\s+(?:Ortalı|Taş))'), 'Taşlı'],
  [kelime('Detay'), 'Detaylı'],
  [kelime('Figür'), 'Figürlü'],
  [kelime('Sallantı'), 'Sallantılı'],
]

/** En özel tür önce; ad temizlendikten sonra aranır. */
const TURLER: [RegExp, string][] = [
  [kelime('Göbek\\s+Piercing'), 'Göbek Piercing'],
  [kelime('Tragus\\s+Küpe'), 'Tragus Piercing Küpe'],
  [kelime('Piercing'), 'Piercing'],
  [kelime('Çivi\\s+Küpe\\s+Seti'), 'Çivi Küpe Seti'],
  [kelime('Küpe\\s+Seti'), 'Küpe Seti'],
  [kelime('Kıkırdak\\s+Küpe'), 'Kıkırdak Küpe'],
  [kelime('Çivi\\s+Küpe'), 'Çivi Küpe'],
  [kelime('Halka\\s+Küpe'), 'Halka Küpe'],
  [kelime('Harf\\s+Küpe'), 'Harf Küpe'],
  [kelime('Küpe'), 'Küpe'],
  [kelime('Harf\\s+Kolye'), 'Harf Kolye'],
  [kelime('Y\\s+Kolye'), 'Y Kolye'],
  [kelime('Kolye'), 'Kolye'],
  [kelime('Halhal(?:\\s+Ayak\\s+Bilekliği)?'), 'Halhal Ayak Bilekliği'],
  [kelime('Kelepçe\\s+Bileklik|Kelepçe'), 'Kelepçe Bileklik'],
  [kelime('Pazu\\s+Bileklik'), 'Pazu Bileklik'],
  [kelime('Şahmeran(?:\\s+Bileklik)?'), 'Şahmeran Bileklik'],
  [kelime('Charm\\s+Bileklik'), 'Charm Bileklik'],
  [kelime('Bilezik'), 'Bilezik'],
  [kelime('Bileklik'), 'Bileklik'],
  [kelime('Yüzük\\s+Seti'), 'Yüzük Seti'],
  [kelime('Yüzük'), 'Yüzük'],
]

const RENK_KELIMELERI = [
  'siyah', 'beyaz', 'pembe', 'mor', 'mavi', 'yeşil', 'krem', 'kırmızı', 'bordo', 'turuncu', 'turkuaz', 'lacivert', 'mint',
]
/** Vitrin adından hiç eklenmeyenler: tür, maden ve renk grubu kelimeleri. */
const EKLENMEZ = new Set([
  'kolye', 'küpe', 'bileklik', 'bilezik', 'kelepçe', 'yüzük', 'halhal', 'piercing', 'tragus', 'göbek', 'kıkırdak',
  'şahmeran', 'set', 'seti', 'harf', 'gold', 'silver', 'gümüş', 'altın', 'renk', 'çelik', '316l', 'kaplama', 'erkek',
  'kadın', 've', 'tektaş', 'çivi', 'sarılan',
])
/** Tek başına anlamsız; yalnız eklenen bir kelimenin hemen ardından gelirse alınır ("Kalp Formlu", "Çift Sıra"). */
const ZAYIF = new Set(['sıra', 'formlu', 'form', 'taşlı', 'taş', 'renkli', 'işlemeli', 'kabartma', 'yuvarlak', 'zirkon'])
/** Aynı kelimenin ekli hâli: "Boncuğu" ↔ "Boncuklu", "İmzası" ↔ "İmza", "Kartı" ↔ "Kart"; rakamla yazılanı. */
const AYNI: Record<string, string> = {
  üçlü: 'üç', "3'lü": 'üç', ikili: 'iki', "2'li": 'iki', '2': 'iki', '3': 'üç', '4': 'dört', '7': 'yedi', oversize: 'büyük',
}
const kok = (k: string) => {
  const a = kucuk(k)
  if (AYNI[a]) return AYNI[a]
  const s = a
    .replace(/ğ(ı|u|i|ü)$/, 'k')
    .replace(/(lı|li|lu|lü|sı|si|su|sü)$/, '')
    .replace(/(?<=\p{L}{3}[bcçdfghjklmnprsştvyz])[ıiuü]$/u, '')
  return s.length >= 3 ? s : a
}
const kelimeler = (s: string) => topla(s).split(' ').filter(Boolean)

function duzelt(ad: string | null | undefined): string {
  let s = ` ${paketsizAd(ad)} `
  for (const [d, y] of DUZELT) s = s.replace(d, y)
  return topla(s)
}

/**
 * Addaki AÇIK metal rengi. Trendyol "Renk" alanı 5 üründe adla ve fotoğrafla
 * çelişiyor (NBK069, NBP003, NBP004, NBP006, NBB136); addaki beyan kazanır.
 */
export function addakiMetalRengi(ad: string | null | undefined): MetalRengi | null {
  const s = duzelt(ad)
  const altin = s.search(ALTIN)
  const gumus = s.search(GUMUS)
  if (altin >= 0 && gumus >= 0) return null // iki renkli: karar verilmez
  if (altin >= 0) return 'Gold Renk'
  if (gumus >= 0) return 'Gümüş Renk'
  return null
}

/** Trendyol "Renk" alanı → metal rengi; başka renk ya da harf ise null. */
export function alandakiMetalRengi(renk: string | null | undefined): MetalRengi | null {
  const r = kucuk(String(renk ?? '').trim())
  if (r === 'altın' || r === 'gold') return 'Gold Renk'
  if (r === 'gümüş' || r === 'silver') return 'Gümüş Renk'
  return null
}

/**
 * Ürünün metal rengi — başlık, açıklama, yapısal veri ve besleme için TEK SIRA
 * (31 Ara 2026). Mağaza adında açıkça yazan renk kazanır: o ad fotoğrafla
 * denetlendi. NBKP088 altın rengi olduğu hâlde Trendyol'un "Renk" alanı "Gümüş";
 * adı "— Altın Rengi" derken Google'a "Gümüş Renk" gidiyordu.
 */
export function urunMetalRengi(u: {
  gorunenAd?: string | null
  trendyolAdi?: string | null
  renk?: string | null
}): MetalRengi | null {
  return addakiMetalRengi(u.gorunenAd) ?? addakiMetalRengi(u.trendyolAdi) ?? alandakiMetalRengi(u.renk)
}

/** Trendyol "Renk" alanındaki taş/mine/boncuk rengi ("Bordo"); maden rengi, harf ve boşta null. */
export function digerRenk(renk: string | null | undefined): string | null {
  const r = String(renk ?? '').trim()
  if (r.length <= 2 || alandakiMetalRengi(r)) return null
  return r.charAt(0).toLocaleUpperCase('tr') + r.slice(1)
}

/** "Kalın Kadın Küpe" yanlış okunur; sondaki boyut sıfatı cinsiyetten sonraya geçer: "Kadın Kalın Halka Küpe". */
const SONDAKI_BOYUT = /(?:^|\s)((?:(?:Büyük|Küçük|Orta)\s+Boy|Kalın|İnce|Büyük|Küçük|Uzun|Düz)(?:\s+(?:Kalın|İnce|Büyük|Küçük|Uzun|Düz))*)$/u

/**
 * Ayırt eden kelime başa: "Zirkon Taşlı Kelebek Figürlü" → "Kelebek Figürlü Zirkon
 * Taşlı" (telefonda başlığın ilk iki satırı okunur; "Zirkon Taşlı" 80 üründe ortak).
 * İsimle bitende ("Zirkon Taşlı Kalp") sıra bozulmaz.
 */
const GENEL_BAS = /^((?:(?:Zirkon|Kristal)\s+Taşlı|Sallantılı)(?:\s+(?:(?:Zirkon|Kristal)\s+Taşlı|Sallantılı))*)\s+(.*\p{L}l[ıiuü])$/u

/** Gümüş olan yalnız çivisi; başlığın başında durursa küpe gümüş sanılır, sona yazılır. */
const GUMUS_CIVI = /925 Ayar Gümüş Çivi(?:li)?/g

type Parca = { ozellik: string; tur: string; sonra: string }

/** Adı özellik + tür + türden sonra gelen olarak ayırır; renk, malzeme, ölçü ve dolgu atılmıştır. */
function ayir(ad: string): Parca {
  let s = ad
  for (const d of [ALTIN, GUMUS, MALZEME, CINSIYET, OLCU, DOLGU]) s = s.replace(d, ' ')
  s = topla(s)
  for (const [d, y] of EK_TAMAMLA) s = s.replace(d, y)
  // Aramada tek kalıp olarak yazılan türler: "charm bileklik", "y kolye".
  if (CHARM.test(s) && /Bileklik/.test(s) && !/Kelepçe|Şahmeran|Pazu/.test(s)) {
    s = topla(s.replace(CHARM, ' ')).replace(/Bileklik/, 'Charm Bileklik')
  }
  if (Y_MODEL.test(s) && /Kolye/.test(s)) s = topla(s.replace(Y_MODEL, ' ')).replace(/Kolye/, 'Y Kolye')
  for (const [d, tur] of TURLER) {
    d.lastIndex = 0
    const m = d.exec(s)
    if (!m) continue
    return { ozellik: topla(s.slice(0, m.index)), tur, sonra: topla(s.slice(m.index + m[0].length)) }
  }
  return { ozellik: s, tur: '', sonra: '' }
}

const tekrarsiz = (s: string) => {
  const gorulen = new Set<string>()
  return kelimeler(s)
    .filter((k) => {
      const a = kucuk(k)
      if (a === 've') return true
      if (gorulen.has(a)) return false
      gorulen.add(a)
      return true
    })
    .join(' ')
}

const renkleri = (s: string) => kelimeler(s).map(kucuk).filter((k) => RENK_KELIMELERI.includes(k))

/**
 * Trendyol özelliğine vitrin adındaki eksik tasarım kelimelerini ekler.
 * `hamTy`: özelliğin baştaki "Zincir" atılmadan önceki hâli — atılan kelime
 * vitrin adından geri gelmesin.
 */
function ozellikBirlestir(ty: string, hamTy: string, vitrin: string, alanRengi: string | null): string {
  if (!vitrin) return ty
  // Vitrin adı figürü düzeltiyorsa Trendyol'daki yanlış figür yazılmaz (NBGP004: fotoğraftaki yusufçuk).
  if (/Yusufçuk/.test(vitrin)) ty = topla(ty.replace(kelime('Kelebek(?:\\s+Figürlü)?'), ' '))
  const tyRenk = renkleri(ty)
  const vRenk = renkleri(vitrin)
  // Renk çelişkisi: iki addan biri yanlış; hangisi olduğu bilinmeden ekleme yapılmaz.
  if (tyRenk.length > 0 && vRenk.length > 0 && !vRenk.some((r) => tyRenk.includes(r))) return ty

  const tyKok = new Set(kelimeler(hamTy).map(kok))
  const vKelime = kelimeler(vitrin).filter((k) => !renkleri(k).length)
  const ek: string[] = []
  vKelime.forEach((k, i) => {
    if (tyKok.has(kok(k)) || EKLENMEZ.has(kucuk(k))) return
    // "Çift Halka", "Sarılan Çift": tek başına eklenince "Çift Kadın Küpe" okunuyor.
    if (kucuk(k) === 'çift' && kucuk(vKelime[i + 1] ?? '') !== 'sıra') return
    if (ZAYIF.has(kucuk(k)) && (i === 0 || ek[ek.length - 1] !== vKelime[i - 1])) return
    ek.push(k)
  })
  // Vitrindeki renk yalnız Trendyol "Renk" alanı da aynısını söylüyorsa eklenir.
  const renk = vRenk.find((r) => r === kucuk(alanRengi ?? '') && !tyRenk.includes(r))
  const bas = renk ? renk.charAt(0).toLocaleUpperCase('tr') + renk.slice(1) : ''
  if (ek.length === 0) return topla(`${bas} ${ty}`)
  if (ty === 'Zincir') return `${ek.join(' ')} Zincir`

  // Vitrin adı Trendyol'daki bütün anlamlı kelimeleri zaten taşıyorsa onun sırası daha doğal.
  const vKok = new Set(vKelime.map(kok))
  const kapsiyor = kelimeler(ty).every((k) => vKok.has(kok(k)) || /^(Detaylı|Figürlü|Temalı)$/.test(k))
  return topla(kapsiyor ? `${bas} ${vKelime.filter((k) => !EKLENMEZ.has(kucuk(k))).join(' ')}` : `${bas} ${ty} ${ek.join(' ')}`)
}

const SAYILAR: Record<string, string> = { iki: '2', üç: '3', dört: '4', beş: '5' }

/** Set açıklamasındaki "üç parça" → "3". Yazmıyorsa null. */
export function setParcaSayisi(aciklama: string | null | undefined): string | null {
  const m = kucuk(String(aciklama ?? '')).match(/(?<!\p{L})(iki|üç|dört|beş|\d)\s+parça/u)
  return m ? (SAYILAR[m[1]] ?? m[1]) : null
}

const CINSIYET_ADI: Record<string, string> = { women: 'Kadın', men: 'Erkek' }
const MALZEME_ADI: Record<string, string> = {
  stainless_steel: '316L Paslanmaz Çelik',
  plated_brass: 'Kaplama Pirinç',
}

/** Virgüllü parçaları sınırı aşmadan ekler; kelime ortasından kesmez. */
export function sinirda(parcalar: (string | null | undefined)[], sinir = 150): string {
  let s = ''
  for (const p of parcalar) {
    if (!p) continue
    const yeni = s ? `${s}, ${p}` : p
    if (yeni.length > sinir) break
    s = yeni
  }
  return s
}

const BOS_PARCALAR: BaslikParcalari = {
  harf: '',
  ozellik: '',
  cinsiyet: '',
  celik: '',
  tur: '',
  ek: '',
  renk: '',
  malzeme: '',
  civi: '',
  olcu: '',
  beden: '',
}

/** "{harf} {özellik} {cinsiyet} {çelik} {tür}" — parçaların cümle sırası tek yerde. */
export function govdeKur(p: BaslikParcalari): string {
  const boyut = p.cinsiyet ? p.ozellik.match(SONDAKI_BOYUT) : null
  const bas = boyut ? p.ozellik.slice(0, boyut.index) : p.ozellik
  return topla(`${p.harf} ${bas} ${p.cinsiyet} ${boyut ? boyut[1] : ''} ${p.celik} ${p.tur}`)
}

/** Trendyol adının başındaki "S Harfli": harf ayrıca eklendiği için iki kez yazılmasın (23 Ara 2026). */
const BASTAKI_HARF = /^\p{Lu}\s+Harfli\s+/u

export function aramaBasligi(u: BaslikGirdisi): AramaBasligi {
  const tamAd = duzelt(u.trendyolAdi) || duzelt(u.gorunenAd)
  const ty = u.harf ? tamAd.replace(BASTAKI_HARF, '') : tamAd
  const vitrin = duzelt(u.gorunenAd).replace(/\s+[—–-]\s+.*$|\s*·.*$/u, '')
  const metal = urunMetalRengi({ gorunenAd: u.gorunenAd, trendyolAdi: ty, renk: u.renk })
  const diger = digerRenk(u.renk)
  const malzeme = MALZEME_ADI[String(u.malzeme ?? '')] ?? null
  const cins = CINSIYET_ADI[String(u.cinsiyet ?? '')] ?? ''

  // Hediye seti: parçaların adı korunur, "takı seti" başa gelir.
  if (/Hediye Seti$/.test(ty)) {
    const set = topla(ty.replace(/Hediye Seti$/, '').replace(ALTIN, ' ').replace(GUMUS, ' ')).replace(/\s+,/g, ',')
    const govde = `${topla(`${cins} Takı Seti`)}: ${set}`
    return {
      govde,
      aileAdi: govde,
      tur: 'Takı Seti',
      baslik: sinirda([govde, metal, 'Hediye Seti']),
      parcalar: { ...BOS_PARCALAR, ozellik: set, cinsiyet: cins, tur: 'Takı Seti', renk: metal ?? '' },
    }
  }

  const civi = ty.match(GUMUS_CIVI) ? 'Çivisi 925 Ayar Gümüş' : null
  const t = ayir(topla(ty.replace(GUMUS_CIVI, ' ')))
  const v = ayir(vitrin)
  // Türden sonra kalan: renk ("Küpe Kırmızı") → renk parçası; "Yüzüklü El Zinciri" →
  // ayrı parça; gerisi ("Ayetel Kürsi Yazılı") özelliğin başına döner.
  const sonraRenk = renkleri(t.sonra).length === kelimeler(t.sonra).length ? t.sonra : ''
  const elZinciri = /El Zinciri/.test(t.sonra) ? t.sonra : ''
  const ham = topla(`${sonraRenk || elZinciri ? '' : t.sonra} ${t.ozellik}`)
  // "Zincir Mavi Mineli …": "gold renk zincir" beyanının artığı.
  const sade = ham.replace(/^Zincir\s+(?=(?:Mavi|Mor|Pembe|Mineli|Mix|Karışık|Zirkon|Sallantılı|Atatürk)(?!\p{L}))/u, '')
  const ozellik = tekrarsiz(ozellikBirlestir(sade, ham, v.ozellik, diger)).replace(GENEL_BAS, '$2 $1')

  const celik = u.malzeme === 'stainless_steel' ? 'Çelik' : ''
  // Vitrin adı daha özel bir tür söylüyorsa o kullanılır ("Bileklik" ↔ "Charm Bileklik").
  const tur = v.tur !== t.tur && v.tur.endsWith(` ${t.tur}`) ? v.tur : t.tur || v.tur
  // Piercing cinsiyetsiz bir ürün; Trendyol adında yazmıyorsa başlığa eklenmez.
  const cinsiyet = /Piercing/.test(tur) && !CINSIYET.test(ty) ? '' : cins
  CINSIYET.lastIndex = 0
  const tasRengi = diger && !kucuk(ozellik).includes(kucuk(diger)) ? diger : ''
  const p: BaslikParcalari = {
    harf: u.harf ? `${u.harf} Harfli` : '',
    ozellik,
    cinsiyet,
    celik,
    tur,
    ek: elZinciri,
    renk: [tasRengi || sonraRenk, metal].filter(Boolean).join(' ve '),
    malzeme: malzeme ?? '',
    civi: civi ?? '',
    olcu: u.olcu ?? '',
    beden: u.beden && /Yüzük/.test(tur) ? `Ölçü ${u.beden}` : '',
  }
  const govde = govdeKur(p)
  // "Beyaz ve İnci Görünümlü" → "İnci Görünümlü": renk çıkınca "ve" başta kalmasın.
  const renksiz = kelimeler(ozellik).filter((k) => !renkleri(k).length).join(' ')
  const aileAdi = govdeKur({ ...p, harf: '', ozellik: renksiz.replace(/^ve\s+|\s+ve$/g, '') })

  return {
    govde,
    aileAdi,
    tur,
    baslik: sinirda([govde, p.ek, p.renk, p.malzeme, p.civi, p.olcu, p.beden]),
    parcalar: p,
  }
}
