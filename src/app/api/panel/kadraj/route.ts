import { NextResponse, after } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { KADRAJ_ANAHTARI, ODAK_ANAHTARI, odakGecerliMi, odakHaritasi, type Odak } from '@/lib/gorsel/vitrinOdagi'
import { vitriniYenile } from '@/lib/cache/vitrin'

export const dynamic = 'force-dynamic'

/**
 * Vitrin kadrajı — panel karşılığı (kurallar: lib/gorsel/vitrinOdagi).
 *
 *   { genel: 'acik' | 'kapali' }          → tüm vitrin için anahtar
 *   { odak: { '63ef2797': [1.5, 70, 47] } } → fotoğrafların değeri; null = o fotoğrafta kapalı
 *
 * Değerler panelde tarayıcıda hesaplanır; burada yalnız denetlenip yazılır.
 */
export async function POST(request: Request) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => null)
  const supabase = createServiceClient()

  let satir: { key: string; value: string }
  if (body?.genel === 'acik' || body?.genel === 'kapali') {
    satir = { key: KADRAJ_ANAHTARI, value: body.genel }
  } else {
    const gelen = Object.entries((body?.odak ?? {}) as Record<string, unknown>)
    const gecerli = gelen.every(([k, o]) => /^[0-9a-f]{8}$/.test(k) && (o === null || odakGecerliMi(o)))
    if (gelen.length === 0 || gelen.length > 1000 || !gecerli) {
      return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
    }
    const { data, error } = await supabase.from('site_content').select('value').eq('key', ODAK_ANAHTARI).maybeSingle()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    const harita = { ...odakHaritasi(data?.value), ...(Object.fromEntries(gelen) as Record<string, Odak | null>) }
    satir = { key: ODAK_ANAHTARI, value: JSON.stringify(harita) }
  }

  const { error } = await supabase.from('site_content').upsert(satir, { onConflict: 'key' })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  after(vitriniYenile) // yalnız başarılı kayıttan sonra (lib/cache/vitrin)
  return NextResponse.json({ ok: true })
}
