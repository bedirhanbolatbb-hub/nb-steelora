import { after, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { validateOrderStatusTransition } from '@/lib/orders/statusTransitions'
import { siparisiIlerlet } from '@/lib/orders/otomatikDurum'
import { havaleMi, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { executeAdminOrderCancellation } from '@/lib/admin/executeOrderCancellation'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { iptalPostasiGonder } from '@/lib/emails/siparisPostasi'
import { toslaKimligi } from '@/lib/tosla/client'
import { kartOdemesiniTamamla } from '@/lib/tosla/kartOdemesi'
import { odemeBildirimleriniGonder, stokKuyrugunuIsle } from '@/lib/odeme/odemeSonrasi'

/**
 * Panelden sipariş durumu değiştirme.
 *
 * 22 Ara 2026: müşteri postaları burada HAZIRLANMAZ. "Kargoya verildi" ve
 * "Teslim edildi" kargo olayının geçtiği yoldan geçer (lib/orders/otomatikDurum),
 * iptal haberi de tek kapıdan gider (lib/emails/siparisPostasi). Eskiden buranın
 * kendi posta kodu vardı ve damga koymuyordu: ardından gelen kargo olayı aynı
 * postaları ikinci kez yolluyor, iptalde ise müşteriye hiçbir şey gitmiyordu.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const body = (await request.json().catch(() => null)) as
    | { status?: unknown; tracking_number?: unknown; islem?: unknown }
    | null
  if (!body) return NextResponse.json({ success: false, error: 'Geçersiz gövde.' }, { status: 400 })
  const hedef = String(body.status ?? '')
  const takipKodu = typeof body.tracking_number === 'string' ? body.tracking_number.trim() || null : null

  // type=product dalı eski panelle emekli oldu (Faz 7D) — ürün yazımı artık
  // yalnız beyaz listeli /api/panel/products/[id] üzerinden.
  const serviceClient = createServiceClient()

  const { data: existing, error: fetchErr } = await serviceClient
    .from('orders')
    .select('id, order_number, status, metadata')
    .eq('id', id)
    .maybeSingle()
  if (fetchErr || !existing) {
    return NextResponse.json({ success: false, error: fetchErr?.message || 'Sipariş bulunamadı' }, { status: 404 })
  }
  console.log('[admin-order]', existing.order_number, existing.status, '→', hedef)

  // Kart sonucu yalnız Tosla'dan okunur (22 Ara 2026). Gece süpürgesi yalnız
  // "bekliyor" olanları sorar; reddedilmiş görünen bir siparişi yeniden
  // sordurmanın yolu bu istektir. Karar ve sipariş açma dönüş ucuyla aynı yerde.
  if (body.islem === 'tosla_sor') {
    const kimlik = toslaKimligi()
    if (!kimlik) {
      return NextResponse.json({ success: false, error: 'Tosla bilgileri tanımlı değil.' }, { status: 400 })
    }
    const r = await kartOdemesiniTamamla(serviceClient, existing.order_number, { kimlik, etiket: '[panel-tosla-sor]' })
    if (r.sonuc === 'odendi') {
      const siparis = r.siparis
      after(async () => {
        await odemeBildirimleriniGonder(siparis, { yonetici: true })
        await stokKuyrugunuIsle('[panel-tosla-sor]')
      })
    }
    return NextResponse.json({
      success: true,
      sonuc: r.sonuc,
      neden: 'neden' in r ? (r.neden ?? null) : null,
      // İptal edilmiş denemede hangi bankanın kartı kullanılmış (31 Ara 2026).
      kart: 'kart' in r ? (r.kart ?? null) : null,
    })
  }

  if (hedef === 'cancelled') {
    const cancelResult = await executeAdminOrderCancellation(serviceClient, id)
    if (!cancelResult.ok) {
      return NextResponse.json(
        {
          success: false,
          error: cancelResult.error,
          ...(cancelResult.code ? { code: cancelResult.code } : {}),
        },
        { status: cancelResult.status }
      )
    }
    const mail = await iptalPostasiGonder(id).catch(() => null)
    return NextResponse.json({ success: true, mailler: mail?.gonderildi ? ['iptal'] : [] })
  }

  // Bekleyen sipariş durum listesinden "Ödendi" yapılmaz (7 Kas havale, 22 Ara
  // kart): stok düşmez, Trendyol stoğu yazılmaz, müşteriye onay postası gitmez.
  if (hedef === 'paid' && existing.status === 'pending') {
    return NextResponse.json(
      {
        success: false,
        error: havaleMi(existing as SiparisSatiri)
          ? 'Havale siparişini "Havale / EFT" kutusundaki "Ödeme geldi, onayla" düğmesiyle onaylayın.'
          : 'Kart ödemesi alınmamış sipariş elle "Ödendi" yapılamaz. Para Tosla İşim panelinde görünüyorsa kart kutusundaki "Tosla’ya yeniden sor" düğmesine basın.',
      },
      { status: 400 }
    )
  }

  const transitionErr = validateOrderStatusTransition(existing.status, hedef)
  if (transitionErr) return NextResponse.json({ success: false, error: transitionErr }, { status: 400 })

  const kargoAdimi = hedef === 'shipped' || hedef === 'delivered'
  const { data: yazilan, error } = await serviceClient
    .from('orders')
    .update({
      ...(kargoAdimi ? {} : { status: hedef }),
      ...(takipKodu ? { tracking_number: takipKodu } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    // Panel açıkken kargo olayı siparişi ilerletmiş olabilir; geri çekilmesin.
    .eq('status', existing.status)
    .select('id')
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  if (!yazilan?.length) {
    return NextResponse.json(
      { success: false, error: 'Siparişin durumu bu sırada değişti. Sayfayı yenileyip yeniden deneyin.' },
      { status: 409 }
    )
  }

  if (!kargoAdimi) return NextResponse.json({ success: true, mailler: [] })
  const sonuc = await siparisiIlerlet(id, hedef, takipKodu)
  if (sonuc.atlandi) return NextResponse.json({ success: false, error: sonuc.atlandi }, { status: 400 })
  return NextResponse.json({ success: true, mailler: sonuc.mailGonderildi })
}
