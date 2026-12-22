import { NextResponse } from 'next/server'
import { cokFazlaIstek, hizSiniri, istekKimligi } from '@/lib/guvenlik/hizSiniri'
import { numaraylaBul, takipKoduAdaylari, takipKoduylaBul } from '@/lib/orders/siparisArama'
import { siparisEkrani } from '@/lib/orders/siparisEkrani'
import { createServiceClient } from '@/lib/supabase/service'

export const dynamic = 'force-dynamic'

/**
 * Müşteri kargo sorgulama ucu.
 *
 * shipments/shipment_events tablolarında müşteri okuması yoktur (RLS kapalı);
 * veriye yalnız buradan, doğrulamadan geçerek ulaşılır:
 *   - sipariş no + e-posta (ikisi birden eşleşmeli), ya da
 *   - takip kodunun tamamı (tahmin edilemeyecek uzunlukta).
 * Yanıtta PII yok: ad, adres, telefon, e-posta hiç dönmez. İçerik
 * lib/orders/siparisEkrani'nda; talep, iade kodu ve kupon yalnız e-posta
 * doğrulanınca gelir.
 */
export async function POST(request: Request) {
  // Faz 27: kalıcı hız sınırı (bkz. lib/guvenlik/hizSiniri.ts).
  const _sinir = await hizSiniri(`kargo-takip:${istekKimligi(request)}`, 20, 3600)
  if (!_sinir.gecer) return cokFazlaIstek(_sinir.bekleSaniye)

  const body = await request.json().catch(() => null)
  const kodlar = takipKoduAdaylari(body?.tracking_code)
  const sahibi = !kodlar.length
  if (sahibi && !(body?.order_number && body?.email)) {
    return NextResponse.json(
      { error: 'Sipariş numarası ve e-posta, ya da takip kodunun tamamı gerekli.' },
      { status: 400 }
    )
  }

  const supabase = createServiceClient()
  const order = sahibi
    ? await numaraylaBul(supabase, body.order_number, body.email)
    : await takipKoduylaBul(supabase, kodlar)
  if (!order) {
    // Var/yok ayrımı sızmasın diye tek ve nötr mesaj.
    return NextResponse.json(
      {
        error: sahibi
          ? "Bu bilgilerle bir sipariş bulamadık. Sipariş numaranız onay e-postanızda yazar; bulamazsanız WhatsApp'tan yazabilirsiniz."
          : "Bu takip koduyla bir gönderi bulamadık. Kod kargo e-postanızda yazar; bulamazsanız WhatsApp'tan yazabilirsiniz.",
      },
      { status: 404 }
    )
  }

  return NextResponse.json(await siparisEkrani(supabase, order, sahibi))
}
