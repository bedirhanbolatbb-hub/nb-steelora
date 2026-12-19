import { NextResponse, after } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { vitriniYenile, koleksiyonTazele } from '@/lib/cache/vitrin'

/**
 * Koleksiyon düzenleme: ad, açıklama, product_ids.
 * slug DEĞİŞMEZ — canlı URL; gövdede gelirse istek reddedilir.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id } = await params
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Geçersiz gövde' }, { status: 400 })
  }
  if ('slug' in body) {
    return NextResponse.json({ error: 'Slug değiştirilemez (canlı URL)' }, { status: 400 })
  }

  const patch: Record<string, unknown> = {}
  if ('name' in body) {
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    if (!name) return NextResponse.json({ error: 'Ad boş olamaz' }, { status: 400 })
    patch.name = name
  }
  if ('description' in body) {
    patch.description = typeof body.description === 'string' ? body.description.trim() || null : null
  }
  if ('image_url' in body) {
    const img = body.image_url
    if (img !== null && (typeof img !== 'string' || !/^https?:\/\//.test(img))) {
      return NextResponse.json({ error: 'Geçersiz görsel adresi' }, { status: 400 })
    }
    patch.image_url = img || null
  }
  if ('product_ids' in body) {
    const ids = body.product_ids
    if (!Array.isArray(ids) || !ids.every((x: unknown) => typeof x === 'string') || ids.length > 100) {
      return NextResponse.json({ error: 'Geçersiz ürün listesi' }, { status: 400 })
    }
    patch.product_ids = [...new Set(ids)]
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: 'Değişen alan yok' }, { status: 400 })
  }

  const supabase = createServiceClient()

  // Panel her kayıtta adı da gönderir. Ad gerçekten değişmediyse alanı düşür:
  // aksi hâlde açıklama düzeltmesi bile bütün vitrini tazelerdi (aşağıda).
  if (typeof patch.name === 'string') {
    const { data: mevcut } = await supabase.from('collections').select('name').eq('id', id).maybeSingle()
    if ((mevcut as { name?: string } | null)?.name === patch.name) delete patch.name
    if (Object.keys(patch).length === 0) return NextResponse.json({ ok: true })
  }

  const { data, error } = await supabase
    .from('collections')
    .update(patch)
    .eq('id', id)
    .select('id, slug')
    .maybeSingle()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Koleksiyon bulunamadı' }, { status: 404 })
  // Ad her sayfanın menüsünde ve alt bilgisinde görünür → bütün vitrin; ad
  // değişmediyse yalnız koleksiyonu gösteren sayfalar (lib/cache/vitrin).
  const slug = (data as { slug?: string | null }).slug
  if (slug && !('name' in patch)) after(() => koleksiyonTazele(slug))
  else after(vitriniYenile)
  return NextResponse.json({ ok: true })
}
