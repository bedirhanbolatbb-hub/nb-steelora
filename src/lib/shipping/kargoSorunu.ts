import { createServiceClient } from '@/lib/supabase/service'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'
import { bildirimAdresi } from '@/lib/emails/bildirim'
import { sendMail } from '@/lib/emails/send'
import { KARGO_SORUNLARI, adminKargoSorunuEmail } from '@/lib/emails/templates'
import type { KargoDurumu } from './providers/types'

/**
 * Paket teslim edilemediğinde, geri döndüğünde ya da kaybolduğunda MAĞAZAYA
 * haber verir (22 Ara 2026). Gönderinin durumu bu değere İLK GEÇTİĞİNDE
 * çağrılır (webhook ve yoklama); müşteriye yeni posta gitmez. Hata yutulur:
 * bildirim düşse de sabah raporunda satır durur.
 */
export async function kargoSorunuBildir(
  orderId: string,
  gonderi: { durum: KargoDurumu; firma: string | null; takipKodu: string | null }
): Promise<void> {
  if (!KARGO_SORUNLARI[gonderi.durum]) return
  try {
    const { data } = await createServiceClient().from('orders').select('*').eq('id', orderId).maybeSingle()
    const order = data as SiparisSatiri | null
    if (!order || order.status === 'cancelled') return
    await sendMail({
      to: await bildirimAdresi(),
      ...adminKargoSorunuEmail(order, gonderi),
      label: 'Admin kargo sorunu',
      yanitAdresi: order.guest_email,
    })
  } catch (e) {
    console.error('[kargo-sorunu] bildirilemedi:', e instanceof Error ? e.message : e)
  }
}
