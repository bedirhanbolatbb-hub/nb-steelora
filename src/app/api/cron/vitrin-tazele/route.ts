import { NextResponse } from 'next/server'
import { cronIstegiMi } from '@/lib/admin/requireAdmin'
import { anaSayfaTazele, vitriniYenile } from '@/lib/cache/vitrin'
import { kartSupurgesiniBaslat } from '@/lib/odeme/kartSupurgesi'
import { createServiceClient } from '@/lib/supabase/service'

export const dynamic = 'force-dynamic'
// Tazeleme bir saniye sürmez; süre, bekleyen kart ödemesi varsa Tosla'ya soruluyor diye.
export const maxDuration = 60

/**
 * Gece yarısı vitrin tazelemesi (15 Kas 2026).
 *
 * Ürün ve blog sayfaları 24 saate kadar önbellekte duruyor (ücretsiz plandaki
 * sunucu süresi). Kampanyalar ise saatle başlayıp bitiyor (çoğu gece yarısı);
 * sayfadaki indirimli fiyat, açıklamadaki fiyat ve ürünün yapısal verisi bir
 * önceki günün kampanyasıyla kalmasın diye her gece 00.05'te (TR) önbellek
 * tazelenir. İş yalnız işaret koymaktır: sayfalar bir sonraki ziyarette
 * yeniden üretilir, burada sayfa üretilmez.
 *
 * Yalnız Vercel cron'u (CRON_SECRET) çağırabilir; yetkisiz istek önbelleği
 * boşaltıp sunucu süresi harcatamaz.
 */
export async function GET(request: Request) {
  if (!cronIstegiMi(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  kartSupurgesiniBaslat('[vitrin-tazele]')
  // 7 Ara 2026: yalnız son 25 saatte başlayan ya da biten bir kampanya varsa.
  // Eskiden her gece koşulsuz tazeleniyordu; kampanyanın başlamadığı ve
  // bitmediği gecelerde bu, bütün ürün sayfalarını boşuna yeniden ürettiriyordu
  // (ücretsiz plandaki sunucu süresi). Okuma düşerse emniyetli taraf: tazele.
  const simdi = Date.now()
  const alt = new Date(simdi - 25 * 3_600_000).toISOString()
  const ust = new Date(simdi + 10 * 60_000).toISOString()
  let gerekli = true
  try {
    const { data, error } = await createServiceClient()
      .from('campaigns')
      .select('id')
      .or(`and(starts_at.gte.${alt},starts_at.lte.${ust}),and(ends_at.gte.${alt},ends_at.lte.${ust})`)
      .limit(1)
    if (!error) gerekli = (data ?? []).length > 0
  } catch {
    gerekli = true
  }
  // Ana sayfa her gece: günü başlayan ya da biten slayt (lib/home/slaytGunu) o gün değişsin.
  if (gerekli) vitriniYenile()
  else anaSayfaTazele()
  return NextResponse.json({ ok: true, tazelendi: gerekli, ts: new Date().toISOString() })
}
