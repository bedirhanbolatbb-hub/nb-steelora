import { randomBytes } from 'crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { createServiceClient } from '@/lib/supabase/service'

/**
 * Google ile ilk girişte önceden açılmış şifreli hesabı korur (19 Ara 2026).
 *
 * RİSK: hızlı üyelikte (api/hesap/kayit) e-posta doğrulanmıyor. Biri başkasının
 * Gmail adresiyle şifreli hesap açabilir. Adresin gerçek sahibi sonra "Google
 * ile devam edin"e basınca Supabase iki kimliği AYNI hesapta birleştirir;
 * hesabı açan kişi şifresiyle girmeye devam edip gerçek sahibin siparişlerini
 * ve adresini görebilirdi.
 *
 * ÖNLEM: Google kimliği şifreli bir hesaba az önce bağlandıysa o hesabın
 * şifresi rastgele bir değerle değiştirilir ve şu anki oturum dışındaki bütün
 * oturumlar kapatılır. Hesap artık yalnız Google ile (ya da "şifremi
 * unuttum" ile e-posta sahibinin belirleyeceği yeni şifreyle) açılır.
 * Yalnız Google girişinin hemen ardından tarayıcı çağırır; koşul tutmazsa
 * hiçbir şey yapmaz.
 */
const YENI_BAGLANTI_MS = 10 * 60 * 1000

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anahtar = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const bos = () => NextResponse.json({ sifreKapatildi: false }, { headers: { 'Cache-Control': 'no-store' } })
  if (!url || !anahtar) return bos()

  const supabase = createServerClient(url, anahtar, {
    cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} },
  })
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ sifreKapatildi: false }, { status: 401 })

  const kimlikler = user.identities ?? []
  const google = kimlikler.find((k) => k.provider === 'google')
  const sifreli = kimlikler.find((k) => k.provider === 'email')
  if (!google || !sifreli) return bos()

  const googleAn = new Date(google.created_at ?? 0).getTime()
  const sifreliAn = new Date(sifreli.created_at ?? 0).getTime()
  if (Date.now() - googleAn > YENI_BAGLANTI_MS || sifreliAn >= googleAn) return bos()

  const servis = createServiceClient()
  const { error } = await servis.auth.admin.updateUserById(user.id, {
    password: randomBytes(32).toString('base64url'),
  })
  if (error) return bos()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (session?.access_token) await servis.auth.admin.signOut(session.access_token, 'others').catch(() => null)
  return NextResponse.json({ sifreKapatildi: true }, { headers: { 'Cache-Control': 'no-store' } })
}
