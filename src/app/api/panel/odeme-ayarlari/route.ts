import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { havaleAyariDogrula } from '@/lib/odeme/havale'
import { havaleAyariOku, havaleAyariYaz } from '@/lib/odeme/havaleAyari'
import { kartNotuOku, kartNotuTemizle, kartNotuYaz } from '@/lib/odeme/kartNotu'

export const dynamic = 'force-dynamic'

/**
 * Panel → Ayarlar → Havale / EFT ve Kartla ödeme notu: oku ve kaydet.
 * Gövdede `kartNotu` varsa yalnız not yazılır, hesap bilgisine dokunulmaz.
 */
export async function GET() {
  if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const [ayar, kartNotu] = await Promise.all([havaleAyariOku(), kartNotuOku()])
  return NextResponse.json({ ayar, kartNotu })
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => null)
  if (typeof body?.kartNotu === 'string') {
    const kartNotu = kartNotuTemizle(body.kartNotu)
    const yaz = await kartNotuYaz(kartNotu)
    if ('hata' in yaz) return NextResponse.json({ error: yaz.hata }, { status: 500 })
    return NextResponse.json({ ok: true, kartNotu })
  }
  const sonuc = havaleAyariDogrula(body)
  if ('hata' in sonuc) return NextResponse.json({ error: sonuc.hata }, { status: 400 })
  const yaz = await havaleAyariYaz(sonuc.ayar)
  if ('hata' in yaz) return NextResponse.json({ error: yaz.hata }, { status: 500 })
  return NextResponse.json({ ok: true, ayar: sonuc.ayar })
}
