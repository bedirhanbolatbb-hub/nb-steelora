import { aramaNormalize, ekliHali, kelimeEslesir, yazimFarki } from './aramaMetni'
import type { ListingCard } from './listing'
import { paketsizAd } from './paketsizAd'
import { renkGrubu } from './renk'
import { adHarfi, getGroupKey, groupProducts, type GroupableProduct, type ProductGroup } from './variants'

/**
 * Site içi arama motoru (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR (21 Ara denetimi, 411 ürün, 150 etiketli sorgu): 52 sorgu
 * başarısızdı. "altın kolye" 1 ürün buluyordu (renk süzgecinde 183 altın renkli
 * kart var), "paslanmaz çelik" 2 ürün (168 kart), "NBB117" ve "yüzüğü" 0.
 * Sebep: arama yalnız addaki kelimeye bakıyordu; renk, malzeme ve ürün kodu
 * dizinde yoktu, eş anlamlı ve yazım hatası tanınmıyordu, eşit puanda sıra
 * veritabanının iç düzeniydi.
 *
 * Bu modül saftır: veritabanı ve ağ yok. /api/search dizini kurar ve saklar.
 * Sonuç üç basamakta aranır; ilk ikisi tutmazsa liste "yakın" işaretiyle döner
 * ve pencere bunu açıkça söyler (ölçümde de sonuçsuz sayılır):
 *   1. kelimelerin HEPSİNİ taşıyanlar (sıra ve bitişiklik önemsiz),
 *   2. kataloğun en yakın karşılığıyla ("mıknatıslı" → sıkıştırmalı, kıkırdak),
 *   3. kelimelerin bir kısmını taşıyanlar; önce konu, sonra ürün türü.
 *
 * Testi 200 etiketli sorgu: src/lib/__testler__/aramaMotoru.test.mts.
 */

export type AramaSatiri = GroupableProduct & {
  trendyol_title?: string | null
  trendyol_barcode?: string | null
  material_type?: string | null
  is_featured?: boolean | null
}

/** `products_display` görünümünde olmayan iki alan (yan sorgudan gelir). */
export type AramaEki = { renk?: string | null; modelKodu?: string | null }

type Belge<T> = {
  satir: T
  /** Kelime → geçtiği yerin ağırlığı (bkz. AGIRLIK). */
  kelimeler: Map<string, number>
  /** "k164", "k164-12" ve model kodu; önek ve baştaki sıfırlar atılmış. */
  kodlar: string[]
  /** Barkod düz yazım: yazılırken baştan tutsun ("nbb11" → NBB117). */
  barkod: string
  /** Harf takısında harfin kendisi, yüzükte ölçü. */
  secenek: string
}

export type AramaDizini<T> = {
  belgeler: Belge<T>[]
  /** Katalogda geçen kelimeler → Türkçe yazımı ve kaç üründe geçtiği. */
  sozluk: Map<string, { yazim: string; adet: number }>
  /** Kod serileri: b, k, kp, y… (barkodlardan çıkar). */
  seriler: Set<string>
}

export type AramaSonucu<T extends GroupableProduct> = {
  /** Liste sayfalarıyla aynı kart: aynı modelin seçenekleri tek kartta. */
  kartlar: ListingCard<T>[]
  /** Birebir karşılık yok; en yakınlar gösteriliyor. */
  yakin: boolean
  /** Yazım düzeltildiyse aranan metnin düzeltilmiş hâli. */
  duzeltme: string | null
}

/** Görünen adda ya da türde geçen kelime, pazaryeri başlığında geçenden önce gelir. */
const AGIRLIK = { ad: 4, baslik: 2, ozellik: 1.5 }
/** Kelimenin aynısı, ek almışı, eş anlamlısı, yakın karşılığı. */
const TUTUS = { ayni: 1, ekli: 0.85, es: 0.7, yakin: 0.5 }

/*
 * Rengi ve malzemesi bilinen üründe bu kelimeler BAŞLIKTAN alınmaz, ürünün
 * kendi alanından yazılır. "925 ayar gümüş çivi" yazan altın renkli küpe gümüş
 * aramasına, "Çelik Küpe" kategorisindeki kaplama küpe çelik aramasına girmez.
 */
const RENK_KELIMESI = new Set(['altin', 'gold', 'gumus', 'silver'])
const MALZEME_KELIMESI = new Set(['celik', '316l', 'paslanmaz', 'kaplama', 'pirinc', 'bijuteri'])
const RENK_ADI: Record<string, string> = { altin: 'altın gold', gumus: 'gümüş silver' }
const MALZEME_ADI: Record<string, string> = {
  stainless_steel: '316l paslanmaz çelik',
  plated_brass: 'kaplama pirinç bijuteri',
  beaded: 'boncuk doğal taş',
}

const TUR = new Set(['kolye', 'kupe', 'bileklik', 'bilezik', 'yuzuk', 'piercing', 'halhal', 'set'])
/** Tek başına liste açmayan nitelikler: "çelik halhal" yazana bütün çelikler gelmez. */
const NITELIK = new Set([
  ...RENK_KELIMESI, ...MALZEME_KELIMESI, 'siyah', 'beyaz', 'pembe', 'mavi', 'yesil', 'mor', 'kirmizi', 'bordo',
  'buyuk', 'kucuk', 'ince', 'kalin', 'uzun', 'kisa', 'tek', 'renkli',
])

/** Ayrı da bitişik de yazılan adlar; hem dizinde hem sorguda birleştirilir. */
const BITISIK: [RegExp, string][] = [
  [/\btek tas/g, 'tektas'],
  [/\bsu yolu/g, 'suyolu'],
  [/\bkar tane/g, 'kartane'],
  [/\bhal hal/g, 'halhal'],
  [/\bay (?:& |ve )?yildiz/g, 'ayyildiz'],
  [/\bdeniz (?=yildiz|kiz|kabu)/g, 'deniz'],
]

/** Sorguda birlikte yazılınca tek anlam taşıyan ifadeler (sadeleşmiş metinde). */
const IFADELER: [RegExp, string][] = [
  ...BITISIK,
  [/\bbas harf/g, 'harf'],
  [/\b(?:nazar|goz) boncu\w*/g, 'nazar'],
  [/\bdort yaprak\w* yonca/g, 'yonca'],
  [/\b(gobek|burun|kas|dudak) (?:halka|kupe|taki)\w*/g, '$1 piercing'],
  // "altın renkli", "gümüş kaplama": rengi anlatır, ikinci kelime daraltmaz.
  [/\b(altin|gold|gumus|silver) (?:renk\w*|kaplama\w*)/g, '$1'],
  [/\b(siyah|beyaz|pembe|mavi|yesil|mor|kirmizi|bordo) renk\w*/g, '$1'],
]

/** Sonucu daraltmayan kelimeler. İlk satırdakilerin ekli hâlleri de sayılır ("modelleri", "fiyatları"). */
const DOLGU_EKLI = ['model', 'cesit', 'fiyat', 'taki', 'urun', 'numara', 'olcu', 'beden', 'indirim', 'kampanya']
const DOLGU = new Set([
  'renk', 'rengi', 'tane', 'adet', 'ucu', 'gunluk', 'yeni', 'sezon', 'trend', 'moda', 'guzel', 'sik', 'zarif', 'ucuz', 'uygun', 'kaliteli',
  'orijinal', 'ozel', 'anlamli', 'cok', 'satan', 'satanlar', 'populer', 'icin', 'ile', 've', 'veya', 'en', 'bir', 'mi', 'var',
  'tl', 'lira', 'alti', 'altinda', 'altindaki',
])

/** Aynı şeyin başka adı: sonuç birebir sayılır. */
const AYNI: Record<string, string[]> = {
  altin: ['gold'], gold: ['altin'], gumus: ['silver'], silver: ['gumus'],
  isim: ['harf'], takim: ['set'], kombin: ['set'], gerdanlik: ['kolye'], bilezik: ['kelepce'],
  sarm: ['charm'], goz: ['nazar'], kurdele: ['fiyonk'], kirmizi: ['bordo'],
  minik: ['kucuk', 'minimal'], ufak: ['kucuk', 'minimal'], iri: ['buyuk', 'oversize'], sallanan: ['sallantili'], sarkan: ['sallantili'],
  // 27 Ara 2026: yabancı dilde yazılan ("moth") aramalar boş dönüyordu.
  necklace: ['kolye'], earring: ['kupe'], earrings: ['kupe'], bracelet: ['bileklik'], ring: ['yuzuk'], rings: ['yuzuk'], anklet: ['halhal'],
  butterfly: ['kelebek'], moon: ['ay'], star: ['yildiz'], sun: ['gunes'], heart: ['kalp'], snake: ['yilan'], flower: ['cicek'], clover: ['yonca'],
  swan: ['kugu'], cat: ['kedi'], pearl: ['inci'], leaf: ['yaprak'], feather: ['tuy'], snowflake: ['kartanesi'], angel: ['melek'], bee: ['ari'],
  steel: ['celik'], chain: ['zincir'], hoop: ['halka'], letter: ['harf'],
}

/**
 * Katalogda o adla ürün yok; en yakın karşılık gösterilir ve öyle olduğu
 * söylenir. Beş harf ve üstü kökler baştan tutar ("mıknatıs" → "mıknatıslı").
 */
const YAKIN: Record<string, string[]> = {
  miknatis: ['sikistirmali', 'kikirdak'], klips: ['sikistirmali', 'kikirdak'], deliksiz: ['sikistirmali', 'kikirdak'], cuff: ['kikirdak', 'sikistirmali'],
  kulak: ['tragus', 'kikirdak'], helix: ['tragus', 'kikirdak'], heliks: ['tragus', 'kikirdak'], kikirdak: ['tragus'],
  burun: ['nali', 'labret'], hizma: ['nali', 'labret'], dudak: ['labret', 'nali'], septum: ['nali'], kas: ['kavisli'], cubuk: ['duz', 'labret'],
  alyans: ['bant'], nisan: ['bant', 'zirkon'], soz: ['bant', 'zirkon'], evlilik: ['bant', 'zirkon'],
  tektas: ['zirkon'], pirlanta: ['zirkon'], elmas: ['zirkon'], suyolu: ['zirkon'], tenis: ['zirkon'], tennis: ['zirkon'],
  karar: ['celik'], solma: ['celik'], paslanma: ['celik'],
  burc: ['yildiz', 'gunes', 'tarot'], zodyak: ['yildiz', 'gunes', 'tarot'],
  // 1 Ara 2026 ölçümü: "lil", "lily", "lilyum", "lülyum" ve "badem" sonuçsuzdu.
  lily: ['cicek'], lilyum: ['cicek'], lulyum: ['cicek'], zambak: ['cicek'], lale: ['cicek'], gul: ['cicek'], orkide: ['cicek'], manolya: ['cicek'],
  menekse: ['cicek'], lotus: ['cicek'], badem: ['damla'],
  // 27 Ara 2026: "güve" ve "moth" boş döndü; katalogda en yakın figür kelebek.
  guve: ['kelebek'], moth: ['kelebek'], pervane: ['kelebek'],
  kus: ['tuy', 'kugu', 'kanatli'], baykus: ['tuy', 'kugu', 'kanatli'], kartal: ['tuy', 'kugu', 'kanatli'],
  yilbasi: ['hediye'], noel: ['hediye'], yil: ['hediye'], dogum: ['hediye'], anne: ['hediye'], subat: ['hediye', 'sevgili'], bayram: ['hediye'],
  ogretmen: ['hediye'], kutu: ['hediye'], paket: ['hediye'],
}

/** "babaya hediye", "erkek arkadaşıma hediye" → erkek modelleri. */
const ERKEK_YAKIN = /^(?:erkek|baba|koca|dede|abi|agabey)/

/** Kelimeler sadeleşmiş hâli ve Türkçe yazımıyla birlikte. */
function parcala(metin: string): [string, string][] {
  return metin
    .toLocaleLowerCase('tr-TR')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((yazim) => [aramaNormalize(yazim), yazim])
}

/** "NBK164-12", "nbk 164-12", "K164-12" → seri k, kök k164, tam k164-12. */
function kodCoz(metin: string): { seri: string; kok: string; tam: string } | null {
  const m = aramaNormalize(metin).trim().match(/^(?:nb)?([a-z]{1,3})[\s-]*(\d{2,4})(?:-+(\d{1,2}))?-*$/)
  if (!m) return null
  const kok = m[1] + String(Number(m[2]))
  return { seri: m[1], kok, tam: m[3] ? `${kok}-${Number(m[3])}` : kok }
}

export function dizinKur<T extends AramaSatiri>(satirlar: T[], ekler?: ReadonlyMap<string, AramaEki>): AramaDizini<T> {
  const sozluk: AramaDizini<T>['sozluk'] = new Map()
  const seriler = new Set<string>()

  const belgeler = satirlar.map((satir): Belge<T> => {
    const ek = ekler?.get(satir.id)
    const renk = renkGrubu(ek?.renk, satir.trendyol_title, satir.display_title)
    const metalRengi = renk === 'altin' || renk === 'gumus'
    const malzeme = MALZEME_ADI[satir.material_type ?? '']
    const kelimeler = new Map<string, number>()

    const yaz = (metin: string | null | undefined, agirlik: number, ozellik = false) => {
      const birlesik = BITISIK.reduce((m, [desen, ad]) => m.replace(desen, ad), aramaNormalize(metin ?? ''))
      for (const [w, yazim] of [...parcala(metin ?? ''), ...parcala(birlesik)]) {
        // "Gold Renk … Model": dolgu kelimesi dizine girerse "renkli" yazana her ürün çıkar.
        if (DOLGU.has(w) || DOLGU_EKLI.includes(w)) continue
        if (!ozellik && ((metalRengi && RENK_KELIMESI.has(w)) || (malzeme && MALZEME_KELIMESI.has(w)))) continue
        if (!kelimeler.has(w)) sozluk.set(w, { yazim, adet: (sozluk.get(w)?.adet ?? 0) + 1 })
        kelimeler.set(w, Math.max(agirlik, kelimeler.get(w) ?? 0))
      }
    }
    yaz(paketsizAd(satir.display_title), AGIRLIK.ad)
    yaz(satir.trendyol_category, AGIRLIK.ad)
    yaz(paketsizAd(satir.trendyol_title), AGIRLIK.baslik)
    yaz(metalRengi ? RENK_ADI[renk] : (ek?.renk ?? '').trim().length > 2 ? ek?.renk : '', AGIRLIK.ozellik, true)
    yaz(malzeme, AGIRLIK.ozellik, true)

    const kodlar: string[] = []
    for (const ham of [satir.trendyol_barcode, ek?.modelKodu]) {
      const kod = kodCoz(ham ?? '')
      if (!kod) continue
      seriler.add(kod.seri)
      kodlar.push(kod.kok, kod.tam)
    }

    // Harf takılarında Trendyol "Renk" alanı harfi taşıyor (lib/catalog/renk).
    const etiket = String(satir.variant_label ?? '').trim() || adHarfi(satir.display_title) || String(ek?.renk ?? '').trim()
    return {
      satir,
      kelimeler,
      kodlar,
      barkod: aramaNormalize(satir.trendyol_barcode ?? '').replace(/[^a-z0-9]/g, ''),
      secenek: etiket.length <= 2 ? aramaNormalize(etiket) : '',
    }
  })

  return { belgeler, sozluk, seriler }
}

type Terim = {
  /** Kullanıcının yazdığı (ya da düzeltilmiş) hâl. */
  yazim: string
  /** Katalogdaki kelime → ne kadar tuttuğu. */
  tutan: Map<string, number>
  /** En yakın karşılıklar; birebir sonuç yoksa devreye girer. */
  yakin: Map<string, number>
  duzeltildi: boolean
}

const zaman = (s: AramaSatiri) => new Date(s.created_at ?? 0).getTime()
const setMi = (s: AramaSatiri) => /set/i.test(String(s.display_title ?? ''))

/**
 * @param q      kullanıcının yazdığı metin
 * @param bitmis yazılıp gönderildi mi; pencere yazarken `false` geçer ve son
 *               kelimenin başı tutması yeter
 */
export function aramaYap<T extends AramaSatiri>(dizin: AramaDizini<T>, q: string, bitmis = true): AramaSonucu<T> {
  const { belgeler, sozluk, seriler } = dizin
  const bos: AramaSonucu<T> = { kartlar: [], yakin: false, duzeltme: null }

  // ── 1) Ürün kodu ──
  const kod = kodCoz(q)
  if (kod) {
    // Eski adreslerde ve bazı görsellerde kod "BKP107" diye geçiyor (N düşmüş).
    const adaylar = [kod, ...(kod.seri.length > 1 && kod.seri[0] === 'b' ? [{ ...kod, seri: kod.seri.slice(1), kok: kod.kok.slice(1), tam: kod.tam.slice(1) }] : [])]
    for (const a of adaylar) {
      if (!seriler.has(a.seri)) continue
      const tam = belgeler.filter((d) => d.kodlar.includes(a.tam))
      const bulunan = tam.length > 0 ? tam : belgeler.filter((d) => d.kodlar.includes(a.kok))
      if (bulunan.length > 0) return { ...bos, kartlar: kartla(bulunan) }
    }
  }
  const duz = aramaNormalize(q).replace(/[^a-z0-9]/g, '')
  if (!bitmis && /^nb[a-z]{0,3}\d{0,4}$/.test(duz)) {
    return { ...bos, kartlar: kartla(belgeler.filter((d) => d.barkod.startsWith(duz))) }
  }

  // ── 2) Metin → kelimeler ──
  let metin = aramaNormalize(q)
  for (const [desen, karsilik] of IFADELER) metin = metin.replace(desen, karsilik)
  // "hediye kutulu kolye": her ürün kutusunda gider, söz sonucu daraltmaz.
  const kutusuz = metin.replace(/\bhediye (?:kutulu|paketli)\b/g, ' ')
  if (kutusuz.trim()) metin = kutusuz
  // "925 ayar gümüş": gümüş ürün yok, gümüş rengi modeller yakın sonuçtur (çivisi 925 olan setler aranmıyorsa).
  const gumusAyari = /\b925\b/.test(metin) && !/\bcivi/.test(metin)
  if (gumusAyari) metin = metin.replace(/\b925(?: ?ayar)?\b/g, 'gumus')
  // "14 ayar": altın soruluyor; altın ürün yok, altın rengi modeller yakın sonuçtur.
  const ayarsiz = metin.replace(/\b(?:8|10|14|18|21|22|24) ?(?:ayar|karat|k)\b/g, 'altin')
  const altinAyari = ayarsiz !== metin
  metin = ayarsiz
  // "400 tl altı kolye": sınırın üstündeki ürün gösterilmez, sayı kelime diye aranmaz.
  const fiyatSiniri = metin.match(/\b(\d{3,4}) ?(?:tl|lira|₺)? ?alti(?:nda|ndaki)?\b/)
  if (fiyatSiniri) metin = metin.replace(fiyatSiniri[1], '')
  const tavan = Number(fiyatSiniri?.[1] ?? Infinity)
  const yazilan = new Map(parcala(q))
  const ham = [...new Set(metin.split(/[^a-z0-9]+/).filter(Boolean))].slice(0, 8)
  if (!ham.some((k) => k.length > 1 || sozluk.has(k))) return bos

  const hediye = ham.some((k) => kelimeEslesir(k, 'hediye') || yazimFarki(k, 'hediye', 1) <= 1)
  const erkek = ham.some((k) => /^(?:erkek|bay|bey)$/.test(k) || (hediye && ERKEK_YAKIN.test(k)))
  const kadin = !erkek && ham.some((k) => /^(?:kadin|bayan|kiz)$/.test(k))
  const harfAraniyor = ham.some((k) => kelimeEslesir(k, 'harf') || kelimeEslesir(k, 'isim'))
  const yuzukAraniyor = ham.some((k) => kelimeEslesir(k, 'yuzuk'))
  // "a harfli kolye" → A; "yüzük 8 numara" → 8.
  const secenek = ham.find((k) => (harfAraniyor && /^[a-z]$/.test(k)) || (yuzukAraniyor && /^\d{1,2}$/.test(k))) ?? ''

  const kelimeler = ham.filter((k) => {
    if (k === secenek || /^(?:erkek|bay|bey|kadin|bayan|kiz)$/.test(k)) return false
    if (hediye && erkek && (ERKEK_YAKIN.test(k) || kelimeEslesir(k, 'hediye'))) return false
    // Tek harf yalnız bir adın parçasıysa sayılır ("Y Kolye").
    if (k.length === 1) return /[a-z]/.test(k) && sozluk.has(k)
    return !DOLGU.has(k) && !DOLGU_EKLI.some((d) => k === d || ekliHali(d, k))
  })

  // ── 3) Kelime → katalogdaki karşılıkları ──
  const sozlukte = (k: string, bitti: boolean, guc: { ayni: number; ekli: number }, m = new Map<string, number>()) => {
    for (const w of sozluk.keys()) {
      if (kelimeEslesir(k, w, bitti)) m.set(w, Math.max(w === k ? guc.ayni : guc.ekli, m.get(w) ?? 0))
    }
    return m
  }
  const esler = (k: string, guc: number, liste: string[] | undefined, m = new Map<string, number>()) => {
    for (const es of liste ?? []) sozlukte(es, true, { ayni: guc, ekli: guc }, m)
    return m
  }

  const terimler: Terim[] = []
  for (const k of kelimeler) {
    const bitti = bitmis || k !== kelimeler[kelimeler.length - 1]
    const yazim = yazilan.get(k) ?? k
    const tutan = sozlukte(k, bitti, TUTUS)
    esler(k, TUTUS.es, Object.entries(AYNI).find(([es]) => kelimeEslesir(k, es))?.[1], tutan)
    const yakin = esler(
      k,
      TUTUS.yakin,
      Object.entries(YAKIN).find(
        ([kok]) => kelimeEslesir(k, kok) || (kok.length >= 5 && k.startsWith(kok)) || (!bitti && k.length >= 3 && kok.startsWith(k))
      )?.[1]
    )
    if (tutan.size > 0 || yakin.size > 0) {
      terimler.push({ yazim, tutan, yakin, duzeltildi: false })
      continue
    }
    // "anneye", "arkadaşıma": hediye aramasında kişi ve gün adı sonucu daraltmaz.
    if (hediye) continue
    // Yarım yazılıp gönderilmiş kelime ("cha" → "charm").
    if (k.length >= 3) sozlukte(k, false, { ayni: TUTUS.yakin, ekli: TUTUS.yakin }, tutan)
    let duzeltilmis: string | null = null
    if (tutan.size === 0 && k.length >= 4 && !/\d/.test(k)) duzeltilmis = enYakinYazim(k, sozluk)
    if (duzeltilmis) {
      sozlukte(duzeltilmis, true, TUTUS, tutan)
      esler(duzeltilmis, TUTUS.es, AYNI[duzeltilmis], tutan)
    }
    terimler.push({ yazim: duzeltilmis ? sozluk.get(duzeltilmis)!.yazim : yazim, tutan, yakin, duzeltildi: Boolean(duzeltilmis) })
  }
  const duzeltme = terimler.some((t) => t.duzeltildi) ? terimler.map((t) => t.yazim).join(' ') : null

  // ── 4) Puan ve sıra ──
  const havuz = belgeler.filter(
    (d) => (erkek ? d.satir.gender === 'men' : kadin ? d.satir.gender !== 'men' : true) && Number(d.satir.display_price) <= tavan
  )
  const setAraniyor = hediye || terimler.some((t) => t.tutan.has('set') || t.yakin.has('hediye'))
  const terimPuani = (d: Belge<T>, tutan: Map<string, number>) => {
    let en = 0
    for (const [w, guc] of tutan) en = Math.max(en, (d.kelimeler.get(w) ?? 0) * guc)
    return en
  }
  /** Aranan harf ya da ölçü önce; yüzükte ayarlanabilir model her ölçüye uyar. */
  const secenekPuani = (d: Belge<T>) => {
    if (!secenek) return 0
    if (d.secenek === secenek) return 20
    return yuzukAraniyor && [...d.kelimeler.keys()].some((w) => w.startsWith('ayarlan')) ? 10 : 0
  }
  type Puanli = { d: Belge<T>; puan: number }
  /**
   * Tükenen en sonda; set aranmıyorsa setler teklilerin arkasında (adları uzun
   * olduğu için her aramada öne geçiyorlardı); sonra puan. Eşit puanda panelden
   * öne çıkarılan → stoğu birden çok olan → yeni eklenen. Kimlik en sonda: aynı
   * sorgu her seferinde aynı sırayla döner.
   */
  const sirala = (liste: Puanli[]) =>
    [...liste]
      .sort(
        (a, b) =>
          Number(Number(b.d.satir.trendyol_stock) > 0) - Number(Number(a.d.satir.trendyol_stock) > 0) ||
          (setAraniyor ? 0 : Number(setMi(a.d.satir)) - Number(setMi(b.d.satir))) ||
          b.puan - a.puan ||
          Number(Boolean(b.d.satir.is_featured)) - Number(Boolean(a.d.satir.is_featured)) ||
          Number(Number(b.d.satir.trendyol_stock) > 1) - Number(Number(a.d.satir.trendyol_stock) > 1) ||
          zaman(b.d.satir) - zaman(a.d.satir) ||
          a.d.satir.id.localeCompare(b.d.satir.id)
      )
      .map((x) => x.d)
  const hepsiniTasiyan = (kelimeSec: (t: Terim) => Map<string, number>) => {
    const liste: Puanli[] = []
    for (const d of havuz) {
      const puanlar = terimler.map((t) => terimPuani(d, kelimeSec(t)))
      if (puanlar.every((p) => p > 0)) liste.push({ d, puan: puanlar.reduce((a, b) => a + b, 0) + secenekPuani(d) })
    }
    return liste
  }
  const birebir = hepsiniTasiyan((t) => t.tutan)
  // "r harfli kolye": o harf satışta yoksa liste "en yakın ürünler" diye sunulur.
  const harfYok = harfAraniyor && secenek !== '' && !birebir.some(({ d }) => d.secenek === secenek)
  if (birebir.length > 0) return { kartlar: kartla(sirala(birebir), secenek), yakin: altinAyari || gumusAyari || harfYok, duzeltme }

  if (terimler.some((t) => t.yakin.size > 0)) {
    const yakinlar = hepsiniTasiyan((t) => new Map([...t.yakin, ...t.tutan]))
    if (yakinlar.length > 0) return { kartlar: kartla(sirala(yakinlar), secenek), yakin: true, duzeltme }
  }

  // ── 5) Bir kısmını taşıyanlar ──
  // Üç ve daha çok kelimede önce en çok kelimeyi taşıyanlar: "pembe kelebek kolye"
  // yazana kelebek piercing değil kelebek kolye önce gelir.
  const sayilan = (d: Belge<T>) => terimler.filter((t) => terimPuani(d, t.tutan) > 0).length
  const enCok = terimler.length >= 3 ? Math.max(0, ...havuz.map(sayilan)) : 0
  const cogu =
    enCok >= 2
      ? kartla(sirala(havuz.filter((d) => sayilan(d) === enCok).map((d) => ({ d, puan: terimler.reduce((p, t) => p + terimPuani(d, t.tutan), 0) }))), secenek)
      : []
  // Konu kelimesi ("harf") tür kelimesinden ("bileklik") önce gelir; birden çok
  // konu varsa ("harf charm") kartlar sırayla birer birer dizilir.
  const listeler = terimler
    .map((t) => {
      const tutan = new Map([...t.yakin, ...t.tutan])
      const asil = [...tutan.keys()]
      return {
        tur: asil.some((w) => TUR.has(w)),
        nitelik: asil.some((w) => NITELIK.has(w)),
        kartlar: kartla(sirala(havuz.map((d) => ({ d, puan: terimPuani(d, tutan) })).filter((x) => x.puan > 0)), secenek),
      }
    })
    .filter((l) => l.kartlar.length > 0)
  const secili = listeler.some((l) => !l.nitelik) ? listeler.filter((l) => !l.nitelik) : listeler
  // "erkek yüzük" gibi: tür o kesimde hiç yok, kesimin kendisi gösterilir.
  if (secili.length === 0) return erkek ? { kartlar: kartla(sirala(havuz.map((d) => ({ d, puan: 0 })))), yakin: true, duzeltme } : { ...bos, duzeltme }

  const cikti = new Map<string, ListingCard<T>>(cogu.map((k) => [getGroupKey(k.product), k]))
  for (const grup of [secili.filter((l) => !l.tur), secili.filter((l) => l.tur)]) {
    const enUzun = Math.max(0, ...grup.map((l) => l.kartlar.length))
    for (let i = 0; i < enUzun; i++) {
      for (const { kartlar } of grup) if (kartlar[i]) cikti.set(getGroupKey(kartlar[i].product), cikti.get(getGroupKey(kartlar[i].product)) ?? kartlar[i])
    }
  }
  return { kartlar: [...cikti.values()], yakin: true, duzeltme }
}

/**
 * Sıralı ürünleri karta çevirir; kart sırası ilk üyenin sırasıdır. Harf ya da
 * ölçü arandıysa kapak o seçeneğin ürünüdür: "a harfli kolye" yazan, kartta
 * başka harf görmesin.
 */
function kartla<T extends AramaSatiri>(belgeler: Belge<T>[], secenek = ''): ListingCard<T>[] {
  const aranan = new Set(secenek ? belgeler.filter((d) => d.secenek === secenek).map((d) => d.satir.id) : [])
  return groupProducts(belgeler.map((d) => d.satir)).map((g: ProductGroup<T>) => {
    const bulunan = g.members.find((u) => aranan.has(u.id))
    // Seçenek sayısı basılan kartta harf gizlenir; harfi aranan takının kartı harfini yazar.
    return { product: bulunan ?? g.cover, optionCount: bulunan && adHarfi(bulunan.display_title) ? 0 : g.optionCount }
  })
}

/**
 * Hiçbir karşılığı bulunmayan aramada gösterilen ürünler (27 Ara 2026): ekran boş
 * kalmasın. Sonuç DEĞİLDİR, pencere de öyle söyler ("öne çıkan ürünler"). Panelden
 * öne çıkarılanlar, sonra yeniler; stoğu tek kalan, erkek ve set ürünler girmez.
 */
export function onerilenler<T extends AramaSatiri>(dizin: AramaDizini<T>, adet: number): ListingCard<T>[] {
  return kartla(
    dizin.belgeler
      .filter(({ satir }) => Number(satir.trendyol_stock) > 1 && satir.gender !== 'men' && !setMi(satir))
      .sort(
        (a, b) =>
          Number(Boolean(b.satir.is_featured)) - Number(Boolean(a.satir.is_featured)) ||
          zaman(b.satir) - zaman(a.satir) ||
          a.satir.id.localeCompare(b.satir.id)
      )
  ).slice(0, adet)
}

/**
 * Hiçbir üründe geçmeyen kelimeye en yakın katalog kelimesi: ilk harf aynı, en
 * çok bir harf farkı (yedi harf ve üstünde iki). Eşitlikte ürün türü kazanır
 * ("pirsing" → piercing, pirinç değil), sonra çok geçen.
 */
function enYakinYazim(k: string, sozluk: AramaDizini<unknown>['sozluk']): string | null {
  const sinir = k.length >= 7 ? 2 : 1
  let en: { w: string; sira: [number, number, number] } | null = null
  for (const [w, { adet }] of sozluk) {
    if (w.length < 4 || w[0] !== k[0]) continue
    const fark = yazimFarki(k, w, sinir)
    if (fark > sinir) continue
    const sira: [number, number, number] = [fark, TUR.has(w) ? 0 : 1, -adet]
    const farkli = en ? sira.findIndex((x, i) => x !== en!.sira[i]) : 0
    if (!en || (farkli >= 0 && sira[farkli] < en.sira[farkli])) en = { w, sira }
  }
  return en?.w ?? null
}
