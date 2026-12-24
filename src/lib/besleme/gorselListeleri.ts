import { aramaAdresi, MEDYA_DEPOSU, MEDYA_YOLU, VIDEO_DEPOSU } from '@/lib/gorsel/aramaAdresi'
import { gorselKimligi } from '@/lib/gorsel/vitrinOdagi'

/**
 * Panelden yazılan görsel listeleri (site_content; panel: Site Metinleri →
 * Görsel listeleri, 22 Ara 2026).
 *
 *   yz_gorselleri       satır başına bir görsel adresi: yapay zekâ ile üretilmiş
 *                       kareler. Ürün sayfasında etiketlenir; ürün beslemesine,
 *                       yapısal veriye ve site haritasına girmez.
 *   besleme_gorselleri  satır başına "KOD adres [adres …]": takının büyük
 *                       göründüğü kare fotoğraflar. Google'a ürünün
 *                       fotoğraflarından önce gider (ilki ana görsel), ürün
 *                       sayfasında "Yakından" bölümüdür. Adres yerine medya
 *                       deposundaki yol da yazılır ("2026-12-24/…-nbb083-x7k2ab.jpg").
 *   urun_videolari      satır başına "KOD [yol.mp4] [YouTube adresi]": ürünün kısa
 *                       videosu (24 Ara 2026); ikisinden biri yeter. Dosya video
 *                       deposunda; ürün sayfasında fotoğrafın üstündeki "Video"
 *                       düğmesiyle açılır, dosyasız satırda düğme çıkmaz. YouTube
 *                       adresi Google ürün listesine gider (g:video_link).
 */

/** Ürün beslemesini okuyan kanal: /feed.xml (Google) ve ?kanal=pinterest ikizi. */
export type BeslemeKanali = 'google' | 'pinterest'

const ADRES = /^https:\/\/\S+$/
const satirlar = (metin: string | null | undefined) =>
  String(metin ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

/** Yapay zekâ ile üretilmiş görsellerin adresleri. */
export function yzGorselleri(metin: string | null | undefined): Set<string> {
  return new Set(satirlar(metin).filter((s) => ADRES.test(s)))
}

/** Barkod → yakın çekim kareler. Barkod büyük harfe çevrilir; tek adresi bozuk satır hiç okunmaz. */
export function yakinKareler(metin: string | null | undefined): Record<string, string[]> {
  const cikti: Record<string, string[]> = {}
  for (const s of satirlar(metin)) {
    const [kod, ...yazilanlar] = s.split(/\s+/)
    const adresler = yazilanlar.flatMap((y) => (MEDYA_YOLU.test(y) ? MEDYA_DEPOSU + y : ADRES.test(y) ? y : []))
    if (adresler.length > 0 && adresler.length === yazilanlar.length) cikti[kod.toLocaleUpperCase('en')] = adresler
  }
  return cikti
}

/**
 * Yakın çekim kareler, kanalın istediği biçimde:
 *   · Google    → kendi alan adımızdaki adresiyle (lib/gorsel/aramaAdresi)
 *   · Pinterest → gitmez, ürünün kendi 1200×1800 fotoğrafları gider. Pinterest ana
 *     görselde en az 1000×1500 istiyor (help.pinterest.com, data source
 *     specification); kareler 1200×1200. 23 Ara'da başa geçtikten sonraki iki
 *     yükleme 360 ürün yerine 146 ve 129 üründe kaldı.
 */
export function kanalKareleri(kanal: BeslemeKanali, kareler: Record<string, string[]>): Record<string, string[]> {
  if (kanal === 'pinterest') return {}
  return Object.fromEntries(Object.entries(kareler).map(([kod, adresler]) => [kod, adresler.map(aramaAdresi)]))
}

/** Tek ürünün yakın çekim kareleri; listede yoksa boş. */
export const urunKareleri = (metin: string | null | undefined, barkod: string | null | undefined): string[] =>
  yakinKareler(metin)[String(barkod ?? '').trim().toLocaleUpperCase('en')] ?? []

/**
 * Yapay zekâ kareleri çıkarılmış fotoğraflar; hepsi öyleyse liste olduğu gibi kalır.
 * Karşılaştırma fotoğrafın KİMLİĞİYLE: üründe herhangi bir fotoğraf değişince
 * Trendyol bütün adreslerin klasörünü değiştiriyor (24 Ara ölçümü), kimlik kalıyor.
 */
export function gercekFotograflar(gorseller: string[] | null | undefined, yz: ReadonlySet<string>): string[] {
  const hepsi = gorseller ?? []
  const kimlikler = kimlikKumesi(yz)
  const gercek = hepsi.filter((g) => !yz.has(g) && !kimlikler.has(gorselKimligi(g) ?? ''))
  return gercek.length > 0 ? gercek : hepsi
}
const kimlikler = new WeakMap<ReadonlySet<string>, ReadonlySet<string>>()
function kimlikKumesi(yz: ReadonlySet<string>): ReadonlySet<string> {
  let k = kimlikler.get(yz)
  if (!k) kimlikler.set(yz, (k = new Set([...yz].map(gorselKimligi).filter((x) => x !== null))))
  return k
}

/** Ürünün kısa videosu. */
export type UrunVideosu = {
  /** Video deposundaki dosya (720×1280 mp4); yoksa ürün sayfasında düğme çıkmaz. */
  dosya: string | null
  /** YouTube'daki kimliği; yoksa Google ürün listesine video gitmez. */
  youtube: string | null
}
/** api/panel/media'nın ürettiği yol: "2026-12-24/kelebek-charm-bileklik-nbb104-x7k2ab.mp4". */
const VIDEO_YOLU = /^\d{4}-\d{2}-\d{2}\/[a-z0-9][a-z0-9-]*\.mp4$/
const YOUTUBE_ADRESI = /^https:\/\/(?:(?:www\.)?youtube\.com\/(?:shorts\/|watch\?v=)|youtu\.be\/)([\w-]{11})(?:[?&]\S*)?$/

/** Barkod → ürünün videosu. Yolu ya da YouTube adresi bozuk satır okunmaz. */
export function urunVideolari(metin: string | null | undefined): Record<string, UrunVideosu> {
  const cikti: Record<string, UrunVideosu> = {}
  for (const s of satirlar(metin)) {
    const [kod, ...parcalar] = s.split(/\s+/)
    const yol = VIDEO_YOLU.test(parcalar[0] ?? '') ? parcalar.shift() : undefined
    const youtube = parcalar[0]?.match(YOUTUBE_ADRESI)?.[1]
    if (parcalar.length > (youtube ? 1 : 0) || (!yol && !youtube)) continue
    cikti[kod.toLocaleUpperCase('en')] = { dosya: yol ? VIDEO_DEPOSU + yol : null, youtube: youtube ?? null }
  }
  return cikti
}

/** Tek ürünün videosu; listede yoksa null. */
export const urunVideosu = (metin: string | null | undefined, barkod: string | null | undefined): UrunVideosu | null =>
  urunVideolari(metin)[String(barkod ?? '').trim().toLocaleUpperCase('en')] ?? null

/**
 * Ürün listesine giden video adresleri (g:video_link). Google YouTube adresini
 * kabul ediyor (support.google.com/merchants/answer/15216925); depodaki dosya
 * "X-Robots-Tag: none" başlığı taşıdığı için gönderilmez. Pinterest yalnız mp4
 * alıyor; alımı bugünlerde yarıda kaldığı için şimdilik video gitmez.
 */
export function kanalVideolari(kanal: BeslemeKanali, videolar: Record<string, UrunVideosu>): Record<string, string> {
  if (kanal === 'pinterest') return {}
  return Object.fromEntries(
    Object.entries(videolar).flatMap(([kod, v]) =>
      v.youtube ? [[kod, `https://www.youtube.com/watch?v=${v.youtube}`]] : []
    )
  )
}

/** Kayıttan önce biçim denetimi: ilk bozuk satır söylenir, yoksa null. */
export function gorselListesiHatasi(anahtar: string, metin: string): string | null {
  const okunur =
    anahtar === 'yz_gorselleri'
      ? (s: string) => ADRES.test(s)
      : (s: string) => Object.keys((anahtar === 'urun_videolari' ? urunVideolari : yakinKareler)(s)).length === 1
  const bozuk = satirlar(metin).findIndex((s) => !okunur(s))
  if (bozuk < 0) return null
  if (anahtar === 'yz_gorselleri') return `${bozuk + 1}. satır https:// ile başlayan tek bir görsel adresi olmalı`
  return anahtar === 'urun_videolari'
    ? `${bozuk + 1}. satır "ürün kodu, boşluk, video dosyası ya da YouTube adresi (ikisi de yazılabilir)" biçiminde olmalı`
    : `${bozuk + 1}. satır "ürün kodu, boşluk, görsel adresi" biçiminde olmalı`
}
