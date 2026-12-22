/**
 * Ürün rozeti — kartta ve PDP'de TEK rozet basılır.
 *
 * Öncelik: "Son 1 adet" > elle girilmiş badge alanı > "Yeni".
 * "Yeni", ürünün kataloğa eklenme tarihine (created_at) bakar; uydurma bir
 * etiket değildir, son 14 gün içinde eklenen aktif ürünlerde çıkar.
 */
export const NEW_BADGE_DAYS = 14
export const LAST_ONE_STOCK = 1

export type ProductBadge = { label: string; tone: 'urgent' | 'custom' | 'new' }

/** Elle girilen bilinen anahtarların Türkçe karşılıkları; diğerleri olduğu gibi basılır. */
const KNOWN_BADGES: Record<string, string> = {
  new: 'Yeni',
  bestseller: 'Çok Satan',
  sale: 'İndirim',
}

/** Panelde seçilebilen rozetler — products_badge_check kısıtının izin verdiği üç değer. */
export const ROZET_SECENEKLERI = Object.entries(KNOWN_BADGES).map(([value, label]) => ({ value, label }))

export function rozetAnahtari(v: unknown): v is string {
  return typeof v === 'string' && v in KNOWN_BADGES
}

/** Son 14 günde mi eklendi. */
export function yeniMi(eklenme: string | null | undefined): boolean {
  const gecen = eklenme ? Date.now() - Date.parse(eklenme) : NaN
  return gecen >= 0 && gecen <= NEW_BADGE_DAYS * 86_400_000
}

export function resolveBadge(product: {
  trendyol_stock?: number | null
  badge?: string | null
  created_at?: string | null
}): ProductBadge | null {
  const stock = Number(product.trendyol_stock ?? 0)
  if (stock === LAST_ONE_STOCK) {
    return { label: 'Son 1 adet', tone: 'urgent' }
  }

  const custom = (product.badge ?? '').trim()
  if (custom) {
    return { label: KNOWN_BADGES[custom.toLowerCase()] ?? custom, tone: 'custom' }
  }

  return yeniMi(product.created_at) ? { label: 'Yeni', tone: 'new' } : null
}
