import type { SiparisSatiri } from '@/lib/orders/siparisTipi'
import { bildirimAdresi } from './bildirim'
import { bildirimDamgala } from './damga'
import { sendMail } from './send'
import { siparisEkiGetir } from './siparisEki'
import { adminHavaleSiparisiEmail, adminNewOrderEmail } from './templates'

/**
 * Yöneticiye sipariş bildirimi: ödemesi alınmışsa "Yeni sipariş", havalesi
 * bekleniyorsa "Havale bekleniyor". Ödeme dönüşü, havale siparişi ve gecelik
 * süpürge aynı yoldan gönderir; "Yanıtla" müşteriye açılır.
 */
export async function yoneticiyeSiparisBildir(order: SiparisSatiri): Promise<{ gonderildi: boolean }> {
  const ek = await siparisEkiGetir(order)
  const posta = order.status === 'pending' ? adminHavaleSiparisiEmail(order, ek) : adminNewOrderEmail(order, ek)
  const sonuc = await sendMail({
    to: await bildirimAdresi(),
    ...posta,
    label: 'Admin new order',
    yanitAdresi: order.guest_email,
  })
  if (!sonuc.error) await bildirimDamgala(String(order.id), 'yeni_siparis', sonuc.id)
  return { gonderildi: !sonuc.error }
}
