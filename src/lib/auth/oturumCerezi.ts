/**
 * Üye oturum çerezinin adı ve kalıcı seçenekleri (19 Ara 2026).
 *
 * Supabase oturumu `sb-<proje>-auth-token` çerezinde tutar; uzun oturumlarda
 * `.0`, `.1` diye parçalara bölünür. YALNIZ bu projenin çerezi sayılır:
 * site Kasım 2026'da eski Supabase projesinden (npvanotrzbqsnxvasmxm) yenisine
 * taşındı ve o tarihten önce giriş yapmış tarayıcılarda eski projenin çerezi
 * 400 gün kalıyor. "sb-* çerezi var" diye bakmak bu kişileri üye sanıyordu
 * (kayıt formu yerine "Hesabınız açık", hoş geldiniz kartı hiç çıkmıyor).
 *
 * Seçenekler @supabase/ssr'nin kendi varsayılanıyla aynıdır (400 gün,
 * tarayıcı okuyabilir), yalnız sunucu yanıtıyla yazılır — bkz.
 * lib/auth/oturumSabitle.ts.
 */
function projeKimligi(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname.split('.')[0] ?? ''
  } catch {
    return ''
  }
}

const PROJE = projeKimligi()

/** Bu projenin oturum çerezi (parçalar dahil). Proje bilinmiyorsa hiçbir şeyle eşleşmez. */
export const OTURUM_CEREZI_ADI = PROJE
  ? new RegExp(`^sb-${PROJE}-auth-token(?:\\.\\d+)?$`)
  : /^\b$/

const HERHANGI_OTURUM_CEREZI = /^sb-[a-z0-9]+-auth-token(?:\.\d+)?$/

/** Başka (eski) bir Supabase projesinin oturum çerezi mi? Temizlenir. */
export function eskiProjeCerezi(ad: string): boolean {
  return HERHANGI_OTURUM_CEREZI.test(ad) && !OTURUM_CEREZI_ADI.test(ad)
}

export const OTURUM_CEREZI_SECENEKLERI = {
  path: '/',
  sameSite: 'lax' as const,
  httpOnly: false,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 400 * 24 * 60 * 60,
}
