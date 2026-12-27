import { createServiceClient } from '@/lib/supabase/service'
import { kampanyaEtiketi } from '@/lib/campaignLabel'
import { RENK_GARANTISI_ANAHTARI, renkGarantisiKodlari, renkGarantisindeMi } from '@/lib/legal/renkGarantisi'
import { kunyeGetir } from '@/lib/legal/veriSorumlusu'
import { kalemKimligi, siparisKalemleri, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import type { SiparisEki } from './parcalar'

/**
 * Sipariş postasının veritabanından okunan ek bilgisi: ürün fotoğrafı,
 * kampanyanın adı, satıcı künyesi (22 Ara 2026).
 *
 * Gönderimden hemen önce, yani müşterinin ekranı çizildikten SONRA (after
 * içinde) okunur; sipariş kaydına yeni alan yazılmaz. Okunamayan parça boş
 * kalır: fotoğrafsız posta, gitmeyen postadan iyidir.
 *
 * Fotoğraf `products_display`den değil `products`tan okunur: son adedi satılan
 * ürün satıştan kalkıyor ve görünümden düşüyordu, postada satırı da kayboluyordu.
 */
export async function siparisEkiGetir(
  order: Pick<SiparisSatiri, 'items' | 'applied_campaign_id'>
): Promise<SiparisEki> {
  const kimlikler = [...new Set(siparisKalemleri(order.items).map(kalemKimligi).filter((x): x is string => Boolean(x)))]
  const supabase = createServiceClient()

  const [urunler, kampanya, kunye, garanti] = await Promise.all([
    kimlikler.length
      ? supabase.from('products').select('id, slug, override_images, trendyol_images, trendyol_barcode, material_type').in('id', kimlikler)
      : null,
    order.applied_campaign_id
      ? supabase.from('campaigns').select('name').eq('id', order.applied_campaign_id).maybeSingle()
      : null,
    kunyeGetir().catch(() => null),
    kimlikler.length
      ? supabase.from('site_content').select('value').eq('key', RENK_GARANTISI_ANAHTARI).maybeSingle()
      : null,
  ])

  const ek: SiparisEki = { gorseller: {}, sayfalar: {}, kampanyaAdi: null, satici: null }
  const garantiKodlari = renkGarantisiKodlari(garanti?.data?.value)
  ek.renkGarantisi = (urunler?.data ?? []).filter((u) => renkGarantisindeMi(u, garantiKodlari)).map((u) => String(u.id))
  for (const u of urunler?.data ?? []) {
    const ilk = [u.override_images, u.trendyol_images].map((l) => (Array.isArray(l) ? l[0] : null)).find(Boolean)
    if (typeof ilk === 'string') ek.gorseller[u.id] = ilk
    // Satıştan kalkan ürünün sayfası da açılır ve değerlendirme formu orada durur.
    if (u.slug) ek.sayfalar[u.id] = u.slug
  }
  ek.kampanyaAdi = kampanyaEtiketi(kampanya?.data?.name) || null
  if (kunye?.unvan) {
    ek.satici = [
      kunye.unvan,
      kunye.adres,
      kunye.telefon,
      [kunye.vergiDairesi, kunye.vergi].filter(Boolean).join(' '),
      kunye.mersis && `MERSİS ${kunye.mersis}`,
    ]
      .filter(Boolean)
      .join(' · ')
  }
  return ek
}
