import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { executeAdminOrderCancellation } from '@/lib/admin/executeOrderCancellation'
import { executeAdminOrderRefund } from '@/lib/admin/executeOrderRefund'
import { iadeTalimatiEmail, iadeTamamlandiEmail } from '@/lib/emails/templates'
import { siparisEkiGetir } from '@/lib/emails/siparisEki'
import { iptalPostasiGonder } from '@/lib/emails/siparisPostasi'
import { havaleMi, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { adimKaydet, paraIadesineHazirMi, sonGonderimGunu } from '@/lib/iade/akis'
import { stokSonucu } from '@/lib/iade/stok'
import { GERI_GONDERME_GUN } from '@/lib/legal/sozlesme'
import { getSiteContent } from '@/lib/supabase/content'
import { firmaBul } from '@/lib/shipping/firmalar'
import { kunyeGetir } from '@/lib/legal/veriSorumlusu'
import { kritikUyari } from '@/lib/izleme/uyari'
import { musteriMailiGonder, type MusteriMailSonucu } from '@/lib/emails/musteriMaili'
import { isLikelyUuid } from '@/lib/admin/isUuid'

/** Müşteriye "paranız geri gönderildi" postası; gönderilemezse işlem geçerli kalır. */
async function iadeTamamlandiGonder(
  order: SiparisSatiri,
  tutar: number | null
): Promise<MusteriMailSonucu | null> {
  try {
    return await musteriMailiGonder({
      eposta: order.guest_email,
      orderNumber: order.order_number,
      ...iadeTamamlandiEmail({
        orderNumber: order.order_number,
        tutar,
        yontem: havaleMi(order) ? 'havale' : 'kart',
      }),
      label: 'Return completed',
    })
  } catch (e) {
    console.error('[admin-order-requests] iade tamamlandı maili gönderilemedi', e)
    return null
  }
}

const mailIzi = (m: MusteriMailSonucu | null) => ({
  mailId: m?.gonderildi ? m.id : null,
  mailNotu: m && !m.gonderildi ? m.sebep : null,
})

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  }

  const { id: requestId } = await params
  if (!isLikelyUuid(requestId)) {
    console.warn('[admin-order-requests] invalid request id param', { requestId })
    return NextResponse.json({ success: false, error: 'Talep bulunamadı.' }, { status: 404 })
  }

  let body: { action?: string; iadeKodu?: string; kargoFirmasi?: string; stokIade?: boolean }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, error: 'Geçersiz gövde.' }, { status: 400 })
  }

  // Faz 20: iade akışı dört adıma bölündü — onay artık para göndermiyor.
  // refund_manual (18 Kas 2026): para sistem dışında zaten iade edildiyse
  // talebi kuruluşa istek göndermeden kapatır.
  const GECERLI = ['approve', 'reject', 'received', 'refund', 'refund_manual'] as const
  const action = body.action as (typeof GECERLI)[number] | undefined
  if (!action || !GECERLI.includes(action)) {
    return NextResponse.json({ success: false, error: 'Geçersiz işlem.' }, { status: 400 })
  }

  const service = createServiceClient()

  const { data: row, error: fetchErr } = await service
    .from('order_requests')
    .select('id, order_id, user_id, request_type, status, created_at, cargo_company, cargo_tracking_code')
    .eq('id', requestId)
    .maybeSingle()

  if (fetchErr || !row) {
    console.warn('[admin-order-requests] request not found', { requestId, fetchErr })
    return NextResponse.json({ success: false, error: 'Talep bulunamadı.' }, { status: 404 })
  }

  if (!isLikelyUuid(row.order_id)) {
    console.warn('[admin-order-requests] invalid order_id on request row', {
      requestId,
      order_id: row.order_id,
    })
    return NextResponse.json(
      { success: false, error: 'Talep geçersiz sipariş bağlantısı içeriyor.' },
      { status: 400 }
    )
  }

  if ((action === 'approve' || action === 'reject') && row.status !== 'pending') {
    console.warn('[admin-order-requests] invalid state: not pending', {
      requestId,
      status: row.status,
    })
    return NextResponse.json(
      { success: false, error: 'Bu talep zaten işlendi.' },
      { status: 400 }
    )
  }

  // ── ÜRÜN TESLİM ALINDI ─────────────────────────────────────────────────
  // Para iadesinin ön koşulu. Yalnız kod gönderilmiş bir talepte işaretlenir.
  if (action === 'received') {
    if (row.status !== 'cargo_sent') {
      return NextResponse.json(
        { success: false, error: 'Önce talebi onaylayıp iade kodunu göndermelisiniz.' },
        { status: 400 }
      )
    }
    const { data: upd, error: e } = await service
      .from('order_requests')
      .update({ status: 'inspecting', updated_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('status', 'cargo_sent')
      .select('id')
    if (e || !upd?.length) {
      return NextResponse.json({ success: false, error: 'Durum güncellenemedi.' }, { status: 500 })
    }
    await adimKaydet(service, row.order_id, 'teslim_alindi')
    return NextResponse.json({ success: true, durum: 'inspecting' })
  }

  // ── PARA SİSTEM DIŞINDA İADE EDİLDİ ───────────────────────────────────
  // Para ödeme kuruluşunun panelinden ya da bankadan elle iade edildiyse
  // "Parayı iade et" kuruluşa İKİNCİ bir iade isteği gönderirdi. Bu eylem
  // yalnız kaydı kapatır: kuruluşa istek gitmez; stok yalnız yönetici isterse
  // geri eklenir (ürün satılamaz durumda ya da stoka elle eklenmiş olabilir).
  // HAVALEDE iadenin tek yolu budur: para bankadan gönderilip işaretlenince
  // müşteriye "İadeniz gönderildi" yazılır (22 Ara 2026). Kartta posta gitmez:
  // orada bu düğme, kuruluşun panelinden daha önce yapılmış bir iadeyi kaydeder.
  if (action === 'refund_manual') {
    if (!paraIadesineHazirMi(row.status)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Önce "Ürün teslim alındı" işaretlenmelidir.',
          code: 'TESLIM_ALINMADI',
        },
        { status: 400 }
      )
    }

    const sonuc = await executeAdminOrderRefund(service, row.order_id, {
      paraSistemDisinda: true,
      stokIade: body.stokIade === true,
    })
    if (!sonuc.ok) {
      return NextResponse.json(
        { success: false, error: sonuc.error, ...(sonuc.code ? { code: sonuc.code } : {}) },
        { status: sonuc.status }
      )
    }

    const { data: upd } = await service
      .from('order_requests')
      .update({ status: 'approved', updated_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('status', 'inspecting')
      .select('id')

    const { data: siparis } = await service.from('orders').select('*').eq('id', row.order_id).maybeSingle()
    const havale = Boolean(siparis && havaleMi(siparis as SiparisSatiri))
    const mail = havale ? await iadeTamamlandiGonder(siparis as SiparisSatiri, sonuc.tutar) : null

    await adimKaydet(service, row.order_id, 'iade_edildi', {
      ...mailIzi(mail),
      not: `${havale ? 'tutar müşterinin hesabına bankadan gönderildi' : 'para sistem dışında elle iade edildi — kuruluşa istek ve müşteriye mail gitmedi'}; ${stokSonucu(sonuc)}`,
    })

    return NextResponse.json({
      success: true,
      durum: upd?.length ? 'approved' : row.status,
      iade: { iadeEdildi: false, elle: true, stok: stokSonucu(sonuc) },
    })
  }

  // ── PARA İADESİ ────────────────────────────────────────────────────────
  // GÜVENLİK AĞI: ürün teslim alınmadan para gönderilemez. Bu kontrol
  // olmadan panelde yanlış düğmeye basmak, ürün elimize hiç geçmeden
  // parayı göndermek anlamına gelirdi.
  if (action === 'refund') {
    if (!paraIadesineHazirMi(row.status)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Para iadesi için önce "Ürün teslim alındı" işaretlenmelidir.',
          code: 'TESLIM_ALINMADI',
        },
        { status: 400 }
      )
    }

    const refundResult = await executeAdminOrderRefund(service, row.order_id, { stokIade: body.stokIade !== false })
    if (!refundResult.ok) {
      // Sessiz kalmaz: para müşteriye gitmedi, birinin haberi olmalı. (Kart
      // tahsilatı olmayan siparişte arıza yok; ne yapılacağını ekran söyler.)
      if (refundResult.code !== 'KART_TAHSILATI_YOK') {
        await kritikUyari({
          tip: 'odeme_baslatma',
          baslik: 'Kart iadesi başarısız',
          mesaj: refundResult.error ?? 'bilinmeyen hata',
          detay: { talep_id: requestId, siparis_id: row.order_id },
        })
      }
      return NextResponse.json(
        { success: false, error: refundResult.error, ...(refundResult.code ? { code: refundResult.code } : {}) },
        { status: refundResult.status }
      )
    }

    const { data: upd } = await service
      .from('order_requests')
      .update({ status: 'approved', updated_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('status', 'inspecting')
      .select('id')

    const { data: order } = await service.from('orders').select('*').eq('id', row.order_id).maybeSingle()
    const mailSonucu = order ? await iadeTamamlandiGonder(order as SiparisSatiri, refundResult.tutar) : null

    await adimKaydet(service, row.order_id, 'iade_edildi', {
      ...mailIzi(mailSonucu),
      not: `kart iadesi yapıldı; ${stokSonucu(refundResult)}`,
    })

    return NextResponse.json({
      success: true,
      durum: upd?.length ? 'approved' : row.status,
      iade: { iadeEdildi: refundResult.iadeEdildi, tutar: refundResult.tutar, stok: stokSonucu(refundResult) },
      mail: mailSonucu,
    })
  }

  if (action === 'reject') {
    const { data: updated, error: upErr } = await service
      .from('order_requests')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('id', requestId)
      .eq('status', 'pending')
      .select('id')

    if (upErr) {
      console.error('[admin-order-requests] reject update failed', upErr)
      return NextResponse.json(
        { success: false, error: 'Red kaydı yazılamadı.' },
        { status: 500 }
      )
    }
    if (!updated?.length) {
      console.warn('[admin-order-requests] reject: no row updated (race or stale)', { requestId })
      return NextResponse.json(
        { success: false, error: 'Talep güncellenemedi veya zaten işlendi.' },
        { status: 400 }
      )
    }
    return NextResponse.json({ success: true })
  }

  // approve
  if (row.request_type !== 'cancel' && row.request_type !== 'return') {
    console.warn('[admin-order-requests] unknown request_type', {
      requestId,
      request_type: row.request_type,
    })
    return NextResponse.json({ success: false, error: 'Geçersiz talep türü.' }, { status: 400 })
  }

  if (row.request_type === 'cancel') {
    // Müşteri paket yola çıkmadan istemiş, onay sonra verilmiş olabilir: para döner,
    // paket de müşteriye giderdi. Gerçekten yola çıkmadıysa sipariş kendi sayfasından
    // iptal edilir; uyarı orada yazıyor (22 Ara 2026).
    const { data: siparis } = await service.from('orders').select('status').eq('id', row.order_id).maybeSingle()
    if (['shipped', 'delivered'].includes(String(siparis?.status))) {
      return NextResponse.json(
        {
          success: false,
          code: 'KARGODA',
          error:
            'Sipariş kargoya verilmiş; iptal talebi artık onaylanamaz. Paket müşteriye ulaşınca iade talebiyle ilerleyin. Paket gerçekte yola çıkmadıysa siparişi kendi sayfasından iptal edin.',
        },
        { status: 409 }
      )
    }
    const cancelResult = await executeAdminOrderCancellation(service, row.order_id)
    if (!cancelResult.ok) {
      console.error('[admin-order-requests] cancel approve: executeAdminOrderCancellation failed', {
        requestId,
        orderId: row.order_id,
        error: cancelResult.error,
        status: cancelResult.status,
      })
      return NextResponse.json(
        {
          success: false,
          error: cancelResult.error,
          ...(cancelResult.code ? { code: cancelResult.code } : {}),
        },
        { status: cancelResult.status }
      )
    }
    // ONLY after successful cancellation: mark request approved (below).
  }

  // ── İADE ONAYI: PARA GÖNDERMEZ (Faz 20) ────────────────────────────────
  // Faz 15'te onay anında iyzico'ya tam iade gidiyordu — ürün hiç geri
  // gelmese bile. Artık onay yalnız iade KODUNU üretip müşteriye talimatı
  // gönderiyor; para "Ürün teslim alındı" işaretlendikten sonra, ayrı bir
  // eylemle iade ediliyor.
  if (row.request_type === 'return') {
    // Firma çözüm sırası (Faz 20 düzeltmesi): panelden seçilen > siparişin
    // GİDİŞ gönderisinde kullanılan firma > site_content'teki isteğe bağlı
    // varsayılan. BB tek firmayla çalışmıyor — her gönderide Kargonomi o an
    // en uygun firmayı seçiyor, bu yüzden tek bir varsayılan tutmak yanlıştı.
    const [icerik, { data: gidis }] = await Promise.all([
      getSiteContent(),
      service
        .from('shipments')
        .select('carrier_name, carrier_slug')
        .eq('order_id', row.order_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])

    const gidisFirmasi = firmaBul(gidis?.carrier_slug ?? gidis?.carrier_name)?.ad ?? ''
    const kargoFirmasi =
      (body.kargoFirmasi ?? '').trim() ||
      gidisFirmasi ||
      (icerik.iade_kargo_firmasi ?? '').trim()
    const iadeKodu = (body.iadeKodu ?? '').trim() || (icerik.iade_kargo_kodu ?? '').trim()

    // Faz 30: KOD ARTIK ZORUNLU DEĞİL. Anlaşmalı iade kodu kargo firmasıyla
    // yapılan anlaşmadan gelir; Kargonomi API'sinde iade ucu yok (belgeler
    // okundu, 7 Eyl). Kod henüz alınmamışken akış KİLİTLENMEZ: müşteriye
    // karşı ödemeli gönderim talimatı gider, ücreti yine biz öderiz.
    // Firma zorunlu kalır — müşteriye hangi şubeye gideceğini söylemeliyiz.
    if (!kargoFirmasi) {
      return NextResponse.json(
        {
          success: false,
          error:
            'İade kargo firması belirlenemedi. Siparişin gidiş gönderisi yoksa firmayı elle seçin.',
          code: 'IADE_FIRMASI_GEREKLI',
        },
        { status: 400 }
      )
    }

    const simdi = new Date()
    const { data: upd, error: upErrKod } = await service
      .from('order_requests')
      .update({
        status: 'cargo_sent',
        cargo_company: kargoFirmasi,
        cargo_tracking_code: iadeKodu || null,
        cargo_info_sent_at: simdi.toISOString(),
        updated_at: simdi.toISOString(),
      })
      .eq('id', requestId)
      .eq('status', 'pending')
      .select('id')

    if (upErrKod || !upd?.length) {
      return NextResponse.json(
        { success: false, error: 'Talep güncellenemedi veya zaten işlendi.' },
        { status: 400 }
      )
    }

    let kodMaili: MusteriMailSonucu | null = null
    try {
      const [{ data }, kunye] = await Promise.all([
        service.from('orders').select('*').eq('id', row.order_id).maybeSingle(),
        kunyeGetir(),
      ])
      const order = data as SiparisSatiri | null
      if (order) {
        const mail = iadeTalimatiEmail({
          order,
          ek: await siparisEkiGetir(order),
          kargoFirmasi,
          iadeKodu: iadeKodu || null,
          // Süre, müşterinin TALEBİ oluşturduğu (cayma bildirimini yönelttiği)
          // tarihten işler — MSY m.13/1.
          sonGun: sonGonderimGunu(row.created_at ?? simdi, GERI_GONDERME_GUN),
          adres: [kunye.unvan, kunye.adres].filter(Boolean),
        })
        kodMaili = await musteriMailiGonder({
          eposta: order.guest_email,
          orderNumber: order.order_number,
          subject: mail.subject,
          html: mail.html,
          label: 'Return instructions',
        })
      }
    } catch (mailErr) {
      console.error('[admin-order-requests] iade talimatı maili gönderilemedi', mailErr)
    }

    await adimKaydet(service, row.order_id, 'kod_gonderildi', {
      ...mailIzi(kodMaili),
      not: [kargoFirmasi, iadeKodu || 'kodsuz, karşı ödemeli'].join(' · '),
    })

    return NextResponse.json({
      success: true,
      durum: 'cargo_sent',
      kargoFirmasi,
      iadeKodu,
      mail: kodMaili,
    })
  }

  // Buradan aşağısı YALNIZ iptal (cancel) akışıdır: ürün henüz gönderilmemiş
  // olduğu için geri gelmesini beklemeye gerek yok, iade hemen yapılır.

  const { data: approvedRows, error: upErr } = await service
    .from('order_requests')
    .update({ status: 'approved', updated_at: new Date().toISOString() })
    .eq('id', requestId)
    .eq('status', 'pending')
    .select('id')

  if (upErr) {
    console.error('[admin-order-requests] approve stamp failed', {
      requestId,
      orderId: row.order_id,
      upErr,
    })
    return NextResponse.json(
      {
        success: false,
        error:
          row.request_type === 'cancel'
            ? 'Sipariş iptal edildi ancak talep durumu güncellenemedi. Talebi manuel kontrol edin.'
            : 'Onay kaydı yazılamadı.',
      },
      { status: 500 }
    )
  }

  if (!approvedRows?.length) {
    console.warn('[admin-order-requests] approve: no row updated (race or stale)', { requestId })
    return NextResponse.json(
      { success: false, error: 'Talep güncellenemedi veya zaten işlendi.' },
      { status: 400 }
    )
  }

  // Müşteriye bilgilendirme: iptal/iade akışında hiç mail gitmiyordu, müşteri
  // parasının iade edildiğini yalnız ekranda görüyordu (Faz 15).
  // Panelden doğrudan iptalle aynı kapı: damgalı, iki kez gitmez.
  const mailSonucu = await iptalPostasiGonder(row.order_id).catch((mailErr) => {
    // Mail gönderilemezse işlem geçerli kalır; yalnız loglanır.
    console.error('[admin-order-requests] bilgilendirme maili gönderilemedi', mailErr)
    return null
  })

  // Mail sonucu yanıtta da döner: gönderim gerçekten yapıldı mı, yapılmadıysa
  // hangi kural engelledi — panelden ve testten log okumadan görülebilsin.
  return NextResponse.json({ success: true, durum: 'approved', mail: mailSonucu })
}
