import { NextResponse, after } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { getBlurDataURL } from '@/lib/blur'
import { varyantUret } from '@/lib/gorselVaryant'
import { CATEGORIES } from '@/lib/catalog/categories'
import { anaSayfaTazele } from '@/lib/cache/vitrin'
import { slaytGunuOku } from '@/lib/home/slaytGunu'

// Kayıt anında her görsel için beş kopya üretilir (lib/gorselVaryant).
export const maxDuration = 60

const HEDEF_TIPLERI = new Set(['collection', 'category', 'product', 'url'])
const MAX_SLAYT = 4

/**
 * Hero slaytlarını kaydeder (homepage_settings, section='hero_slides',
 * payload.slides). Blur placeholder BURADA — kayıt anında — üretilir ki
 * vitrin isteği yolunda görsel indirme kalmasın (Faz 9A logo gecikmesi).
 * Değişmeyen görselin mevcut blur'u aynen taşınır, yeniden üretilmez.
 */
export async function POST(request: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const gelen = body?.slides
  if (!Array.isArray(gelen) || gelen.length > MAX_SLAYT) {
    return NextResponse.json({ error: `En fazla ${MAX_SLAYT} slayt` }, { status: 400 })
  }

  const supabase = createServiceClient()

  // Mevcut blur'lar (değişmeyen görsel için yeniden üretim yok)
  const { data: mevcutRow } = await supabase
    .from('homepage_settings')
    .select('id, payload')
    .eq('section', 'hero_slides')
    .maybeSingle()
  const eskiBlur = new Map<string, string>(
    (mevcutRow?.payload?.slides || [])
      .filter((s: any) => s.image_url && s.image_blur)
      .map((s: any) => [s.image_url, s.image_blur])
  )
  // Faz 12: duyarlı varyantlar da kayıt anında; değişmeyen görselinki taşınır.
  const eskiVaryant = new Map<string, any[]>(
    (mevcutRow?.payload?.slides || [])
      .filter((s: any) => s.image_url && Array.isArray(s.image_varyant) && s.image_varyant.length)
      .map((s: any) => [s.image_url, s.image_varyant])
  )
  // Telefon görselinin blur'u ve varyantları da aynı kuralla taşınır.
  for (const s of mevcutRow?.payload?.slides || []) {
    if (s?.image_mobil_url && s.image_mobil_blur) eskiBlur.set(s.image_mobil_url, s.image_mobil_blur)
    if (s?.image_mobil_url && Array.isArray(s.image_mobil_varyant) && s.image_mobil_varyant.length) {
      eskiVaryant.set(s.image_mobil_url, s.image_mobil_varyant)
    }
  }

  const uyarilar: string[] = []
  const slides: any[] = []

  for (const [i, s] of gelen.entries()) {
    const image_url = typeof s?.image_url === 'string' ? s.image_url.trim() : ''
    const title = typeof s?.title === 'string' ? s.title.trim() : ''
    const target_type = String(s?.target_type || 'url')
    const target_value = typeof s?.target_value === 'string' ? s.target_value.trim() : ''

    if (!image_url || !/^https?:\/\//.test(image_url)) {
      return NextResponse.json({ error: `Slayt ${i + 1}: görsel adresi geçersiz` }, { status: 400 })
    }
    if (!title) {
      return NextResponse.json({ error: `Slayt ${i + 1}: başlık zorunlu` }, { status: 400 })
    }
    if (!HEDEF_TIPLERI.has(target_type)) {
      return NextResponse.json({ error: `Slayt ${i + 1}: hedef tipi geçersiz` }, { status: 400 })
    }

    // Hedef doğrulaması — uyarı üretir (kayıt engellenmez; vitrin link basmaz).
    if (target_type === 'product' && target_value) {
      const { data: p } = await supabase
        .from('products')
        .select('is_active')
        .eq('slug', target_value)
        .maybeSingle()
      if (!p) uyarilar.push(`Slayt ${i + 1}: ürün bulunamadı — vitrinde link üretilmez`)
      else if (!p.is_active) uyarilar.push(`Slayt ${i + 1}: hedef ürün pasif — vitrinde link üretilmez`)
    }
    if (target_type === 'collection' && target_value) {
      const { data: k } = await supabase
        .from('collections')
        .select('is_active')
        .eq('slug', target_value)
        .maybeSingle()
      if (!k?.is_active) uyarilar.push(`Slayt ${i + 1}: koleksiyon yok ya da pasif — link üretilmez`)
    }
    if (target_type === 'category' && !CATEGORIES.some((c) => c.slug === target_value)) {
      uyarilar.push(`Slayt ${i + 1}: kategori tanınmadı — link üretilmez`)
    }

    if (target_type === 'url' && target_value && !/^(\/|https:\/\/)/.test(target_value)) {
      uyarilar.push(`Slayt ${i + 1}: adres / ya da https:// ile başlamalı — link üretilmez`)
    }
    const baslangic = slaytGunuOku(s?.baslangic)
    const bitis = slaytGunuOku(s?.bitis)
    if (baslangic && bitis && bitis < baslangic) {
      return NextResponse.json({ error: `Slayt ${i + 1}: son gün ilk günden önce olamaz` }, { status: 400 })
    }

    const image_blur = eskiBlur.get(image_url) ?? (await getBlurDataURL(image_url))
    const image_varyant = eskiVaryant.get(image_url) ?? (await varyantUret(image_url))
    // Kadraj odağı (Faz 12): fotoğrafta takının durduğu yer. Ölçülen kusur:
    // "üst" sabitken alt-orta duran ürün dizüstü ekranında kadraj dışıydı.
    const odak = ['ust', 'orta', 'alt'].includes(s?.odak) ? s.odak : 'orta'
    // Kasım 2026: tam ekran kampanya düzeni ve telefona ayrı dikey görsel.
    const yerlesim = s?.yerlesim === 'tam' ? 'tam' : 'bolunmus'
    const image_mobil_url = typeof s?.image_mobil_url === 'string' ? s.image_mobil_url.trim() : ''
    if (image_mobil_url && !/^https?:\/\//.test(image_mobil_url)) {
      return NextResponse.json({ error: `Slayt ${i + 1}: telefon görseli adresi geçersiz` }, { status: 400 })
    }
    const image_mobil_blur = image_mobil_url
      ? eskiBlur.get(image_mobil_url) ?? (await getBlurDataURL(image_mobil_url))
      : null
    const image_mobil_varyant = image_mobil_url
      ? eskiVaryant.get(image_mobil_url) ?? (await varyantUret(image_mobil_url))
      : null

    slides.push({
      id: typeof s?.id === 'string' && s.id ? s.id : `sl_${Date.now().toString(36)}_${i}`,
      image_url,
      image_blur,
      image_varyant,
      odak,
      yerlesim,
      image_mobil_url: image_mobil_url || null,
      image_mobil_blur,
      image_mobil_varyant,
      // Kasım 2026: yapay zekâ ile üretilmiş görselde vitrinde açıklama notu
      // basılır (1 Ağustos 2026 yönetmelik değişikliği). Yalnız açık true.
      yapay_zeka: s?.yapay_zeka === true,
      eyebrow: typeof s?.eyebrow === 'string' ? s.eyebrow.trim() : '',
      title,
      subtitle: typeof s?.subtitle === 'string' ? s.subtitle.trim() : '',
      cta_label: typeof s?.cta_label === 'string' ? s.cta_label.trim() : '',
      target_type,
      target_value,
      is_active: s?.is_active !== false,
      baslangic,
      bitis,
    })
  }

  const { error } = mevcutRow
    ? await supabase
        .from('homepage_settings')
        .update({ payload: { slides }, updated_at: new Date().toISOString() })
        .eq('id', mevcutRow.id)
    : await supabase
        .from('homepage_settings')
        .insert({ section: 'hero_slides', product_ids: [], payload: { slides }, updated_at: new Date().toISOString() })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  after(anaSayfaTazele) // yalnız başarılı kayıttan sonra; bu kayıtlar yalnız ana sayfada görünür
  return NextResponse.json({ ok: true, uyarilar })
}
