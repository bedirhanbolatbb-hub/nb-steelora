import { NextResponse } from 'next/server'
import { cokFazlaIstek, hizSiniri, istekKimligi } from '@/lib/guvenlik/hizSiniri'
import { createServiceClient } from '@/lib/supabase/service'
import { talepAc } from '@/lib/iade/talepAc'
import { ORDER_REQUEST_REASON_MAX_LEN } from '@/lib/account/orderRequestsApi'
import { numaraylaBul } from '@/lib/orders/siparisArama'

export const dynamic = 'force-dynamic'

/**
 * ÜYE OLMAYAN müşterinin iade ya da iptal talebi (Faz 30; iptal 22 Ara 2026).
 *
 * GERÇEK OLAY (7 Eyl 2026): ilk gerçek müşteri (üyeliksiz sipariş) tüm
 * ürünleri iade etmek istedi. Ona "Siparişlerim ekranından iade talebi açın"
 * denildi — oysa o ekran YALNIZ üyede var. Üyeliksiz müşterinin sitede iade
 * talebi açmasının hiçbir yolu yoktu; panelde de iade düğmesi müşterinin
 * açtığı talebe bağlı olduğu için mağaza tarafında da açılamıyordu. Yani
 * teslim edilmiş üyeliksiz bir siparişte iade akışı BAŞLATILAMIYORDU.
 *
 * Doğrulama üyelik değil, kargo takip sayfasındaki ile aynı: sipariş numarası
 * + siparişteki e-posta İKİSİ BİRDEN eşleşmeli. Sipariş numarası tek başına
 * yetmez, e-posta tek başına yetmez.
 *
 * Üyeye açılan yolun üyeliksiz karşılığı aynı işte verilir
 * (docs/iade-uyeliksiz.md): üye kargodan önce iptal isteyebiliyor, üyeliksiz
 * müşteri isteyemiyordu.
 *
 * Bu uç YALNIZ kimlik doğrular; kurallar, kayıt, mail ve iade defteri adımı
 * ortak yardımcıda (Faz 33) — üyenin ve panelin açtığı talep de aynı yoldan
 * geçer.
 */
export async function POST(request: Request) {
  const sinir = await hizSiniri(`iade-talebi:${istekKimligi(request)}`, 5, 3600)
  if (!sinir.gecer) return cokFazlaIstek(sinir.bekleSaniye)

  const body = await request.json().catch(() => null)
  const gerekce = String(body?.reason ?? '').trim().slice(0, ORDER_REQUEST_REASON_MAX_LEN)
  if (!body?.order_number || !body?.email) {
    return NextResponse.json({ error: 'Sipariş numarası ve e-posta gerekli.' }, { status: 400 })
  }

  const siparis = await numaraylaBul(createServiceClient(), body.order_number, body.email)
  // Var/yok ayrımı sızmasın diye tek ve nötr mesaj (kargo takip ucuyla aynı).
  if (!siparis) {
    return NextResponse.json(
      { error: 'Kayıt bulunamadı. Bilgileri kontrol edip tekrar deneyin.' },
      { status: 404 }
    )
  }

  const sonuc = await talepAc({
    siparis,
    tip: body.type === 'cancel' ? 'cancel' : 'return',
    gerekce,
    kaynak: 'misafir',
  })
  if (!sonuc.ok) {
    return NextResponse.json(
      { error: sonuc.hata, ...(sonuc.kod ? { code: sonuc.kod } : {}) },
      { status: sonuc.durum }
    )
  }

  return NextResponse.json({ ok: true }, { status: 201 })
}
