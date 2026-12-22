import { NextResponse, after } from 'next/server'
import { urunleriTazele } from '@/lib/cache/vitrin'
import { createServiceClient } from '@/lib/supabase/service'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { recalcProductReviewStats } from '@/lib/admin/reviewAggregates'
import { sendMail } from '@/lib/emails/send'
import { yorumYayinlanmadiEmail } from '@/lib/emails/templates'
import { satinAlimVarMi } from '@/lib/yorum/yorumlar'

// Yorum moderasyonunda yalnız bu alan değiştirilebilir.
const REVIEW_FIELDS = ['is_approved'] as const

/** Ürün sayfası 7 gün önbellekte: yıldız ve puan işareti onaydan sonra hemen görünsün. */
async function urunuTazele(supabase: ReturnType<typeof createServiceClient>, urunId: string) {
  const { data } = await supabase.from('products').select('slug').eq('id', urunId).maybeSingle()
  const slug = (data as { slug?: string } | null)?.slug
  if (slug) after(() => urunleriTazele([slug]))
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const type = new URL(request.url).searchParams.get('type')

  // reviews'a yazım RLS ile kapalı; moderasyon service role ile yapılır.
  const supabase = createServiceClient()

  if (type === 'review') {
    const update: Record<string, unknown> = {}
    for (const field of REVIEW_FIELDS) {
      if (field in body) update[field] = body[field]
    }
    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'Güncellenecek alan yok' }, { status: 400 })
    }

    // Satın alımı doğrulanmayan değerlendirme yayınlanamaz (Ticari Reklam Yön.
    // m.28/B). Yazıldığı gün sipariş henüz teslim edilmemişse doğrulama şimdi
    // yeniden denenir.
    if (update.is_approved) {
      const { data: yorum } = await supabase
        .from('reviews')
        .select('product_id, guest_email, is_verified_purchase')
        .eq('id', id)
        .maybeSingle()
      if (!yorum) return NextResponse.json({ error: 'Yorum bulunamadı' }, { status: 404 })
      if (!yorum.is_verified_purchase) {
        if (!(await satinAlimVarMi(supabase, yorum.guest_email, yorum.product_id))) {
          return NextResponse.json(
            { error: 'Satın alımı doğrulanmayan değerlendirme yayınlanamaz.' },
            { status: 400 }
          )
        }
        update.is_verified_purchase = true
      }
    }

    const { data, error } = await supabase
      .from('reviews')
      .update(update)
      .eq('id', id)
      .select('product_id')
      .maybeSingle()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Onay durumu değiştiyse ürünün yorum özeti tazelenir (kart yıldızı buradan okur).
    if (data?.product_id) {
      await recalcProductReviewStats(supabase, data.product_id)
      await urunuTazele(supabase, data.product_id)
    }

    return NextResponse.json({ success: true })
  }

  const { error } = await supabase.from('campaigns').update(body).eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id } = await params
  const type = new URL(request.url).searchParams.get('type')
  const supabase = createServiceClient()

  if (type === 'review') {
    // Faz 11D: fotoğraflı yorum silinirken depo dosyası da temizlenir —
    // reddedilen (uygunsuz) görsel herkese açık kovada kalmasın.
    const { data: existing } = await supabase
      .from('reviews')
      .select('product_id, photo_url, guest_name, guest_email, products(override_title, trendyol_title)')
      .eq('id', id)
      .maybeSingle()

    const { error } = await supabase.from('reviews').delete().eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })

    // Panelde gerekçe yazıldıysa değerlendirmenin sahibine haber verilir (22 Ara 2026).
    const govde = await request.json().catch(() => null)
    const gerekce = String(govde?.gerekce ?? '').trim().slice(0, 500)
    let bildirildi = false
    if (gerekce && existing?.guest_email) {
      const urun = existing.products as unknown as { override_title: string | null; trendyol_title: string | null } | null
      const gonderim = await sendMail({
        to: existing.guest_email,
        ...yorumYayinlanmadiEmail({
          ad: String(existing.guest_name ?? '').trim().split(/\s+/)[0] || '',
          urun: urun?.override_title || urun?.trendyol_title || 'Ürün',
          gerekce,
        }),
        label: 'Review rejected',
      })
      bildirildi = !gonderim.error
    }

    const foto = existing?.photo_url
    if (foto) {
      const yol = foto.split('/storage/v1/object/public/media/')[1]
      if (yol?.startsWith('yorumlar/')) {
        const { error: depoHata } = await supabase.storage.from('media').remove([yol])
        if (depoHata) console.error('[yorum-sil] foto silinemedi:', depoHata.message)
      }
    }

    if (existing?.product_id) {
      await recalcProductReviewStats(supabase, existing.product_id)
      await urunuTazele(supabase, existing.product_id)
    }
    return NextResponse.json({ success: true, bildirildi })
  }

  const { error } = await supabase.from('campaigns').delete().eq('id', id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
