import { MEDYA_DEPOSU, MEDYA_YOLU } from '@/lib/gorsel/aramaAdresi'

export const maxDuration = 15

const TURLER: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

/** Hata yanıtı kısa süre saklanır; geçici bir kesinti fotoğrafı bir yıl kapatmasın. */
const yok = (durum: 404 | 502) =>
  new Response(null, {
    status: durum,
    headers: { 'Cache-Control': durum === 404 ? 'public, max-age=60, s-maxage=300' : 'no-store' },
  })

/**
 * Panelden yüklenen fotoğraf, kendi alan adımızdan (23 Ara 2026). Neden:
 * lib/gorsel/aramaAdresi. Yalnız "media" deposunun kendi ürettiği yol biçimi
 * geçer; buradan başka hiçbir adrese istek atılamaz.
 *
 * Yüklenen dosyanın adı benzersizdir ve içeriği değişmez: yanıt bir yıl saklanır,
 * sunucu her fotoğraf için yalnız ilk istekte çalışır.
 */
export async function GET(_: Request, { params }: { params: Promise<{ yol: string[] }> }) {
  const yol = (await params).yol.join('/')
  if (!MEDYA_YOLU.test(yol)) return yok(404)

  const kaynak = await fetch(MEDYA_DEPOSU + yol, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  // Depo, olmayan dosyaya 400 ya da 404 döndürüyor.
  if (!kaynak?.ok || !kaynak.body) return yok(kaynak && kaynak.status < 500 ? 404 : 502)

  const boy = kaynak.headers.has('content-encoding') ? null : kaynak.headers.get('content-length')
  return new Response(kaynak.body, {
    headers: {
      'Content-Type': TURLER[yol.slice(yol.lastIndexOf('.') + 1)],
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      ...(boy ? { 'Content-Length': boy } : {}),
    },
  })
}
