import { createPublicClient } from '@/lib/supabase/public'
import { aramaNormalize } from '@/lib/catalog/aramaMetni'
import {
  ALT_KATEGORILER,
  CATEGORIES,
  CIP_SAYFALARI,
  ERKEK_SAYFALARI,
  MALZEME_SAYFALARI,
  kategoriyeUyuyor,
  type CategoryChip,
  type CategoryDef,
} from '@/lib/catalog/categories'
import { LISTING_COLUMNS, kartAlanlari, listeKur, type ListeUrunu } from '@/lib/catalog/listing'
import { oneCikarilirMi } from '@/lib/catalog/oneri'
import { getGroupKey, secenekSayisiEkle } from '@/lib/catalog/variants'
import type { Product } from '@/types'

/**
 * Rehber yazısı → önerilecek ürünler ve gidilecek liste (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: son 30 günde rehberlere 25 giriş, 0 ürün görüntüleme. İlk ürün
 * kartı ortalama altı ekran aşağıdaydı ve satış sayısına göre seçiliyordu; o
 * alan bütün ürünlerde 0 olduğu için sekiz rehberde aynı ilgisiz üç ürün
 * çıkıyordu. Çelik rehberleri kaplama pirinç ve erkek zinciri öneriyor,
 * düğmeler "Tüm Ürünler"e gidiyordu.
 *
 * Konu artık yalnız BAŞLIKTAN okunur: "Çelik Küpe Nasıl Seçilir" küpe, "Çelik
 * Takı Kararır mı" bütün çelik takılar içindir. Gövdedeki kelime sayımı genel
 * yazıyı da en çok geçen türe bağlıyordu.
 */
export type YaziKonusu = {
  tur: CategoryDef | null
  /** Çelik, kararma, su ve alerji yazılarında yalnız çelik ürün önerilir. */
  celik: boolean
  /** Başlıktaki tek model ("İtalyan", "charm"); liste sayfasındaki çiple aynı. */
  cip: CategoryChip | null
  erkek: boolean
  harf: boolean
  baslik: string
  dugme: string
  adres: string
}

const TURLER = [...ALT_KATEGORILER, ...CATEGORIES].filter((k) => k.patterns)

/** Başlıkta ürün adındakinden başka geçen model: "zincir modelleri", "zincir çeşitleri". */
const KONU_CIPLERI: Record<string, RegExp> = { zincir: /\bzincir (?:model|cesit|tur|isim)/ }

/** Başlıkta ürün türü geçmeyen ya da kendi sayfası seçki olan konular (23 Ara 2026). */
const SECKI_KONULARI = [
  { desen: /\b(?:helix|kulak|conch|daith|rook)\b.*\bpiercing/, baslik: 'Kulak piercing modelleri', adres: '/koleksiyon/kulak-piercing' },
  { desen: /\b(?:dogum|zirkon) tas|\btas kesim/, baslik: 'Taşlı kolye modelleri', adres: '/kategori/tasli-kolye' },
  { desen: /\bgercek inci/, baslik: 'İnci kolye modelleri', adres: '/kategori/inci-kolye' },
  { desen: /\b(?:cicek|hayvan)\b.*\bsembol/, baslik: 'Charm bileklik modelleri', adres: '/koleksiyon/charm-bileklikler' },
  { desen: /\btaki seti/, baslik: 'Takı seti modelleri', adres: '/kategori/setler' },
  { desen: /\berkek kupe/, baslik: 'Erkek takı modelleri', adres: '/kategori/erkek' },
  { desen: /\bgumus rengi mi|\bbros nasil/, baslik: 'Kolye modelleri', adres: '/kategori/kolye' },
  { desen: /^titanyum/, baslik: '316L çelik takı modelleri', adres: '/koleksiyon/316l-celik-takilar' },
  { desen: /\bgercek gumus/, baslik: 'Gümüş renkli çelik takı modelleri', adres: '/koleksiyon/gumus-renkli-celik-takilar' },
  { desen: /\belbise reng/, baslik: 'Takı seti modelleri', adres: '/kategori/setler' },
  { desen: /\btaki hediye/, baslik: 'Hediye favorileri', adres: '/koleksiyon/hediye-favorileri' },
  { desen: /^nazar boncugu/, baslik: 'Charm bileklik modelleri', adres: '/koleksiyon/charm-bileklikler' },
]

export function yaziKonusu(yaziBasligi: string): YaziKonusu {
  const metin = aramaNormalize(yaziBasligi)
  const tur = TURLER.find((k) => k.patterns!.some((d) => metin.includes(aramaNormalize(d)))) ?? null
  const celik = /celik|316l|paslanmaz|karar|suya|terletmeyen|saglik|nikel|alerji|uzun omurlu/.test(metin)
  // "Halka, Çivi ve Sallantı" gibi birkaç modeli sayan başlık tek modele daralmaz.
  const cipler = tur?.chips?.filter((c) => c.desen.test(metin) || KONU_CIPLERI[c.value]?.test(metin)) ?? []
  const cip = cipler.length === 1 ? cipler[0] : null
  const erkek = /\berkek/.test(metin)

  let baslik = 'Seçkiden modeller'
  let dugme = 'Tüm ürünleri görün'
  let adres = '/urunler'
  // Modelin (şahmeran bileklik) ya da erkek türünün (erkek kolye) kendi sayfası
  // varsa süzgeçli adres yerine oraya gidilir.
  const kendiSayfasi = !tur
    ? undefined
    : erkek
      ? ERKEK_SAYFALARI.find((s) => s.patterns![0] === tur.patterns![0])
      : CIP_SAYFALARI.find((s) => s.ust === tur.slug && s.cip === cip?.value)
  const secki = cip ? undefined : SECKI_KONULARI.find((s) => s.desen.test(metin))
  if (secki) {
    baslik = secki.baslik
    dugme = `${baslik}ni görün`
    adres = secki.adres
  } else if (kendiSayfasi) {
    baslik = `${kendiSayfasi.title.charAt(0)}${kendiSayfasi.title.slice(1).toLocaleLowerCase('tr-TR')} modelleri`
    dugme = `${baslik}ni görün`
    adres = `/kategori/${kendiSayfasi.slug}`
  } else if (tur) {
    const celikSayfasi = celik ? MALZEME_SAYFALARI.find((m) => m.ust === tur.slug && m.malzeme === 'celik') : undefined
    const ad = [cip?.label, (celikSayfasi ?? tur).title].filter(Boolean).join(' ')
    // "Çelik küpe modelleri": yalnız ilk harf büyük.
    baslik = `${ad.charAt(0)}${ad.slice(1).toLocaleLowerCase('tr-TR')} modelleri`
    dugme = `${baslik}ni görün`
    // Charm modellerinin sayfası seçkidir; süzgeçli adres arama motoruna kapalı.
    adres =
      cip?.value === 'charm'
        ? '/koleksiyon/charm-bileklikler'
        : `/kategori/${(celikSayfasi ?? tur).slug}${cip ? `?tip=${cip.value}` : ''}`
  } else if (celik) {
    baslik = '316L çelik takılar'
    dugme = '316L çelik takıları görün'
    adres = '/koleksiyon/316l-celik-takilar'
  }

  return { tur, celik, cip, erkek, harf: /\bharf/.test(metin), baslik, dugme, adres }
}

export type RehberUrunu = ListeUrunu & { trendyol_barcode?: string | null }

/** Satıştaki ürünler. Yalnız sayfa üretilirken okunur (yazılar 24 saat önbellekte). */
export async function rehberKatalogu(): Promise<RehberUrunu[]> {
  const { data, error } = await createPublicClient()
    .from('products_display')
    .select(`${LISTING_COLUMNS}, is_featured, trendyol_title, trendyol_barcode`)
  if (error) throw new Error(`Rehber ürünleri okunamadı: ${error.message}`)
  return (data ?? []) as unknown as RehberUrunu[]
}

/**
 * Yazıda elle seçilen ürünler: içeriğin herhangi bir yerine
 * "[urunler: NBB013, NBK197]" yazılır (panel → Blog). Kod barkoddur; ölçülü
 * üründe tireden önceki kısmı yeter (NBY033). İşaret sayfada görünmez.
 */
export function elleSecilenler(html: string): { icerik: string; kodlar: string[] } {
  const kodlar: string[] = []
  const icerik = html.replace(/(?:<p[^>]*>\s*)?\[[uü]r[uü]nler:([^\]]*)\](?:\s*<\/p>)?/gi, (_, liste: string) => {
    kodlar.push(...(liste.toUpperCase().match(/[A-Z0-9-]{3,}/g) ?? []))
    return ''
  })
  return { icerik, kodlar }
}

/**
 * Yazıya gömülen araç (22 Ara 2026): "[arac: yuzuk-olcer]" yazılan yerde sayfa o
 * aracı basar (app/(store)/blog/[slug] ARACLAR). Tanınmayan ad hiçbir şey basmaz.
 */
export function aracaBol(html: string): { once: string; arac: string | null; sonra: string } {
  const m = html.match(/(?:<p[^>]*>\s*)?\[ara[cç]:\s*([a-z-]+)\s*\](?:\s*<\/p>)?/i)
  if (!m || m.index === undefined) return { once: html, arac: null, sonra: '' }
  return { once: html.slice(0, m.index), arac: m[1].toLowerCase(), sonra: html.slice(m.index + m[0].length) }
}

/**
 * Yazının kartları: önce elle seçilenler (yazılan sırayla, tükenen atlanır),
 * sonra konuya uyanlar, liste sayfalarının "Önerilen" sırasıyla (öne çıkan →
 * stoğu birden çok → yeni). Erkek modelleri, tek harfli takılar ve piercing
 * yalnız onları anlatan yazıda önerilir. Uyan ürün azsa liste kısa kalır; konu
 * dışı ürünle doldurulmaz.
 *
 * @param sira yazının aynı listeye giden yazılar içindeki yeri: her yazı
 *             listenin sıradaki dilimini alır, dokuz çelik rehberi aynı altı
 *             ürünü göstermez.
 */
export function konununUrunleri(
  katalog: RehberUrunu[],
  konu: YaziKonusu,
  adet: number,
  { sira = 0, kodlar = [] }: { sira?: number; kodlar?: string[] } = {}
): Product[] {
  // Ölçülü üründe kapak, stoğu en çok olan ölçüdür.
  const stokta = katalog
    .filter((u) => Number(u.trendyol_stock) > 0)
    .sort((a, b) => Number(b.trendyol_stock) - Number(a.trendyol_stock))
  // Birkaç barkod Trendyol'da küçük harfle yazılı (nbkp093); işaretteki kodlar büyük harftir.
  const barkod = (u: RehberUrunu) => (u.trendyol_barcode ?? '').toUpperCase()
  const elle = kodlar.flatMap((kod) => stokta.find((u) => barkod(u) === kod || barkod(u).startsWith(`${kod}-`)) ?? [])
  const uygun = stokta.filter(
    (u) =>
      oneCikarilirMi(u) &&
      (konu.tur ? kategoriyeUyuyor(konu.tur, u) : !/piercing/i.test(String(u.trendyol_category))) &&
      (!konu.celik || u.material_type === 'stainless_steel') &&
      konu.erkek === (u.gender === 'men') &&
      konu.harf === /\bharf/i.test(String(u.display_title))
  )
  const { cards } = listeKur(
    uygun,
    { tip: konu.cip?.value },
    { renkler: new Map(), kampanyaOrani: null, cipler: konu.tur?.chips, setlerGeride: true }
  )
  const bas = cards.length > adet ? (sira * adet) % cards.length : 0
  const konudan = [...cards.slice(bas), ...cards.slice(0, bas)].map((c) => c.product)
  const modeller = new Map<string, RehberUrunu>()
  for (const u of [...elle, ...konudan]) if (!modeller.has(getGroupKey(u))) modeller.set(getGroupKey(u), u)
  return secenekSayisiEkle([...modeller.values()].slice(0, adet).map(kartAlanlari), katalog) as unknown as Product[]
}

/**
 * İçeriği ikinci bölümün başından ayırır; araya ürün kartları girer. Okur ilk
 * bölümü (yazının kısa cevabı) bitirmiştir. İkinci başlık bir kutunun ya da
 * listenin içindeyse HTML bölünmez.
 */
export function icerigiBol(html: string): [string, string] {
  const ikinci = [...html.matchAll(/<h2[\s>]/gi)][1]?.index
  if (!ikinci) return [html, '']
  const ilk = html.slice(0, ikinci)
  const say = (desen: RegExp) => (ilk.match(desen) ?? []).length
  const acikKutu = say(/<(div|section|article|ul|ol|table|blockquote)[\s>]/gi) !== say(/<\/(div|section|article|ul|ol|table|blockquote)>/gi)
  return acikKutu ? [html, ''] : [ilk, html.slice(ikinci)]
}

/**
 * Okuma süresi (dakika), dakikada 200 kelimeyle. Elle yazılan alan 120 kelimelik
 * yazıya "5 dk okuma" diyordu (altı yazı).
 */
export function okumaSuresi(html: string | null | undefined): number {
  const kelime = (html ?? '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(kelime / 200))
}

/** Yazının, aynı listeye giden yazılar içindeki yeri (bkz. konununUrunleri `sira`). */
export function konudakiYeri(yazilar: { slug: string; title: string }[], slug: string): number {
  const yazi = yazilar.find((y) => y.slug === slug)
  if (!yazi) return 0
  const { adres } = yaziKonusu(yazi.title)
  return yazilar.filter((y) => yaziKonusu(y.title).adres === adres).findIndex((y) => y.slug === slug)
}

/**
 * "Diğer yazılar": önce aynı konudakiler, sonra kalanlar. Sıra bulunulan yazının
 * ardından gelenlerle başlar ve döner; hep en yeni üç yazı gösterildiği için
 * eski yazılara sitede tek bağlantı kalıyordu. Son yer listede hemen ardından
 * gelen yazınındır (22 Ara 2026): konusunda tek kalan yazı (küpe, yüzük) da her
 * zaman bir öncekinden bağlantı alır.
 */
export function digerYazilar<T extends { slug: string; title: string }>(yazilar: T[], slug: string, adet: number): T[] {
  const i = yazilar.findIndex((y) => y.slug === slug)
  if (i < 0) return yazilar.slice(0, adet)
  const konu = yaziKonusu(yazilar[i].title)
  const ayni = (y: T) => {
    const k = yaziKonusu(y.title)
    return konu.tur ? k.tur === konu.tur : !k.tur && k.celik === konu.celik
  }
  const sirali = [...yazilar.slice(i + 1), ...yazilar.slice(0, i)]
  const secilen = [...sirali.filter(ayni), ...sirali.filter((y) => !ayni(y))].slice(0, adet - 1)
  const ardindan = sirali.find((y) => !secilen.includes(y))
  return ardindan ? [...secilen, ardindan] : secilen
}
