import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { fetchOrderOwnedByUser } from '@/lib/account/orderRequestsApi'
import { siparisEkrani } from '@/lib/orders/siparisEkrani'

/**
 * Üyenin siparişinin güncel hâli: durum cümlesi, kargo, talepler, kupon.
 *
 * 22 Ara 2026: talepler siparişe göre listelenir (sahiplik aşağıda
 * denetleniyor). Eskiden `user_id` süzgeci vardı; mağazanın müşteri adına ya da
 * kargo takip sayfasından açılan talep üyenin hesabında görünmüyordu.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: orderId } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user?.id) {
    return NextResponse.json({ error: 'Oturum açmanız gerekiyor.' }, { status: 401 })
  }

  const service = createServiceClient()
  const owned = await fetchOrderOwnedByUser(service, orderId, user.id)
  if (!owned.ok) {
    return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 })
  }

  return NextResponse.json(await siparisEkrani(service, owned.order, true))
}
