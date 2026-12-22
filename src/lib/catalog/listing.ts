import { yeniMi } from './badge'
import { LISTE_PARAMETRELERI } from './listeAdresi'
import { kategoriBul, kategoriyeUyuyor, urunCipleri, type CategoryChip, type CategoryDef } from './categories'
import { fiyatKovalari, gosterilenFiyat, type FiyatKovasi } from './fiyatKovalari'
import { MALZEME_SUZGECI, karmaSetMi } from './material'
import { renkSecenekleri, renkeGoreSuz, type RenkGrubu } from './renk'
import { getGroupKey, groupProducts, type GroupableProduct, type ProductGroup } from './variants'

export const PER_PAGE = 24

/** Kart ve gruplama için gereken alanlar — açıklama gibi ağır kolonlar çekilmez. */
export const LISTING_COLUMNS =
  'id, slug, display_title, display_price, display_images, trendyol_stock, trendyol_category, gender, badge, avg_rating, review_count, created_at, variant_label, material_type'

export type ListingCard<T extends GroupableProduct = GroupableProduct> = {
  product: T
  optionCount: number
}

const KART_ALANLARI = LISTING_COLUMNS.split(', ')

/**
 * Yalnız kartın alanları: sıralama ve eşleştirme için çekilenler tarayıcıya
 * gitmez. Kart en çok iki kare gösterir (kapak + imleç gelince); kalan görsel
 * adresleri sayfa kaynağını büyütmesin. "Yeni" rozetine burada karar verilir:
 * tarayıcı karar verince önbellekteki listenin rozeti 14. günde uyuşmuyor,
 * React listeyi baştan çiziyordu (#418).
 */
export function kartAlanlari<T extends GroupableProduct>(urun: T): T {
  const kart = Object.fromEntries(KART_ALANLARI.map((alan) => [alan, urun[alan]]))
  return {
    ...kart,
    badge: urun.badge || (yeniMi(urun.created_at as string | null) ? 'new' : null),
    created_at: null,
    display_images: ((urun.display_images as string[] | null) ?? []).slice(0, 2),
  } as unknown as T
}

/**
 * "Önerilen" sıralamada setleri ilk satırların ARKASINA alır (24 Kas 2026
 * tasarım denetimi).
 *
 * KUSUR: /urunler ilk dokuz kartını setlerle açıyordu (en son eklenenler
 * onlar). Set kapakları üç fotoğraflı kolaj; liste, tek ürünlü sade karelerle
 * değil kalabalık kolajlarla başlıyor, tek parça arayan müşteri aradığını ilk
 * ekranda göremiyordu. Hiçbir ürün gizlenmez: ilk `onde` kart tekli ürün,
 * ardından setler, sonra kalanlar — kendi sıralarıyla.
 *
 * Yalnız varsayılan sıralamada kullanılır; müşteri "En Yeni" ya da fiyat
 * seçtiyse sıra onundur. Set tanımı menüdeki Setler kategorisiyle aynı
 * (adında "set" geçenler — lib/catalog/categories).
 */
export function setleriGeriAl<T extends GroupableProduct>(
  gruplar: ProductGroup<T>[],
  onde = 12
): ProductGroup<T>[] {
  const setMi = (g: ProductGroup<T>) => /set/i.test(String((g.cover as { display_title?: string | null }).display_title ?? ''))
  const tekler = gruplar.filter((g) => !setMi(g))
  const setler = gruplar.filter(setMi)
  if (setler.length === 0 || tekler.length === 0) return gruplar
  return [...tekler.slice(0, onde), ...setler, ...tekler.slice(onde)]
}

/**
 * Parametreye göre süzer; bilinmeyen değer listeyi değiştirmez. Karma hediye
 * seti (bkz. material.ts karmaSetMi) kaplama parça taşıdığı için "kaplama"da
 * çıkar, tamamı çelik olmadığı için "çelik"te çıkmaz.
 */
export function malzemeyeGoreSuz<T extends GroupableProduct>(urunler: T[], deger: string | undefined): T[] {
  const m = MALZEME_SUZGECI.find((x) => x.value === deger)
  if (!m) return urunler
  return urunler.filter(
    (u) => u.material_type === m.tip || (m.value === 'kaplama' && karmaSetMi(u.material_type as string | null, u.trendyol_category))
  )
}

export type ListeUrunu = GroupableProduct & {
  is_featured?: boolean | null
  trendyol_title?: string | null
}

export type ListeParametreleri = Partial<Record<(typeof LISTE_PARAMETRELERI)[number], string>>
/** Adresin ham sorgusu (Next `searchParams`). */
export type ListeSorgusu = Record<string, string | string[] | undefined>

/** Adresteki liste parametreleri. Aynı ad iki kez yazıldıysa ilki geçer. */
export function listeParametreleri(sp: ListeSorgusu): ListeParametreleri {
  const p: ListeParametreleri = {}
  for (const ad of LISTE_PARAMETRELERI) {
    const deger = [sp[ad]].flat()[0]
    if (deger) p[ad] = deger
  }
  return p
}

/** Sayfa numarası; "abc", "0" ve "-1" birinci sayfadır. */
export const sayfaNo = (p: ListeParametreleri) => Math.max(1, parseInt(p.sayfa ?? '', 10) || 1)

/** Seçenek ve ÖTEKİ süzgeçler uygulanmışken kalan kart sayısı. */
export type SuzgecSecenegi = { value: string; label: string; adet: number }

/**
 * Süzgeçli listenin tek hesabı: /urunler ve bütün /kategori sayfaları
 * (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSURLAR: fiyat sorguda, malzeme ve renk bellekte süzülüyordu;
 * seçenekler fiyatla daralmış listeden çıktığı için fiyat seçilince Malzeme ve
 * Renk bölümleri kayboluyor, aralıklar yeniden bölünüyordu. 343 süzgeç
 * birleşiminin 89'u 0 ürün veriyordu ve hangisinin boş olduğu yazmıyordu.
 * "Önerilen" sıralama kategorilerde "En yeni"nin aynısıydı.
 *
 * Artık seçenekler süzülmemiş listeden (`taban`) çıkar ve yerinde durur; sayı
 * öteki süzgeçlerle hesaplanır, 0 olan seçenek basılmaz. Ek sorgu yok.
 */
export function listeKur<T extends ListeUrunu>(
  taban: T[],
  p: ListeParametreleri,
  secenek: {
    renkler: ReadonlyMap<string, RenkGrubu>
    kampanyaOrani: number | null
    /** Kategori süzgeci; yalnız /urunler verir. */
    kategoriler?: CategoryDef[]
    cipler?: CategoryChip[]
    /** Önerilen sırada setleri ilk satırların arkasına alır (setleriGeriAl). */
    setlerGeride?: boolean
  }
) {
  const { renkler: renkHaritasi, kampanyaOrani, kategoriler = [], cipler = [] } = secenek
  // Sayılar için liste defalarca süzülüyor; ürün başına bir kez hesaplanır.
  const bilgiler = new Map(
    taban.map((u) => [
      u.id,
      {
        kart: getGroupKey(u),
        fiyat: gosterilenFiyat(Number(u.display_price) || 0, kampanyaOrani),
        zaman: Date.parse(u.created_at ?? '') || 0,
        cipler: urunCipleri(cipler, u),
      },
    ])
  )
  const bilgi = (u: T) => bilgiler.get(u.id)!
  const kategoriyeGore = (l: T[], def: CategoryDef | undefined) =>
    def ? malzemeyeGoreSuz(l.filter((u) => kategoriyeUyuyor(def, u)), def.malzeme) : l
  const tipeGore = (l: T[], deger: string | undefined) =>
    deger && cipler.some((c) => c.value === deger) ? l.filter((u) => bilgi(u).cipler.includes(deger)) : l
  const fiyataGore = (l: T[], min: string | undefined, max: string | undefined) => {
    const [alt, ust] = [parseFloat(min ?? '') || 0, parseFloat(max ?? '') || Infinity]
    return l.filter((u) => bilgi(u).fiyat >= alt && bilgi(u).fiyat < ust)
  }

  const kategori = kategoriler.length > 0 && p.kategori ? kategoriBul(p.kategori) : undefined
  /** `haric` dışındaki süzgeçler: bir bölümün sayıları kendi seçiminden etkilenmez. */
  const suz = (haric?: 'kategori' | 'tip' | 'malzeme' | 'renk' | 'fiyat') => {
    let l = taban
    if (haric !== 'kategori') l = kategoriyeGore(l, kategori)
    if (haric !== 'tip') l = tipeGore(l, p.tip)
    if (haric !== 'malzeme') l = malzemeyeGoreSuz(l, p.malzeme)
    if (haric !== 'renk') l = renkeGoreSuz(l, renkHaritasi, p.renk)
    if (haric !== 'fiyat') l = fiyataGore(l, p.min_fiyat, p.max_fiyat)
    return l
  }
  const kartSayisi = (l: T[]) => new Set(l.map((u) => bilgi(u).kart)).size
  const say = <S extends { value: string }>(liste: S[], secili: string | undefined, kalan: T[], suzgec: (l: T[], deger: S) => T[]) =>
    liste
      .map((s) => ({ ...s, adet: kartSayisi(suzgec(kalan, s)) }))
      .filter((s) => s.adet > 0 || s.value === secili)

  const malzemeVar = MALZEME_SUZGECI.filter((m) => malzemeyeGoreSuz(taban, m.value).length > 0).map(({ value, label }) => ({ value, label }))
  const fiyatlar = [...new Map([...bilgiler.values()].map((x) => [x.kart, x.fiyat])).values()]
  const aralikDegeri = (a: { min?: string; max?: string }) => `${a.min ?? ''}-${a.max ?? ''}`

  // ── Sıra ── eşitlikte yeni olan, sonra kimlik: aynı adres hep aynı listeyi verir.
  const yeniOnce = (x: T, y: T) => bilgi(y).zaman - bilgi(x).zaman || (x.id < y.id ? -1 : 1)
  const oneCikan = (u: T) => (u.is_featured ? 2 : 0) + (Number(u.trendyol_stock) > 1 ? 1 : 0)
  const once: Record<string, (x: T, y: T) => number> = {
    yeni: () => 0,
    'fiyat-artan': (x, y) => bilgi(x).fiyat - bilgi(y).fiyat,
    'fiyat-azalan': (x, y) => bilgi(y).fiyat - bilgi(x).fiyat,
  }
  const siralama = p.siralama && Object.hasOwn(once, p.siralama) ? p.siralama : ''
  // Önerilen: panelde "öne çıkan" işaretliler, sonra stoğu birden çok olanlar.
  const karsilastir = siralama ? once[siralama] : (x: T, y: T) => oneCikan(y) - oneCikan(x)
  let gruplar = groupProducts([...suz()].sort((x, y) => karsilastir(x, y) || yeniOnce(x, y)))
  if (secenek.setlerGeride && !siralama) gruplar = setleriGeriAl(gruplar)
  // Tükenen, hangi sıralama seçilirse seçilsin en sonda.
  const stokta = (g: ProductGroup<T>) => Number(g.cover.trendyol_stock) > 0
  gruplar = [...gruplar.filter(stokta), ...gruplar.filter((g) => !stokta(g))]

  const sayfa = sayfaNo(p)
  return {
    cards: gruplar
      .slice((sayfa - 1) * PER_PAGE, sayfa * PER_PAGE)
      .map((g): ListingCard<T> => ({ product: kartAlanlari(g.cover), optionCount: g.optionCount })),
    total: gruplar.length,
    sayfa,
    totalPages: Math.max(1, Math.ceil(gruplar.length / PER_PAGE)),
    /** Seçili kategorinin adı; "?kategori=kolye" de listede işaretli görünür. */
    kategori: kategori?.title,
    kategoriler: say(
      kategoriler.map((k) => ({ value: k.title, label: k.title })),
      kategori?.title,
      suz('kategori'),
      (l, s) => kategoriyeGore(l, kategoriBul(s.value))
    ),
    cipler: say(
      cipler.map(({ value, label }) => ({ value, label })),
      p.tip,
      suz('tip'),
      (l, s) => tipeGore(l, s.value)
    ),
    // Listede tek malzeme ya da tek renk varsa süzgeç basılmaz.
    malzemeler: malzemeVar.length > 1 ? say(malzemeVar, p.malzeme, suz('malzeme'), (l, s) => malzemeyeGoreSuz(l, s.value)) : [],
    renkler: say(renkSecenekleri(taban, renkHaritasi), p.renk, suz('renk'), (l, s) => renkeGoreSuz(l, renkHaritasi, s.value)),
    fiyatlar: say(
      fiyatKovalari(fiyatlar).map((k) => ({ ...k, value: aralikDegeri(k) })),
      aralikDegeri({ min: p.min_fiyat, max: p.max_fiyat }),
      suz('fiyat'),
      (l, k: FiyatKovasi & { value: string }) => fiyataGore(l, k.min, k.max)
    ),
  }
}

/**
 * Son sayfadan sonrasının adresi (süzgeçler korunur); sayfa listedeyse null.
 * Ürün azaldıkça eski sayfa numaraları boş liste ve "ürün bulamadık" veriyordu.
 */
export function sonSayfaAdresi(yol: string, p: ListeParametreleri, totalPages: number): string | null {
  if (sayfaNo(p) <= totalPages) return null
  const q = new URLSearchParams(p)
  q.delete('sayfa')
  if (totalPages > 1) q.set('sayfa', String(totalPages))
  return q.size > 0 ? `${yol}?${q}` : yol
}
