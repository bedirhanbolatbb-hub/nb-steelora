import { NextResponse, after } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { validateCampaign } from '@/lib/panel/campaignValidation'
import { hedefVeKademeYaz } from '@/lib/panel/kampanyaYaz'
import { vitriniYenile } from '@/lib/cache/vitrin'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const body = await request.json().catch(() => null)
  const supabase = createServiceClient()
  const { data: eski } = (await supabase
    .from('campaigns')
    .select('issues_personal_coupons, priority, banner_color, max_discount_amount')
    .eq('id', id)
    .maybeSingle()) as {
    data: {
      issues_personal_coupons: boolean | null
      priority: number | null
      banner_color: string | null
      max_discount_amount: number | null
    } | null
  }
  if (!eski) return NextResponse.json({ error: 'Kampanya bulunamadı' }, { status: 404 })
  const { row, hedefler, kademeler, error } = validateCampaign(body, {
    kisiyeOzel: Boolean(eski.issues_personal_coupons),
  })
  if (error || !row) return NextResponse.json({ error }, { status: 400 })
  // Formda alanı olmayan değerler düzenlemede silinmesin.
  for (const alan of ['priority', 'banner_color', 'max_discount_amount'] as const) {
    if (!(alan in (body ?? {}))) row[alan] = eski[alan]
  }

  if (row.code) {
    const { data: mevcut } = await supabase
      .from('campaigns')
      .select('id')
      .ilike('code', String(row.code))
      .neq('id', id)
      .maybeSingle()
    if (mevcut) return NextResponse.json({ error: 'Bu kod başka kampanyada kullanılıyor' }, { status: 409 })
  }

  const { data, error: dbErr } = await supabase
    .from('campaigns')
    .update(row)
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (dbErr) return NextResponse.json({ error: dbErr.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Kampanya bulunamadı' }, { status: 404 })
  after(vitriniYenile) // yalnız başarılı kayıttan sonra (lib/cache/vitrin)

  const { v2Hazir } = await hedefVeKademeYaz(
    supabase,
    id,
    String(row.scope ?? 'cart'),
    hedefler ?? [],
    kademeler ?? []
  )
  return NextResponse.json({ ok: true, v2Hazir })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const supabase = createServiceClient()
  const { error } = await supabase.from('campaigns').delete().eq('id', id)
  if (error?.code === '23503') {
    return NextResponse.json(
      { error: 'Bu kampanya siparişlerde kullanılmış, silinemez. Kapatmak için "Aktif" işaretini kaldırıp kaydedin.' },
      { status: 409 }
    )
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  after(vitriniYenile) // yalnız gerçekten silinince (lib/cache/vitrin)
  return NextResponse.json({ ok: true })
}
