/**
 * Ürün sayfasının önerileri (22 Ara 2026) — hangi ürünün yanına ne konur.
 *
 * KUSUR: "Bunları da beğenebilirsiniz" sırasız ilk 32 kaydı karıştırıyordu;
 * erkek bilekliğinde kadın bilekliği çıkıyor, 134 çelik kolyeden yalnız 23'ü hiç
 * görünebiliyordu. Liste tarayıcıda çekildiği için sayfa kaynağında tek ürün
 * bağlantısı yoktu ve her görüntüleme bir sunucu işlevi çalıştırıyordu.
 *
 * Artık seçim sayfa üretilirken yapılır (oneriVerisi) ve HTML'e basılır. Bu dosya
 * saf kuraldır: veritabanı, tarih ve rastgelelik yok — aynı katalogda aynı sonuç.
 */

import { markaKategorisi } from './categories'
import { paketsizAd } from './paketsizAd'
import { metalRengi, urunRengi } from './urunBilgisi'
import { adHarfi, compareForCover, getGroupKey, normalizeTitle } from './variants'

/** Seçim için gereken hafif kayıt (products tablosundan). */
export type OneriUrunu = {
  id: string
  slug: string
  trendyol_title: string | null
  override_title: string | null
  trendyol_price: number | null
  override_price: number | null
  trendyol_stock: number | null
  trendyol_category: string | null
  trendyol_barcode: string | null
  trendyol_model_code: string | null
  trendyol_color: string | null
  gender: string | null
  material_type: string | null
  variant_label: string | null
  created_at: string | null
}

const kelimeler = (ad: string | null | undefined) =>
  normalizeTitle(paketsizAd(ad))
    .split(/[^0-9a-zçğıöşü]+/)
    .filter(Boolean)

const gorunenAd = (u: OneriUrunu) => u.override_title ?? u.trendyol_title
const stok = (u: OneriUrunu) => Number(u.trendyol_stock) || 0

/** Harfli takıda Trendyol'un renk alanı rengi değil HARFİ taşır (bkz. lib/catalog/renk). */
export function harfSecenegi(u: { trendyol_color: string | null }): string | null {
  const alan = u.trendyol_color?.trim() ?? ''
  return alan && alan.length <= 2 ? alan : null
}

/** Aynı modelin renkleri ve aynı adlı ürünler öneride bir kez görünsün diye. */
function adKoku(u: OneriUrunu): string {
  const at = new Set(['gold', 'silver', 'altın', 'gümüş', 'renk', 'rengi', 'çelik', 'zirkon', 'taşlı'])
  // Tek harflik son parça ("… · A") harf seçeneğidir, ayrı model değil.
  return kelimeler(gorunenAd(u))
    .filter((k, i, hepsi) => !at.has(k) && !(k.length === 1 && i === hepsi.length - 1))
    .join(' ')
}

/** [kelime kökü, tema]. "=" ile başlayan birebir eşleşir: "ay" ≠ "ayarlanabilir"; "Dört Yaprak" yoncadır. */
const TEMALAR: [string, string][] = [
  ['yıldız', 'yıldız'], ['=ay', 'ay'], ['hilal', 'ay'], ['güneş', 'güneş'], ['kalp', 'kalp'],
  ['kelebek', 'kelebek'], ['yonca', 'yonca'], ['=dört', 'yonca'], ['çiçek', 'çiçek'], ['papatya', 'çiçek'], ['inci', 'inci'],
  ['deniz', 'deniz'], ['yengeç', 'deniz'], ['balık', 'deniz'], ['nazar', 'nazar'], ['harf', 'harf'],
  ['kanat', 'kanat'], ['melek', 'kanat'], ['=kar', 'kar'], ['damla', 'damla'], ['mektup', 'mektup'],
  ['yılan', 'yılan'], ['kedi', 'kedi'], ['=arı', 'arı'], ['sevgili', 'sevgili'], ['atatürk', 'atatürk'],
  ['vintage', 'vintage'], ['charm', 'charm'], ['mineli', 'mineli'], ['minimal', 'minimal'], ['italyan', 'italyan'],
  ['burgu', 'burgu'], ['örgü', 'örgü'], ['gurmet', 'gurmet'], ['halka', 'halka'], ['leopar', 'leopar'],
  ['=siyah', 'siyah'], ['bordo', 'bordo'], ['pembe', 'pembe'], ['=mavi', 'mavi'], ['=mor', 'mor'],
]

function temalar(u: OneriUrunu): Set<string> {
  const sonuc = new Set<string>()
  for (const k of [...kelimeler(u.override_title), ...kelimeler(u.trendyol_title)]) {
    for (const [kok, tema] of TEMALAR) {
      if (kok[0] === '=' ? k === kok.slice(1) : k.startsWith(kok)) sonuc.add(tema)
    }
  }
  return sonuc
}

/** Renk ve malzeme kelimeleri düşülmüş Trendyol adı; kelime sırası önemsiz. */
const AYIRT_ETMEYEN = new Set(['gold', 'silver', 'altın', 'gümüş', 'renk', 'rengi', '316l', 'paslanmaz'])
const renksizAd = (u: OneriUrunu) =>
  kelimeler(u.trendyol_title)
    .filter((k) => !AYIRT_ETMEYEN.has(k))
    .sort()
    .join(' ')

/** Ürün başına bir kez hesaplanır; liste süreç içinde bellekte durduğu için (oneriVerisi) sonraki sayfa hazır bulur. */
const bellek = new WeakMap<OneriUrunu, ReturnType<typeof ozellikCikar>>()
const ozellikCikar = (u: OneriUrunu) => ({
  tur: markaKategorisi(u.trendyol_category),
  tema: temalar(u),
  renk: urunRengi(u)?.grup ?? null,
  adKoku: adKoku(u),
  renksizAd: renksizAd(u),
  tyRengi: metalRengi(u.trendyol_title),
  siteRengi: metalRengi(u.override_title),
  grup: getGroupKey({
    // products_display ile aynı türetme — anahtar vitrinle aynı çıksın diye.
    id: u.id,
    display_title: gorunenAd(u),
    display_price: u.override_price ?? u.trendyol_price,
    trendyol_category: u.trendyol_category,
    gender: u.gender,
  }),
})
function oz(u: OneriUrunu) {
  let o = bellek.get(u)
  if (!o) bellek.set(u, (o = ozellikCikar(u)))
  return o
}

/** Eşit puanlıları ürüne göre değişen ama SABİT bir sıraya koyar; öneri bütün kataloğa yayılır. */
function karma(a: string, b: string): number {
  let h = 2166136261
  for (const c of `${a}:${b}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}

/**
 * Kendiliğinden öne çıkarılmayan modeller: listede, aramada ve kendi sayfasında
 * durur; önerilere ve rehber kartlarına girmez. Kanatlı kalp kolyeler ve onları
 * taşıyan iki set (BB, 18 Ara 2026: vitrine konmasın).
 */
const ONE_CIKARILMAYAN = new Set(['NBK080', 'NBK081', 'NBSET02', 'NBSET04'])
export const oneCikarilirMi = (u: { trendyol_barcode?: string | null }): boolean =>
  !ONE_CIKARILMAYAN.has((u.trendyol_barcode ?? '').trim().toUpperCase())

/** Aynı cinsiyetteki stoklu adaylar, en uygunu önde. */
function sirala<T extends OneriUrunu>(urun: OneriUrunu, hepsi: T[]): T[] {
  const ben = oz(urun)
  return hepsi
    .filter((a) => a.id !== urun.id && stok(a) > 0 && a.gender === urun.gender && oneCikarilirMi(a))
    .map((a) => {
      const o = oz(a)
      const ortak = [...o.tema].filter((t) => ben.tema.has(t)).length
      const puan =
        3 * Math.min(ortak, 2) +
        (ben.renk && o.renk === ben.renk ? 3 : 0) +
        (a.material_type === urun.material_type ? 1 : 0) +
        (stok(a) >= 3 ? 1 : 0)
      return { a, puan, k: karma(urun.id, a.id) }
    })
    .sort((x, y) => y.puan - x.puan || x.k - y.k)
    .map((x) => x.a)
}

/** Takının yanına konacak türler; boşta kalan yer aynı türle dolar. */
const TAMAMLAYICI: Record<string, string[]> = {
  Kolye: ['Küpe', 'Bileklik'],
  Küpe: ['Kolye', 'Bileklik'],
  Bileklik: ['Kolye', 'Küpe'],
  Yüzük: ['Bileklik', 'Kolye'],
  Piercing: ['Küpe', 'Kolye'],
  Halhal: ['Bileklik', 'Kolye'],
}

/**
 * "Birlikte takılabilecekler": iki tamamlayıcı tür + aynı türden iki model.
 * Set yalnız set sayfasında önerilir. Aynı ad kökü (öteki rengi, öteki harfi)
 * iki kez girmez; ürünün kendi modeli hiç girmez — o seçeneklerde görünüyor.
 */
export function birlikteOner<T extends OneriUrunu>(urun: OneriUrunu, hepsi: T[], adet = 4): T[] {
  const ben = oz(urun)
  const adaylar = sirala(urun, hepsi).filter((a) => oz(a).tur !== 'Setler' || ben.tur === 'Setler')
  const adlar = new Set([ben.adKoku])
  const secilen: T[] = []
  const al = (tur: string | null, kac: number) => {
    for (const a of adaylar) {
      if (kac <= 0 || secilen.length >= adet) return
      const o = oz(a)
      if (adlar.has(o.adKoku) || (tur && o.tur !== tur)) continue
      adlar.add(o.adKoku)
      secilen.push(a)
      kac--
    }
  }
  for (const tur of TAMAMLAYICI[ben.tur] ?? []) al(tur, 1)
  al(ben.tur, adet)
  al(null, adet)
  return secilen
}

/**
 * Aynı modelin seçenekleri mi (renk, ölçü, harf)? Kanıt mağazanın kendi verisidir:
 * Trendyol model kodu ya da barkodun kökü (NBY025-6 ile NBY025-7). Ad yetmez:
 * katalogda "Çelik Bileklik Gold" adında birbirinden farklı ürünler var.
 */
function ayniModel(a: OneriUrunu, b: OneriUrunu): boolean {
  if (a.id === b.id) return false
  if (a.trendyol_model_code && a.trendyol_model_code === b.trendyol_model_code) return true
  const kok = (u: OneriUrunu) => u.trendyol_barcode?.match(/^(.+?)-+\d+$/)?.[1].toUpperCase()
  return Boolean(kok(a)) && kok(a) === kok(b)
}

/** Satıştan kalkan ürünün aynı modeldeki stoklu seçenekleri — barkod sırasıyla. */
export function ayniModeldekiler<T extends OneriUrunu>(urun: OneriUrunu, hepsi: T[]): T[] {
  return hepsi
    .filter((a) => stok(a) > 0 && ayniModel(a, urun))
    .sort((a, b) => String(a.trendyol_barcode).localeCompare(String(b.trendyol_barcode), 'tr', { numeric: true }))
}

/** Satıştan kalkan ürüne benzeyenler: aynı türden en yakın modeller, model başına bir kart. */
export function benzerleriSec<T extends OneriUrunu>(urun: OneriUrunu, hepsi: T[], adet = 4): T[] {
  const ben = oz(urun)
  const gorulen = new Set<string>()
  return sirala(urun, hepsi)
    .filter((a) => oz(a).tur === ben.tur && !ayniModel(a, urun))
    .filter((a) => !gorulen.has(oz(a).adKoku) && Boolean(gorulen.add(oz(a).adKoku)))
    .slice(0, adet)
}

/**
 * Aynı modelin ÖTEKİ RENGİ — kendi seçenek grubunda görünmüyorsa.
 *
 * Seçenek grubu adı, fiyatı ve kategorisi birebir aynı ürünleri toplar; adı
 * "— Gold / — Silver" diye ayrılan ya da fiyatı farklı çiftler (mağazanın en çok
 * satan iki bilekliği dâhil) birbirine hiç bağlanmıyordu.
 *
 * Kanıt, en güçlüsünden başlayarak:
 *  1) aynı Trendyol model kodu, farklı renk alanı,
 *  2) Trendyol adları renk kelimesi dışında birebir aynı,
 *  3) sitedeki adların ikisi de rengi söylüyor, kalanı aynı — ve adayın 2. yoldan
 *     bulunan başka bir eşi yok ("Silver Ay Yıldız Kolye", "Ay & Yıldız Kolye —
 *     Gold"un eşi değildir; onun gerçek eşi başka üründür).
 * Ad benzerliğiyle tahmin yapılmaz: yanlış eş, eş göstermemekten kötüdür.
 */
export function renkEsiBul<T extends OneriUrunu>(urun: OneriUrunu, hepsi: T[]): T | null {
  const ben = oz(urun)
  const ayniTur = (a: OneriUrunu, b: OneriUrunu) => a.id !== b.id && a.gender === b.gender && oz(a).tur === oz(b).tur
  const renkAlani = (u: OneriUrunu) => (harfSecenegi(u) ? null : u.trendyol_color)
  const modelden = (a: OneriUrunu) =>
    ayniTur(a, urun) &&
    Boolean(a.trendyol_model_code && renkAlani(a) && renkAlani(urun)) &&
    a.trendyol_model_code === urun.trendyol_model_code &&
    renkAlani(a) !== renkAlani(urun)
  const birebir = (a: OneriUrunu, b: OneriUrunu) => {
    const x = oz(a)
    const y = oz(b)
    return ayniTur(a, b) && Boolean(x.tyRengi && y.tyRengi) && x.tyRengi !== y.tyRengi && x.renksizAd === y.renksizAd
  }
  const addan = (a: OneriUrunu) => {
    const o = oz(a)
    return ayniTur(a, urun) && Boolean(o.siteRengi && ben.siteRengi) && o.siteRengi !== ben.siteRengi && o.adKoku === ben.adKoku
  }

  const stoklu = hepsi.filter((a) => stok(a) > 0)
  let adaylar = stoklu.filter(modelden)
  if (adaylar.length === 0) adaylar = stoklu.filter((a) => birebir(a, urun))
  if (adaylar.length === 0) adaylar = stoklu.filter((a) => addan(a) && !hepsi.some((z) => birebir(z, a)))
  // Öteki renk zaten aynı grupta küçük resim olarak duruyorsa ikinci kez yazılmaz.
  if (adaylar.length === 0 || adaylar.some((a) => oz(a).grup === ben.grup)) return null

  const fiyat = (u: OneriUrunu) => Number(u.override_price ?? u.trendyol_price) || 0
  // Altın rengi "M"den yalnız gümüş rengi "M"ye gidilir. Eskiden başka harfe de
  // gidiliyordu: rengi değiştiren müşterinin sepetine yanlış harf giriyordu.
  const secenek = (u: OneriUrunu) => u.variant_label ?? adHarfi(gorunenAd(u)) ?? harfSecenegi(u)
  const benimki = secenek(urun)
  if (benimki) adaylar = adaylar.filter((a) => secenek(a) === benimki)
  else if (/\bharf/i.test(gorunenAd(urun) ?? '')) return null
  if (adaylar.length === 0) return null
  const ayniFiyat = (a: OneriUrunu) => Number(fiyat(a) === fiyat(urun))
  return [...adaylar].sort(
    (a, b) => ayniFiyat(b) - ayniFiyat(a) || compareForCover(a, b)
  )[0]
}

/** Mağaza adında geçen taş ya da mine rengi: "Bordo Mineli Vintage Küpe". */
const ADDAKI_RENK = /(?<!\p{L})(siyah|beyaz|krem|bordo|kırmızı|pembe|mor|mavi|lacivert|yeşil|turuncu|kahve)(?!\p{L})/iu

/**
 * Bağlantıda yazacak renk adı: "gümüş", "altın", "siyah". Metali aynı olan eşte
 * (pembe ve mor mineli iki altın kolye) fark mine rengindedir; o yazılır.
 * Mağaza adı önce gelir: fotoğrafla denetlendi, Trendyol başlığında renk yanlış
 * olabiliyor (NBKP088 "Gümüş Renk" ama altın renk çerçeveli).
 */
export function renkAdi(es: OneriUrunu, urun?: OneriUrunu): string | null {
  const metal = (u: OneriUrunu) => metalRengi(u.override_title) ?? metalRengi(u.trendyol_title)
  const esMetali = metal(es)
  if (esMetali && !(urun && metal(urun) === esMetali)) return esMetali === 'altin' ? 'altın' : 'gümüş'
  const addaki = es.override_title?.match(ADDAKI_RENK)?.[1]
  if (addaki) return addaki.toLocaleLowerCase('tr-TR')
  return es.trendyol_color?.trim().toLocaleLowerCase('tr-TR') || null
}
