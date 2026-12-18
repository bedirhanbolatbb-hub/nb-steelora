import { NextResponse, type NextRequest } from 'next/server'
import { OTURUM_CEREZI_ADI, OTURUM_CEREZI_SECENEKLERI } from '@/lib/auth/oturumCerezi'

/**
 * Oturum çerezini sunucu yanıtıyla yeniden yazar (19 Ara 2026).
 * Neden: lib/auth/oturumSabitle.ts. Yalnız isteğin kendi çerezini aynı
 * değerle geri yazar; yeni yetki vermez, başka hiçbir şeye dokunmaz.
 */
export async function POST(request: NextRequest) {
  const cerezler = request.cookies.getAll().filter((c) => OTURUM_CEREZI_ADI.test(c.name) && c.value)
  if (cerezler.length === 0) return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
  const yanit = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  for (const c of cerezler) yanit.cookies.set(c.name, c.value, OTURUM_CEREZI_SECENEKLERI)
  return yanit
}
