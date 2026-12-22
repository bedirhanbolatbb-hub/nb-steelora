import type { SupabaseClient } from '@supabase/supabase-js'

/** Geri verilen kuponun müşterinin elinde kalacağı en az süre. */
const EN_AZ_GUN = 14

/**
 * İptal edilen siparişte harcanmış indirim hakkını geri verir (22 Ara 2026).
 *
 * KUSUR: mağaza kuponlu siparişi iptal edince müşterinin tek kullanımlık kodu
 * yanıyordu; yeniden denediğinde "Bu kupon artık geçerli değil" yazıyordu.
 *
 * Kupon ve kampanya sayacı ödeme onaylanınca harcanır (lib/odeme/odemeSonrasi).
 * Çağıran, siparişin o zincirden geçtiğini ve ilk kez iptal edildiğini bilmeli
 * (stock_deducted_at dolu, stock_restored_at boş).
 */
export async function indirimHakkiniGeriVer(
  supabase: SupabaseClient,
  order: { id: string; applied_campaign_id?: string | null; metadata?: { kisisel_kupon_id?: string | null } | null },
  simdi = new Date()
): Promise<void> {
  const kuponId = order.metadata?.kisisel_kupon_id
  if (kuponId) {
    const { data: kupon } = await supabase
      .from('campaign_coupons')
      .select('id, used_count, max_uses, is_active, expires_at, redeemed_order_id')
      .eq('id', kuponId)
      .maybeSingle()
    const kullanilan = Number(kupon?.used_count) || 0
    const buSipariste = kupon?.redeemed_order_id === order.id
    // Tek kullanımlık kodu BAŞKA sipariş harcadıysa geri verilecek hak yoktur.
    if (kupon && kullanilan > 0 && (buSipariste || kupon.max_uses > 1)) {
      const enAzBitis = new Date(simdi.getTime() + EN_AZ_GUN * 86_400_000)
      await supabase
        .from('campaign_coupons')
        .update({
          used_count: kullanilan - 1,
          // Hakkı bittiği için kapanan kod açılır; panelden elle kapatılan kapalı kalır.
          is_active: kupon.is_active || kullanilan >= kupon.max_uses,
          ...(buSipariste ? { redeemed_at: null, redeemed_order_id: null } : {}),
          ...(kupon.expires_at && new Date(kupon.expires_at) < enAzBitis ? { expires_at: enAzBitis.toISOString() } : {}),
        })
        .eq('id', kupon.id)
        .eq('used_count', kullanilan)
    }
  }

  if (order.applied_campaign_id) {
    const { data: kampanya } = await supabase
      .from('campaigns')
      .select('used_count')
      .eq('id', order.applied_campaign_id)
      .maybeSingle()
    const sayac = Number(kampanya?.used_count) || 0
    if (sayac > 0) {
      await supabase
        .from('campaigns')
        .update({ used_count: sayac - 1 })
        .eq('id', order.applied_campaign_id)
        .eq('used_count', sayac)
    }
  }
}
