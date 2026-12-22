import { NextResponse, after } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { vitriniYenile, koleksiyonTazele } from '@/lib/cache/vitrin'
import { indexNowBildir } from '@/lib/indexnow'
import { SITE_URL } from '@/lib/seo'

/**
 * Seçkinin metinleri (22 Ara 2026). collections tablosunda alanları yok;
 * site_content'te <anahtar><slug> olarak dururlar. Google başlığı ve açıklaması
 * boşsa sayfa koleksiyonun adını ve ilk cümlesini kullanır; sorular boşsa bölüm
 * basılmaz (yazımı: lib/metin/seckiSorulari).
 */
const METIN_ALANLARI = [
  { alan: 'google_baslik', anahtar: 'koleksiyon_baslik_', sinir: 70, ad: 'Google başlığı', cokSatir: false },
  { alan: 'google_aciklama', anahtar: 'koleksiyon_aciklama_', sinir: 170, ad: 'Google açıklaması', cokSatir: false },
  { alan: 'sss', anahtar: 'koleksiyon_sss_', sinir: 4000, ad: 'Sık sorulanlar', cokSatir: true },
] as const

/**
 * Koleksiyon düzenleme: ad, açıklama, product_ids, Google başlığı ve açıklaması, sorular.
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
    if (!Array.isArray(ids) || !ids.every((x: unknown) => typeof x === 'string')) {
      return NextResponse.json({ error: 'Geçersiz ürün listesi' }, { status: 400 })
    }
    if (ids.length > 100) {
      return NextResponse.json({ error: 'Bir seçkiye en fazla 100 ürün eklenebilir.' }, { status: 400 })
    }
    patch.product_ids = [...new Set(ids)]
  }

  // Sıra: ana sayfada ilk altı seçki, alt bilgide hepsi bu sırayla (küçük önce).
  if ('sort_order' in body) {
    // Boş ya da okunamayan sıra 0 sayılıp seçkiyi başa geçiriyordu.
    const sira = String(body.sort_order ?? '').trim()
    if (!/^\d{1,3}$/.test(sira)) {
      return NextResponse.json({ error: 'Sıra 0 ile 999 arasında bir sayı olmalı' }, { status: 400 })
    }
    patch.sort_order = Number(sira)
  }

  const metinler: { anahtar: string; deger: string }[] = []
  for (const m of METIN_ALANLARI) {
    if (typeof body[m.alan] !== 'string') continue
    const deger = (m.cokSatir ? body[m.alan] : body[m.alan].replace(/\s+/g, ' ')).trim()
    if (deger.length > m.sinir) {
      return NextResponse.json({ error: `${m.ad} en çok ${m.sinir} karakter olabilir` }, { status: 400 })
    }
    metinler.push({ anahtar: m.anahtar, deger })
  }

  if (Object.keys(patch).length === 0 && metinler.length === 0) {
    return NextResponse.json({ error: 'Değişen alan yok' }, { status: 400 })
  }

  const supabase = createServiceClient()
  const { data: mevcut, error: okumaHatasi } = await supabase
    .from('collections')
    .select('name, slug, sort_order')
    .eq('id', id)
    .maybeSingle()
  if (okumaHatasi) return NextResponse.json({ error: okumaHatasi.message }, { status: 500 })
  if (!mevcut) return NextResponse.json({ error: 'Koleksiyon bulunamadı' }, { status: 404 })

  // Panel her kayıtta adı ve sırayı da gönderir. Gerçekten değişmediyse alanı düşür:
  // aksi hâlde açıklama düzeltmesi bile bütün vitrini tazelerdi (aşağıda).
  if (mevcut.name === patch.name) delete patch.name
  if (mevcut.sort_order === patch.sort_order) delete patch.sort_order

  if (Object.keys(patch).length > 0) {
    const { error } = await supabase.from('collections').update(patch).eq('id', id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (metinler.length > 0) {
    const { error } = await supabase
      .from('site_content')
      .upsert(metinler.map((m) => ({ key: m.anahtar + mevcut.slug, value: m.deger })), { onConflict: 'key' })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Ad ve sıra her sayfanın alt bilgisinde görünür → bütün vitrin; ikisi de
  // değişmediyse yalnız koleksiyonu gösteren sayfalar (lib/cache/vitrin).
  after(async () => {
    if ('name' in patch || 'sort_order' in patch) vitriniYenile()
    else koleksiyonTazele(mevcut.slug)
    await indexNowBildir([`${SITE_URL}/koleksiyon/${mevcut.slug}`])
  })
  return NextResponse.json({ ok: true })
}
