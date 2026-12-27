import { NextResponse } from 'next/server'
import { adminIstegiMi } from '@/lib/admin/requireAdmin'
import { dugmeyle } from '@/lib/fatura/gibAnahtari'
import { iadeIsi, type IadeKipi } from '@/lib/fatura/iadeIsi'

/**
 * İadeler (8 Ara 2026 sonrası) — tamamı iade: asıl faturaya GİB iptal talebi; kısmi iade: e-Arşiv
 * İADE taslağı. 8 Ara 2026 öncesi iadelere dokunulmaz. Ayrıntı: lib/fatura/iadeIsi.ts,
 * docs/fatura-otomatik.md → "İade belgeleri".
 *
 * Yalnız paneldeki düğmeler (27 Ara 2026); zamanlanmış iş ve GET yok:
 *  POST ?islem=goster                   hangi iadeye ne yapılacağını gösterir, yazmaz
 *  POST ?islem=taslak                   kısmi iadelerin taslağını açar (imza BB'de)
 *  POST ?islem=iptal {onaylanan:[…]}    yalnız ekranda onaylanan faturalara iptal talebi
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const yanit = (govde: unknown, durum = 200) =>
  NextResponse.json(govde, { status: durum, headers: { 'Cache-Control': 'private, no-store, max-age=0', 'X-Robots-Tag': 'noindex' } })

const KIPLER: Record<string, IadeKipi> = { goster: 'onizleme', taslak: 'taslak', iptal: 'iptal' }

export async function POST(request: Request) {
  if (!(await adminIstegiMi(request))) return yanit({ error: 'Yetkisiz' }, 401)
  const kaynak = request.headers.get('origin')
  if (!kaynak || kaynak !== new URL(request.url).origin) return yanit({ error: 'Yetkisiz' }, 403)
  const kip = KIPLER[new URL(request.url).searchParams.get('islem') ?? '']
  if (!kip) return yanit({ error: 'Bilinmeyen işlem' }, 400)
  let onaylanan: string[] = []
  if (kip === 'iptal') {
    const govde = await request.json().catch(() => null)
    onaylanan = Array.isArray(govde?.onaylanan) ? govde.onaylanan.filter((x: unknown): x is string => typeof x === 'string') : []
    if (onaylanan.length === 0) return yanit({ error: 'Onaylanan fatura yok; önce listeye bakın' }, 400)
  }
  return yanit(await dugmeyle(() => iadeIsi(kip, onaylanan)))
}
