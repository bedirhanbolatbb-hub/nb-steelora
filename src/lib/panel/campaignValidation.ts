import { kuponKodu } from '@/lib/campaigns/kuponKodu'
import { panelSayisi } from './sayi'

/** Kampanya formu doğrulaması — panel create/update uçlarının ortak katmanı. */
export const CAMPAIGN_TYPES = [
  'discount_code',
  'cart_discount',
  'free_shipping',
  'buy_x_get_y',
  'banner',
  // Faz 17 — kapsamlı ve koşullu tipler
  'item_discount',
  'tiered_discount',
  'buy_x_get_y_scoped',
]

export const CAMPAIGN_SCOPES = [
  'cart',
  'category',
  'collection',
  'product',
  // Faz 22: hedef listesi değil, ÖLÇÜT taşıyan kapsamlar. Kapsam üyeliği
  // sepetteki kalemin o anki stok/fiyat değerinden anlık hesaplanır.
  'stock',
  'price_range',
]

/** Hedef listesi yerine ölçüt kullanan kapsamlar. */
export const OLCUT_KAPSAMLARI = ['stock', 'price_range']

/**
 * Gövdeyi doğrulayıp yazılacak satıra çevirir; hata metni döner.
 *
 * `kisiyeOzel`: kodu her müşteriye ayrı üretilen kampanya (İkinci Sipariş
 * Kuponu, issues_personal_coupons). Kendi kodu olmaz; "kod zorunlu" yüzünden
 * panelden ne kapatılabiliyor ne de oranı değiştirilebiliyordu (22 Ara 2026).
 */
export function validateCampaign(body: any, secenek: { kisiyeOzel?: boolean } = {}): {
  row?: Record<string, unknown>
  hedefler?: string[]
  kademeler?: { min_cart_amount: number; discount_value: number }[]
  error?: string
} {
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const type = typeof body?.type === 'string' ? body.type : ''
  if (!name) return { error: 'Ad zorunlu' }
  if (!CAMPAIGN_TYPES.includes(type)) return { error: 'Geçersiz kampanya tipi' }

  const code = typeof body?.code === 'string' ? kuponKodu(body.code) || null : null
  if (type === 'discount_code' && !code && !secenek.kisiyeOzel) return { error: 'İndirim kodu kampanyasında kod zorunlu' }

  const starts = body?.starts_at ? new Date(body.starts_at) : null
  const ends = body?.ends_at ? new Date(body.ends_at) : null
  if (starts && isNaN(starts.getTime())) return { error: 'Geçersiz başlangıç tarihi' }
  if (ends && isNaN(ends.getTime())) return { error: 'Geçersiz bitiş tarihi' }
  if (starts && ends && ends <= starts) return { error: 'Bitiş, başlangıçtan sonra olmalı' }

  // Okunamayan sayı sessizce boş sayılmaz: "999,90" yazılan en az sepet koşulu
  // boş kaydediliyor, kampanya her sepete uygulanıyordu (22 Ara 2026).
  const okunamayan = (
    [
      ['İndirim değeri', body?.discount_value],
      ['Min. sepet', body?.min_cart_amount],
      ['Fiyat alt sınırı', body?.hedefleme?.fiyatMin],
      ['Fiyat üst sınırı', body?.hedefleme?.fiyatMax],
      ['Stok eşiği', body?.hedefleme?.stokAzami],
      ...(Array.isArray(body?.tiers) ? body.tiers.flatMap((t: { minTutar?: unknown; oran?: unknown }) => [['Eşik tutarı', t?.minTutar], ['Eşik oranı', t?.oran]]) : []),
    ] as [string, unknown][]
  ).find(([, v]) => Number.isNaN(panelSayisi(v)))
  if (okunamayan) return { error: `${okunamayan[0]} sayı olarak okunamadı. Örnek: 999,90` }

  // Adet alanları da: "1 kez" yazılan kişi başı hak sınırsız, "1.000" yazılan
  // toplam hak 1 kaydediliyordu.
  const tamOlmayan = (
    [
      ['Min. ürün adedi', body?.min_item_count],
      ['Kişi başı hak', body?.per_user_limit],
      ['Toplam kullanım hakkı', body?.max_uses],
      ['Al (adet)', body?.buy_quantity],
      ['Öde (adet)', body?.pay_quantity],
      ['Öncelik', body?.priority],
    ] as [string, unknown][]
  ).find(([, v]) => {
    const n = panelSayisi(v)
    return n !== null && !Number.isInteger(n)
  })
  if (tamOlmayan) return { error: `${tamOlmayan[0]} tam sayı olmalı. Örnek: 50` }

  const discountValue = panelSayisi(body?.discount_value)
  if (discountValue !== null && discountValue < 0) {
    return { error: 'Geçersiz indirim değeri' }
  }
  if (body?.discount_type !== 'fixed' && discountValue !== null && discountValue > 100) {
    return { error: 'Yüzde 100’den büyük olamaz' }
  }
  // Değeri boş indirim "kaydedildi" diyor, aktif görünüyor, hiç indirim vermiyordu.
  if (['cart_discount', 'item_discount', 'discount_code'].includes(type) && !discountValue) {
    return { error: 'İndirim değeri yazın. Örnek: 25' }
  }

  const scope = CAMPAIGN_SCOPES.includes(body?.scope) ? body.scope : 'cart'
  const hedefler: string[] = Array.isArray(body?.targets)
    ? body.targets.map((t: unknown) => String(t).trim()).filter(Boolean)
    : []
  // Ölçüt kapsamlarında hedef listesi aranmaz; onun yerine sayısal ölçüt
  // doğrulanır.
  const olcut = OLCUT_KAPSAMLARI.includes(scope)
  if (scope !== 'cart' && !olcut && hedefler.length === 0) {
    return { error: 'Kapsam seçtiğiniz kampanyada en az bir hedef seçmelisiniz' }
  }

  const sayi = (v: unknown): number | null => {
    const n = panelSayisi(v)
    return n !== null && Number.isFinite(n) && n > 0 ? n : null
  }
  const stokAzami = sayi(body?.hedefleme?.stokAzami)
  const fiyatMin = sayi(body?.hedefleme?.fiyatMin)
  const fiyatMax = sayi(body?.hedefleme?.fiyatMax)

  if (scope === 'stock' && !stokAzami) {
    return { error: 'Stok kapsamında bir stok eşiği girmelisiniz (ör. 3)' }
  }
  if (scope === 'price_range' && !fiyatMin && !fiyatMax) {
    return { error: 'Fiyat aralığında en az bir sınır girmelisiniz' }
  }
  if (fiyatMin && fiyatMax && fiyatMax < fiyatMin) {
    return { error: 'Üst sınır, alt sınırdan küçük olamaz' }
  }
  const kademeler = Array.isArray(body?.tiers)
    ? body.tiers
        .map((t: any) => ({ min_cart_amount: panelSayisi(t?.minTutar) ?? 0, discount_value: panelSayisi(t?.oran) ?? 0 }))
        .filter((t: any) => Number.isFinite(t.min_cart_amount) && t.discount_value > 0)
    : []
  if (type === 'tiered_discount' && kademeler.length === 0) {
    return { error: 'Kademeli kampanyada en az bir eşik tanımlayın' }
  }

  const alAdet = panelSayisi(body?.buy_quantity) || null
  const odeAdet = panelSayisi(body?.pay_quantity) || null
  if ((type === 'buy_x_get_y' || type === 'buy_x_get_y_scoped')) {
    if (!alAdet || !odeAdet || alAdet <= odeAdet) {
      return { error: 'X al Y öde: "al" adedi "öde" adedinden büyük olmalı' }
    }
  }

  return {
    row: {
      name,
      type,
      code,
      // Ölçüt kapsamları sütuna yazılamıyor (CHECK kısıtı); 'cart' yazılıp
      // etkin kapsam metadata'ya konuyor. Motor metadata'yı önceler.
      scope: olcut ? 'cart' : scope,
      requires_code: type === 'discount_code' ? true : Boolean(body?.requires_code),
      min_item_count: panelSayisi(body?.min_item_count) || null,
      per_user_limit: panelSayisi(body?.per_user_limit) || null,
      priority: panelSayisi(body?.priority) || 100,
      combinable: Boolean(body?.combinable),
      members_only: Boolean(body?.members_only),
      first_order_only: Boolean(body?.first_order_only),
      max_discount_amount: panelSayisi(body?.max_discount_amount),
      buy_quantity: alAdet,
      pay_quantity: odeAdet,
      discount_type: body?.discount_type === 'fixed' ? 'fixed' : 'percent',
      discount_value: discountValue,
      min_cart_amount: panelSayisi(body?.min_cart_amount) ?? 0,
      max_uses: panelSayisi(body?.max_uses) || null,
      banner_text: typeof body?.banner_text === 'string' ? body.banner_text.trim() || null : null,
      banner_color: typeof body?.banner_color === 'string' ? body.banner_color.trim() || null : null,
      starts_at: starts ? starts.toISOString() : new Date().toISOString(),
      ends_at: ends ? ends.toISOString() : null,
      is_active: Boolean(body?.is_active),
      // Stok/fiyat hedeflemesi metadata.hedefleme altında tutulur — yeni
      // sütun açmaya gerek kalmadı (Faz 22).
      metadata: {
        ...(body?.metadata && typeof body.metadata === 'object' ? body.metadata : {}),
        ...(stokAzami || fiyatMin || fiyatMax
          ? {
              hedefleme: {
                ...(olcut ? { kapsam: scope === 'stock' ? 'stok' : 'fiyat_araligi' } : {}),
                ...(stokAzami ? { stokAzami } : {}),
                ...(fiyatMin ? { fiyatMin } : {}),
                ...(fiyatMax ? { fiyatMax } : {}),
              },
            }
          : {}),
      },
    },
    hedefler,
    kademeler,
  }
}

