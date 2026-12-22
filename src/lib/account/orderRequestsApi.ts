import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { TalepTipi } from '@/lib/iade/akis'
import { talepAc, type TalepSiparisi } from '@/lib/iade/talepAc'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

export const ORDER_REQUEST_REASON_MAX_LEN = 4000

/** Load order by id; returns ok only if row exists and belongs to userId. */
export async function fetchOrderOwnedByUser(
  service: SupabaseClient,
  orderId: string,
  userId: string
): Promise<{ ok: true; order: TalepSiparisi } | { ok: false }> {
  const { data, error } = await service.from('orders').select('*').eq('id', orderId).maybeSingle()

  if (error || !data || data.user_id !== userId) return { ok: false }
  return { ok: true, order: data as TalepSiparisi }
}

export function parseOptionalReason(body: unknown):
  | { ok: true; reason: string | null }
  | { ok: false } {
  if (body == null || typeof body !== 'object') {
    return { ok: true, reason: null }
  }
  const raw = (body as { reason?: unknown }).reason
  if (raw === undefined || raw === null) {
    return { ok: true, reason: null }
  }
  if (typeof raw !== 'string') {
    return { ok: false }
  }
  const trimmed = raw.trim()
  if (trimmed.length > ORDER_REQUEST_REASON_MAX_LEN) {
    return { ok: false }
  }
  return { ok: true, reason: trimmed.length ? trimmed : null }
}

/**
 * Üyenin kendi siparişine talep açması — iptal ve iade uçlarının ortak gövdesi
 * (22 Ara 2026: ikisi ayrı kopyaydı). Burada yalnız oturum ve sahiplik
 * denetlenir; kurallar ve postalar lib/iade/talepAc'tadır.
 */
export async function uyeTalebi(request: Request, orderId: string, tip: TalepTipi): Promise<NextResponse> {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser()
  if (!user?.id) {
    return NextResponse.json({ error: 'Oturum açmanız gerekiyor.' }, { status: 401 })
  }

  let body: unknown = {}
  try {
    const text = await request.text()
    if (text) body = JSON.parse(text)
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek gövdesi.' }, { status: 400 })
  }
  const parsed = parseOptionalReason(body)
  if (!parsed.ok) {
    return NextResponse.json({ error: 'Açıklama geçersiz veya çok uzun.' }, { status: 400 })
  }

  const owned = await fetchOrderOwnedByUser(createServiceClient(), orderId, user.id)
  if (!owned.ok) {
    return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 })
  }

  const sonuc = await talepAc({ siparis: owned.order, tip, gerekce: parsed.reason, kaynak: 'uye' })
  if (!sonuc.ok) {
    return NextResponse.json(
      { error: sonuc.hata, ...(sonuc.kod ? { code: sonuc.kod } : {}) },
      { status: sonuc.durum }
    )
  }
  return NextResponse.json({ ok: true }, { status: 201 })
}
