import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { musteriMailiGonder } from '@/lib/emails/musteriMaili'
import { iadeTamamlandiEmail } from '@/lib/emails/templates'
import { borcToplami, havaleIadeBorclari } from '@/lib/orders/havaleTakibi'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'
import { createServiceClient } from '@/lib/supabase/service'

export const dynamic = 'force-dynamic'

/**
 * Panel · "Para geri gönderildi" (havale/EFT, 22 Ara 2026).
 *
 * Havaleyle ödenmiş sipariş iptal edilince ya da içinden ürün çıkarılınca para
 * kendiliğinden dönmez: mağaza tutarı bankasından gönderir, sonra buna basar.
 * Borç kapanır ve müşteriye "İadeniz gönderildi" yazılır. Para hareketi BURADA
 * YAPILMAZ. Teslim edilmiş siparişin iadesi "Müşteri talepleri" sekmesindedir.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const supabase = createServiceClient()
  const { data } = await supabase.from('orders').select('*').eq('id', id).maybeSingle()
  const order = data as SiparisSatiri | null
  if (!order) return NextResponse.json({ error: 'Sipariş bulunamadı' }, { status: 404 })

  const borclar = havaleIadeBorclari(order)
  if (!borclar.length) {
    return NextResponse.json({ error: 'Bu siparişte geri gönderilecek tutar yok.' }, { status: 409 })
  }

  const simdi = new Date().toISOString()
  const siparisIptali = borclar.some((b) => b.neden === 'iptal')
  const { error } = await supabase
    .from('orders')
    .update({
      ...(siparisIptali ? { payment_refunded_at: simdi } : {}),
      metadata: {
        ...order.metadata,
        ...(order.metadata?.iptal_kalemler
          ? {
              iptal_kalemler: order.metadata.iptal_kalemler.map((k) =>
                k.saglayici === 'havale' && !k.gonderildi_at ? { ...k, gonderildi_at: simdi } : k
              ),
            }
          : {}),
      },
      updated_at: simdi,
    })
    .eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const tutar = borcToplami(borclar)
  const mail = await musteriMailiGonder({
    eposta: order.guest_email,
    orderNumber: order.order_number,
    ...iadeTamamlandiEmail({
      orderNumber: order.order_number,
      tutar,
      yontem: 'havale',
      neden: siparisIptali ? 'iptal' : 'urun',
    }),
    label: 'Bank transfer refund sent',
  })
  return NextResponse.json({ ok: true, tutar, mailGonderildi: mail.gonderildi })
}
