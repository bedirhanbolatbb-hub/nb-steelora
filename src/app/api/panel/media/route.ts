import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'

export const maxDuration = 30

const IZINLI = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  // Ürün videosu (24 Ara 2026): Site Metinleri → Görsel listeleri → Ürün videoları.
  ['video/mp4', 'mp4'],
])
const MAX_BAYT = 10 * 1024 * 1024

/**
 * Videonun kendi deposu (25 Ara 2026, BB onayıyla): 'media' yalnız fotoğraf kabul
 * ediyor ve kuralı değişmiyor. Depo ilk video yüklenirken burada kurulur.
 */
const VIDEO_DEPOSU = 'video'
const deposu = (yol: string) => (yol.endsWith('.mp4') ? VIDEO_DEPOSU : 'media')

/** "Samanyolu Figürlü Bileklik NBB083" → "samanyolu-figurlu-bileklik-nbb083"; en çok 80 harf. */
const dosyaAdi = (ham: unknown): string =>
  (typeof ham === 'string' ? ham : '')
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşü]/g, (h) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[h] ?? h)
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '')

/**
 * Panel medya yüklemesi — Supabase Storage 'media' bucket'ına (public read; mp4
 * 'video' bucket'ına), yalnız admin guard'ı arkasında, service role ile. İstemci dosyayı zaten
 * ≤2400px'e küçültüp webp/jpeg olarak gönderir; burada tip + boyut doğrulanır,
 * benzersiz ad üretilir ve public URL dönülür.
 */
/**
 * İçeriğin ilk baytlarından gerçek türü doğrular.
 * JPEG: FF D8 FF · PNG: 89 50 4E 47 · WebP: "RIFF"…"WEBP" · MP4: 5. bayttan "ftyp"
 */
function turuDogruMu(b: Uint8Array, bildirilen: string): boolean {
  const jpeg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47
  const webp =
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  if (bildirilen === 'image/jpeg') return jpeg
  if (bildirilen === 'image/png') return png
  if (bildirilen === 'image/webp') return webp
  if (bildirilen === 'video/mp4') return b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70
  return false
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const form = await request.formData().catch(() => null)
  const dosya = form?.get('file')
  if (!(dosya instanceof File)) {
    return NextResponse.json({ error: 'Dosya gerekli' }, { status: 400 })
  }
  const uzanti = IZINLI.get(dosya.type)
  if (!uzanti) {
    return NextResponse.json({ error: 'Yalnız JPEG, PNG, WebP ya da MP4' }, { status: 400 })
  }
  // Boyut kontrolü gövde okunmadan ÖNCE (Faz 27): eskiden dosya tamamen
  // belleğe alındıktan sonra bakılıyordu.
  if (dosya.size > MAX_BAYT) {
    return NextResponse.json({ error: 'Dosya 10 MB sınırını aşıyor' }, { status: 400 })
  }

  // Faz 27: tür YALNIZ istemcinin bildirdiği MIME'a göre belirleniyordu.
  // İçeriğin ilk baytları gerçek türü söyler; uyuşmuyorsa reddedilir.
  const ilkBaytlar = new Uint8Array(await dosya.slice(0, 12).arrayBuffer())
  if (!turuDogruMu(ilkBaytlar, dosya.type)) {
    return NextResponse.json({ error: 'Dosya içeriği bildirilen türde değil' }, { status: 400 })
  }

  // Verildiyse dosya adı fotoğrafı anlatır ("samanyolu-bileklik-nbb083-x7k2ab.jpg"):
  // Google Görseller adı da okur. Sondaki rastgele ek adı benzersiz tutar.
  const anlam = dosyaAdi(form?.get('ad'))
  const ad = `${new Date().toISOString().slice(0, 10)}/${anlam || Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)
    .padEnd(6, '0')}.${uzanti}`

  const supabase = createServiceClient()
  const depo = deposu(ad)
  if (depo === VIDEO_DEPOSU && (await supabase.storage.getBucket(VIDEO_DEPOSU)).error) {
    const kurulum = await supabase.storage.createBucket(VIDEO_DEPOSU, {
      public: true,
      fileSizeLimit: MAX_BAYT,
      allowedMimeTypes: ['video/mp4'],
    })
    if (kurulum.error) return NextResponse.json({ error: kurulum.error.message }, { status: 500 })
  }
  const { error } = await supabase.storage.from(depo).upload(ad, Buffer.from(await dosya.arrayBuffer()), {
    contentType: dosya.type,
    cacheControl: '31536000',
    upsert: false,
  })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const { data } = supabase.storage.from(depo).getPublicUrl(ad)
  return NextResponse.json({ ok: true, url: data.publicUrl, path: ad })
}

/** Test/temizlik: bucket'tan dosya silme (yalnız admin). */
export async function DELETE(request: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { path } = await request.json().catch(() => ({}))
  if (typeof path !== 'string' || !path || path.includes('..')) {
    return NextResponse.json({ error: 'Geçersiz yol' }, { status: 400 })
  }
  const supabase = createServiceClient()
  const { error } = await supabase.storage.from(deposu(path)).remove([path])
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
