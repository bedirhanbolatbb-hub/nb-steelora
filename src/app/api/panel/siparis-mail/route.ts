import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { SIPARIS_POSTALARI, siparisPostasiGonder, type SiparisPostaTuru } from '@/lib/emails/siparisPostasi'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'
import { baskiKaydiBul } from '@/lib/emails/baskiListesi'

export const dynamic = 'force-dynamic'

/**
 * Müşteri mailini elle tekrar gönderir (Faz 30).
 *
 * BB "bildirimler çok çok önemli" diyor. Otomatik akış artık damgalıyor ve
 * süpürüyor, ama bir mail spam'e düşerse ya da müşteri "gelmedi" derse elle
 * tekrar gönderebilmek gerekiyor. Damga güncellenir; süpürge tekrar
 * göndermeye çalışmaz.
 */

export async function POST(request: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const orderId = String(body?.orderId ?? '')
  const tur = String(body?.tur ?? '') as SiparisPostaTuru

  if (!orderId || !SIPARIS_POSTALARI.includes(tur)) {
    return NextResponse.json({ error: 'orderId ve geçerli bir tür gerekli' }, { status: 400 })
  }

  const supabase = createServiceClient()
  const { data: order } = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle()
  if (!order) return NextResponse.json({ error: 'Sipariş bulunamadı' }, { status: 404 })

  // Yanlış satırdaki düğme müşteriye "siparişiniz iptal edildi" yazıyordu; üstelik
  // sipariş sonradan gerçekten iptal edilirse posta "zaten gitti" sayılıyordu.
  const uygunDegil =
    tur === 'iptal' && order.status !== 'cancelled'
      ? 'Sipariş iptal edilmemiş; iptal e-postası gönderilemez.'
      : tur === 'teslimat' && order.status !== 'delivered'
        ? 'Sipariş teslim edilmemiş; teslim e-postası gönderilemez.'
        : tur === 'onay' && order.status === 'pending'
          ? 'Ödeme henüz onaylanmadı; onay e-postası gönderilemez.'
          : null
  if (uygunDegil) return NextResponse.json({ error: uygunDegil }, { status: 400 })

  // Faz 34: adres Resend'in engel listesindeyse gönderim "başarılı" döner ama
  // mail teslim edilmez — BB "gönderildi" yazısını görüp yanılıyordu. Önce
  // engel denetlenir, varsa açıkça söylenir.
  if (order.guest_email) {
    const baski = await baskiKaydiBul(String(order.guest_email))
    if (baski.durum === 'var') {
      return NextResponse.json({
        ok: false,
        tur,
        error:
          baski.kayit.sebep === 'complaint'
            ? 'Gönderilmedi: müşteri daha önce mailimizi spam işaretlemiş, adres engelli.'
            : 'Gönderilmedi: bu adrese giden mail daha önce geri döndü, adres engelli. Önce adresi düzeltin (kırmızı kutu).',
      })
    }
  }

  const gonderim = await siparisPostasiGonder(order as SiparisSatiri, tur, { yeniden: true })
  if (!gonderim.gonderildi && gonderim.sebep === 'hazirlanamadi') {
    return NextResponse.json({ error: gonderim.detay }, { status: 400 })
  }

  return NextResponse.json({
    ok: gonderim.gonderildi,
    tur,
    id: gonderim.gonderildi ? gonderim.id : null,
    sebep: gonderim.gonderildi ? null : gonderim.sebep,
  })
}
