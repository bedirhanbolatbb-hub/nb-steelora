import type { SupabaseClient } from '@supabase/supabase-js'
import { SILINMIS_AD } from '@/lib/account/hesapSilme'
import { createServiceClient } from '@/lib/supabase/service'
import { epostaDeseni, epostaDuzelt } from '@/lib/orders/siparisArama'

/**
 * Ürün değerlendirmelerinin veri katmanı (22 Ara 2026).
 *
 * KUSUR: değerlendirmeler tarayıcıda `select('*')` ile okunuyordu; ilk onaylanan
 * değerlendirmede yazanın e-postası ve tam adı herkesin tarayıcısına inecekti
 * (formda "Yayınlanmaz" yazarken). Artık sayfa üretilirken sunucuda okunur, ad
 * kısaltılır, sayfaya yalnız görünen alanlar gider.
 *
 * YAYIN KURALI: yalnız satın alımı doğrulanan değerlendirme yayınlanır (Ticari
 * Reklam Yön. m.28/B, 1 Ağustos 2026). Doğrulanmamış satır onaylı görünse bile
 * burada elenir.
 */
export type UrunYorumu = {
  id: string
  puan: number
  baslik: string | null
  metin: string
  /** "Ayşe K." — soyadı yayınlanmaz. */
  ad: string
  /** "22 Aralık 2026" */
  tarih: string
  foto: string | null
}

/** "Ayşe Kaya" → "Ayşe K."; silinen üyenin değerlendirmesi adsız kalır. */
export function kisaAd(ad: string | null | undefined): string {
  const parcalar = (ad ?? '').trim().split(/\s+/).filter(Boolean)
  if (parcalar.length === 0 || ad === SILINMIS_AD) return 'Müşteri'
  if (parcalar.length === 1) return parcalar[0]
  return `${parcalar[0]} ${parcalar[parcalar.length - 1].charAt(0).toLocaleUpperCase('tr')}.`
}

const TARIH = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })

/**
 * @param sayi `products.review_count` — moderasyon her değiştiğinde yeniden
 *   hesaplanır; 0 iken sorgu yapılmaz (411 ürün sayfasının hepsinde bugün 0).
 */
export async function urunYorumlari(urunId: string, sayi: number | null | undefined): Promise<UrunYorumu[]> {
  if (!sayi) return []
  const { data, error } = await createServiceClient()
    .from('reviews')
    .select('id, rating, title, body, guest_name, created_at, photo_url')
    .eq('product_id', urunId)
    .eq('is_approved', true)
    .eq('is_verified_purchase', true)
    .order('created_at', { ascending: false })
  if (error) throw new Error(`Değerlendirmeler okunamadı (${urunId}): ${error.message}`)
  return data.map((r) => ({
    id: r.id,
    puan: Number(r.rating) || 0,
    baslik: r.title,
    metin: r.body ?? '',
    ad: kisaAd(r.guest_name),
    tarih: TARIH.format(new Date(r.created_at)),
    foto: r.photo_url,
  }))
}

/**
 * Bu e-postayla bu ürün teslim alınmış mı? Aynı e-postanın teslim edilmiş bir
 * siparişi olması yetmez; kalemler arasında BU ürün olmalı (Faz 11D).
 */
export async function satinAlimVarMi(
  supabase: SupabaseClient,
  eposta: string | null | undefined,
  urunId: string
): Promise<boolean> {
  // Eski siparişlerde adres müşterinin yazdığı harflerle duruyor.
  const desen = epostaDeseni(epostaDuzelt(eposta ?? ''))
  if (!desen) return false
  const { data } = await supabase
    .from('orders')
    .select('id')
    .in('status', ['delivered', 'completed'])
    .ilike('guest_email', desen)
    .contains('items', JSON.stringify([{ productId: urunId }]))
    .limit(1)
  return Boolean(data?.length)
}
