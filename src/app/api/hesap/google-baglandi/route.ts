import { randomBytes } from 'crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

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
 *
 * DÜZELTME (20 Ara 2026, BB: "Google hesabımı seçip onaylıyorum, yine giriş
 * ekranı açılıyor"): şifre eskiden yönetici yetkisiyle (admin updateUserById)
 * değiştiriliyordu. Supabase yönetici yoluyla şifre değişince kullanıcının
 * BÜTÜN oturumlarını kapatıyor — az önce Google ile açılan oturum dahil.
 * Ölçüm: BB'nin 18 Ağustos'tan beri e-postalı hesabı 20 Ara 18.27'de iki
 * denemede Google'a bağlandı, iki denemenin ardından hesabın açık oturumu 0;
 * /hesabim oturum bulamayıp /giris'e döndürüyordu. Şimdi şifre müşterinin
 * KENDİ oturumuyla değiştirilir (updateUser): Supabase bu yolda yalnız
 * DİĞER oturumları kapatır, şu anki oturum açık kalır; ayrı bir "diğer
 * oturumları kapat" çağrısına da gerek kalmaz. Projede "şifre değişti"
 * e-postası kapalı (MAILER_NOTIFICATIONS_PASSWORD_CHANGED_ENABLED=false),
 * yeniden doğrulama istenmiyor; müşteriye e-posta gitmez.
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

  // Müşterinin kendi oturumuyla: diğer oturumlar kapanır, bu oturum açık kalır.
  const { error } = await supabase.auth.updateUser({ password: randomBytes(32).toString('base64url') })
  if (error) return bos()
  return NextResponse.json({ sifreKapatildi: true }, { headers: { 'Cache-Control': 'no-store' } })
}
