/**
 * orders satırının, sipariş SONRASI işlerin (posta, takip sayfası, iade, panel)
 * okuduğu alanları (22 Ara 2026).
 *
 * Tek yerde dursun diye ayrı ve bağımlılıksız: saf hesaplar (tutarlar,
 * takipDurumu, havaleIadesi) hem sunucuda hem tarayıcıda çalışır. Alanların
 * hepsi isteğe bağlı: çağıran yalnız gerekli sütunları seçebilir.
 */

export type SiparisKalemi = {
  productId?: string | null
  product_id?: string | null
  name?: string | null
  quantity?: number | string | null
  price?: number | string | null
}

export type SiparisAdresi = {
  full_name?: string | null
  /** Hesap silmede yazılan anonim kayıtta alan adı böyle (lib/account/hesapSilme). */
  fullName?: string | null
  phone?: string | null
  address?: string | null
  neighborhood?: string | null
  district?: string | null
  city?: string | null
  zip_code?: string | null
}

/** Siparişten tek tek çıkarılmış ürün (lib/orders/kismiIptal). */
export type IptalKalemi = {
  productId?: string | null
  ad?: string | null
  adet?: number | null
  iadeTutari?: number | null
  zaman?: string | null
  sebep?: string | null
  saglayici?: string | null
  /** Havalede: tutarın müşterinin hesabına bankadan gönderildiği an. */
  gonderildi_at?: string | null
}

export type SiparisMetadata = {
  odeme_yontemi?: string | null
  havale?: {
    alici?: string | null
    banka?: string | null
    iban?: string | null
    iban_bicimli?: string | null
    tutar?: number | null
    kampanya_indirimi?: number | null
    indirim?: { oran?: number | null; tutar?: number | null } | null
    son_odeme?: string | null
    odeme_onaylandi?: string | null
  } | null
  kart?: {
    saglayici?: string | null
    durum?: string | null
    odendi_at?: string | null
    sonuc_at?: string | null
    banka_kodu?: string | null
    banka_mesaji?: string | null
    neden?: string | null
  } | null
  sozlesme_onayi?: { surum?: string | null; onaylandiginda?: string | null } | null
  iptal_kalemler?: IptalKalemi[] | null
  /** Satılan ama stokta olmayan adet, ürün kimliğine göre (lib/orders/stokEksigi). */
  stok_eksik?: Record<string, number> | null
  bildirim?: Record<string, string> | null
  kisisel_kupon_id?: string | null
}

export type SiparisSatiri = {
  id?: string | null
  order_number: string
  status?: string | null
  user_id?: string | null
  guest_email?: string | null
  items?: unknown
  subtotal?: number | string | null
  shipping_cost?: number | string | null
  discount_amount?: number | string | null
  total?: number | string | null
  shipping_address?: SiparisAdresi | null
  gift_note?: string | null
  tracking_number?: string | null
  applied_campaign_id?: string | null
  iyzico_payment_id?: string | null
  payment_refunded_at?: string | null
  /** Teslim postasının (değerlendirme daveti) gittiği an; damgalardan (Faz 29) eskidir. */
  review_invite_sent_at?: string | null
  created_at?: string | null
  metadata?: SiparisMetadata | null
}

/** Ürün satırları; eski iyzico kayıtlarındaki KARGO sözde kalemi elenir. */
export function siparisKalemleri(items: unknown): SiparisKalemi[] {
  if (!Array.isArray(items)) return []
  return (items as SiparisKalemi[]).filter((k) => k && (k.productId ?? k.product_id) !== 'KARGO')
}

export function kalemKimligi(k: SiparisKalemi): string | null {
  const id = k.productId ?? k.product_id
  return id ? String(id) : null
}

export function havaleMi(o: Pick<SiparisSatiri, 'metadata'>): boolean {
  return o.metadata?.odeme_yontemi === 'havale'
}

/**
 * Ödemenin alındığı an — tahmini teslim bu günden sayılır, postanın gönderildiği
 * günden değil (posta sonradan yeniden gönderilebiliyor). Ödenmemişse null.
 */
export function odemeZamani(o: Pick<SiparisSatiri, 'metadata' | 'status' | 'created_at'>): Date | null {
  const m = o.metadata
  const damga = m?.havale?.odeme_onaylandi ?? m?.kart?.odendi_at
  if (damga) return new Date(damga)
  // 12 Kas 2026 öncesi iyzico siparişlerinde ödeme damgası yok; ödeme sipariş anında alınırdı.
  if (o.created_at && !['pending', 'cancelled'].includes(String(o.status ?? 'pending'))) return new Date(o.created_at)
  return null
}
