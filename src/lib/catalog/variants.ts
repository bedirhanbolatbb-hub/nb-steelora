/**
 * Varyant gruplama — yalnızca görüntüleme katmanı.
 * DB'de grup tablosu yok; gruplar her istekte ürün alanlarından türetilir.
 * Ürün slug/URL'leri ve sepete eklenen id etkilenmez.
 *
 * Grup anahtarı: normalize(görünen başlık) + kategori + fiyat + gender.
 * Dördü de aynı olmayan ürünler ayrı kart kalır — farklı fiyatlı aynı-başlık
 * grupları (ör. "Erkek Çelik Bileklik 19 cm") bu yüzden gruplanmaz.
 */

export type GroupableProduct = {
  id: string
  slug?: string | null
  display_title?: string | null
  display_price?: number | string | null
  trendyol_category?: string | null
  trendyol_stock?: number | null
  gender?: string | null
  created_at?: string | null
  variant_label?: string | null
  [key: string]: unknown
}

export type ProductGroup<T extends GroupableProduct = GroupableProduct> = {
  key: string
  cover: T
  members: T[]
  /** Kapak dışındaki üye sayısı — kartta "+N seçenek" olarak basılır. */
  optionCount: number
}

/**
 * Harf takısında harf, adın sonuna yazılır (panel → ürün adı): "Balon Harf
 * Kolye — Gold · A" (22 Ara 2026). Ayrı alan yok; harf böylece ürün sayfasına,
 * sepete, siparişe, e-postaya ve beslemeye kendiliğinden girer. Gruplama eke
 * bakmaz: aynı kolyenin harfleri tek kartta kalır.
 */
const SECENEK_EKI = /\s*·\s*([A-ZÇĞİÖŞÜ])$/

/** Adın sonundaki harf; yoksa null. */
export const adHarfi = (ad: string | null | undefined): string | null =>
  String(ad ?? '').trim().match(SECENEK_EKI)?.[1] ?? null

/** Kartta yazan ad: grubu temsil eden kartta kapağın harfi yazılmaz. */
export const kartAdi = (ad: string | null | undefined, digerSecenek = 1): string =>
  digerSecenek > 0 ? String(ad ?? '').trim().replace(SECENEK_EKI, '') : String(ad ?? '')

/**
 * Ekranda satır başı tireyle ya da tek harfle başlamasın: "Balon Harf Kolye —",
 * "Gümüş Rengi · A". Yalnız görünen metinde; arama, bağlantı ve şemada değil.
 */
export const adSatiri = (ad: string): string =>
  ad.replace(/ — /g, '\u00a0— ').replace(/ · (\S)$/, '\u00a0·\u00a0$1')

/**
 * Ürün sayfasının büyük başlığı renksiz okunur; renk hemen altındaki satırda yazar
 * (27 Ara 2026, BB: "sade, elit"). "Balon Harf Kolye — Gümüş Rengi · A" →
 * ad "Balon Harf Kolye · A", renk "Gümüş rengi". Metal rengi taşımayan ad olduğu gibi kalır.
 */
export function adVeRenk(ad: string): { ad: string; renk: string | null } {
  const m = ad.match(/^(.+?) — (Altın|Gümüş) Rengi( · .+)?$/)
  return m ? { ad: `${m[1]}${m[3] ?? ''}`, renk: `${m[2]} rengi` } : { ad, renk: null }
}

/** trim + Türkçe-duyarlı küçük harf + çoklu boşluğu tekle. */
export function normalizeTitle(title: string | null | undefined): string {
  return (title ?? '')
    .trim()
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

/**
 * Pazaryeri kategorisinin takı türü: "Çelik Kolye" ve "Bijuteri Kolye" → "Kolye".
 * Aynı zincir iki kayıtta iki ayrı pazaryeri kategorisiyle duruyor (NBK035 ile
 * NBK141); müşteri bu ayrımı görmez, tek kartta toplanırlar (22 Ara 2026).
 */
export const takiTuru = (kategori: string | null | undefined): string =>
  (kategori ?? '').trim().replace(/^(Çelik|Bijuteri)\s+/, '')

export function getGroupKey(product: GroupableProduct): string {
  const title = normalizeTitle(kartAdi(product.display_title))
  const category = takiTuru(product.trendyol_category)
  const price = Number(product.display_price ?? 0).toFixed(2)
  const gender = product.gender ?? ''
  return `${title}|${category}|${price}|${gender}`
}

/**
 * Kapak seçimi — hem vitrin kartının hem canonical'ın hedefi (Faz 18).
 *
 * Eskiden kural "stoğu en yüksek üye, eşitlikte en yeni" idi. Stok her Trendyol
 * senkronunda değişiyor; kapak oynayınca canonical hedefi de oynardı ve arama
 * motoru grubun hangi sayfasını tercih ettiğimizi hiç öğrenemezdi. Artık:
 *
 *  1) stokta olan üye önce (0/var ikilisi — miktar DEĞİL, yalnız var/yok),
 *  2) sonra EN ESKİ üye (created_at artan) — grubun indeks geçmişi en uzun,
 *     dışarıdan en çok bağlantı almış sayfası odur,
 *  3) eşitlikte slug alfabetik — sonuç her koşuda birebir aynı.
 *
 * Not: pasife alma stoğu biten ürünü zaten katalogdan düşürüyor, yani bugün
 * aktif ürünlerin tamamının stoğu > 0. (1) bu yüzden pratikte hiç devreye
 * girmiyor; ileride stok 0 ürün aktif kalırsa kapağın tükenmiş sayfaya
 * düşmemesi için duruyor.
 */
export function compareForCover(a: GroupableProduct, b: GroupableProduct): number {
  const stokA = (Number(a.trendyol_stock) || 0) > 0 ? 1 : 0
  const stokB = (Number(b.trendyol_stock) || 0) > 0 ? 1 : 0
  if (stokA !== stokB) return stokB - stokA

  const yasA = new Date(a.created_at ?? 0).getTime()
  const yasB = new Date(b.created_at ?? 0).getTime()
  if (yasA !== yasB) return yasA - yasB

  return String(a.slug ?? '').localeCompare(String(b.slug ?? ''))
}

/** Grubun kapağı — canonical hedefi olarak da kullanılır. */
export function pickCover<T extends GroupableProduct>(members: T[]): T | null {
  if (members.length === 0) return null
  return [...members].sort(compareForCover)[0]
}

/**
 * Ürün listesini gruplar. Grupların sırası, girdideki ilk üyenin sırasıdır —
 * böylece sayfanın mevcut sıralaması (fiyat, tarih vb.) korunur.
 */
export function groupProducts<T extends GroupableProduct>(products: T[]): ProductGroup<T>[] {
  const groups = new Map<string, T[]>()

  for (const product of products) {
    const key = getGroupKey(product)
    const bucket = groups.get(key)
    if (bucket) bucket.push(product)
    else groups.set(key, [product])
  }

  return [...groups.entries()].map(([key, members]) => {
    const sorted = [...members].sort(compareForCover)
    return {
      key,
      cover: sorted[0],
      members: sorted,
      optionCount: sorted.length - 1,
    }
  })
}

/** Etiket çipi yalnız üyeleri ayırt eden bir variant_label varsa gösterilir. */
export function hasDistinctLabels(members: GroupableProduct[]): boolean {
  const labels = members.map((m) => (m.variant_label ?? '').trim()).filter(Boolean)
  return labels.length === members.length && new Set(labels).size > 1
}

/**
 * Ürünlere "kaç seçenek daha var" bilgisini (`option_count`) ekler. Liste
 * sayfaları bunu gruplarken buluyor; ana sayfa, seçki ve rehber kartları tek tek
 * seçildiği için "4 seçenek" yazmıyordu ve sepete ekleme düğmesi seçeneği
 * sormadan kapaktaki ölçüyü ya da harfi ekliyordu (22 Ara 2026).
 */
export function secenekSayisiEkle<T extends GroupableProduct>(
  urunler: T[],
  katalog: GroupableProduct[]
): (T & { option_count: number })[] {
  const uye = new Map<string, number>()
  for (const u of katalog) uye.set(getGroupKey(u), (uye.get(getGroupKey(u)) ?? 0) + 1)
  return urunler.map((u) => ({ ...u, option_count: Math.max(0, (uye.get(getGroupKey(u)) ?? 1) - 1) }))
}
