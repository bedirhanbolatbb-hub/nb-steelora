import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Kampanya kullanım sayacı — ödeme başarıyla tamamlandığında artırılır.
 *
 * Bu dosya Faz 11'de indirim motoruydu; hesap Faz 17'den beri
 * lib/campaigns/sepetOzeti'de. 22 Ara 2026: hiçbir ekranın çağırmadığı eski
 * `/api/discount/apply` ucu ve onun ayrı doğrulama kuralları kaldırıldı — aynı
 * koda ikinci bir cevap veren yol kalmasın.
 */
export async function kullanimArtir(supabase: SupabaseClient, kampanyaId: string): Promise<void> {
  const { data } = await supabase
    .from('campaigns')
    .select('used_count')
    .eq('id', kampanyaId)
    .maybeSingle()
  if (!data) return
  await supabase
    .from('campaigns')
    .update({ used_count: (data.used_count ?? 0) + 1 })
    .eq('id', kampanyaId)
}
