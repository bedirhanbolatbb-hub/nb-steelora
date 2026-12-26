import { NextResponse } from 'next/server'
import { adminIstegiMi, cronIstegiMi } from '@/lib/admin/requireAdmin'
import { gibAcikMi } from '@/lib/fatura/gibAnahtari'
import { iadeIsi } from '@/lib/fatura/iadeIsi'

/**
 * İadeler (8 Ara 2026 sonrası) — tamamı iade: asıl faturaya GİB iptal talebi; kısmi iade: e-Arşiv
 * İADE taslağı. 8 Ara 2026 öncesi iadelere dokunulmaz. Ayrıntı: lib/fatura/iadeIsi.ts,
 * docs/fatura-otomatik.md → "İade belgeleri".
 *
 *  GET  cron         : FATURA_OTOMATIK=evet ise kesilmemiş iade belgelerinin
 *                      taslağını açar (imza BB'de).
 *  GET  panel oturumu: önizleme — hangi iadeye hangi belge kesilecek; yazmaz.
 *  POST panel oturumu: şimdi kes ("İade belgelerini kes" düğmesi).
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const yanit = (govde: unknown, durum = 200) =>
  NextResponse.json(govde, { status: durum, headers: { 'Cache-Control': 'private, no-store, max-age=0', 'X-Robots-Tag': 'noindex' } })

export async function GET(request: Request) {
  if (cronIstegiMi(request)) {
    if (process.env.FATURA_OTOMATIK?.trim() !== 'evet') return yanit({ kapali: true })
    if (!(await gibAcikMi())) return yanit({ gib: 'kapalı' })
    const s = await iadeIsi('kes')
    return yanit({ aday: s.aday, iptal: s.iptalEdildi.length, kesildi: s.kesildi.length, elle: s.elle.length, hata: s.hatalar.length })
  }
  if (!(await adminIstegiMi(request))) return yanit({ error: 'Yetkisiz' }, 401)
  return yanit(await iadeIsi('onizleme'))
}

export async function POST(request: Request) {
  if (!(await adminIstegiMi(request))) return yanit({ error: 'Yetkisiz' }, 401)
  const kaynak = request.headers.get('origin')
  if (!kaynak || kaynak !== new URL(request.url).origin) return yanit({ error: 'Yetkisiz' }, 403)
  return yanit(await iadeIsi('kes'))
}
