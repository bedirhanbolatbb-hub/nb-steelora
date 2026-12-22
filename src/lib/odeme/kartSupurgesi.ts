import { after } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { toslaKimligi } from '@/lib/tosla/client'
import { bekleyenKartOdemeleriniSupur, type SupurmeOzeti } from '@/lib/tosla/kartOdemesi'

/**
 * Kart süpürgesinin cron kapısı (22 Ara 2026).
 *
 * Müşteri ödeyip sekmeyi kapatırsa siparişi ancak süpürge açıyor. Süpürge günde
 * bir kez (09.00) koştuğu için parası çekilmiş müşteri ertesi sabaha kadar
 * habersiz kalıyor, ikinci kez ödeyebiliyordu. Ücretsiz planda sık çalışan cron
 * yok; bu yüzden VAR OLAN cronlara bağlandı (senkron, gecelik özet, fatura,
 * gece tazelemesi, sabah raporu): en uzun aralık yaklaşık altı saat.
 *
 * Bekleyen ödeme yoksa maliyeti tek kısa sorgudur. Hata yutulur: bağlandığı iş
 * hiçbir koşulda bu yüzden düşmez.
 */
export async function kartSupurgesi(etiket: string): Promise<SupurmeOzeti | null> {
  try {
    const kimlik = toslaKimligi()
    if (!kimlik) return null
    const ozet = await bekleyenKartOdemeleriniSupur(createServiceClient(), { kimlik })
    if (ozet.odendi > 0 || ozet.inceleme > 0 || ozet.hata > 0) {
      console.warn(`${etiket} kart süpürgesi:`, JSON.stringify(ozet))
    }
    return ozet
  } catch (e) {
    console.error(`${etiket} kart süpürgesi:`, e instanceof Error ? e.message : e)
    return null
  }
}

/**
 * Cron ucunun asıl işiyle YAN YANA başlatır; ne işi ne yanıtı bekletir.
 * after(): iş yanıttan sonra bitse de süreç kapanmaz ve stoğu değişen ürünün
 * sayfa tazeleme işareti yazılır.
 */
export function kartSupurgesiniBaslat(etiket: string): void {
  const is = kartSupurgesi(etiket)
  after(() => is)
}
