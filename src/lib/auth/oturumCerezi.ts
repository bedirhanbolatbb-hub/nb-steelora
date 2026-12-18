/**
 * Üye oturum çerezinin adı ve kalıcı seçenekleri (19 Ara 2026).
 *
 * Supabase oturumu `sb-<proje>-auth-token` çerezinde tutar; uzun oturumlarda
 * `.0`, `.1` diye parçalara bölünür. Seçenekler @supabase/ssr'nin kendi
 * varsayılanıyla aynıdır (400 gün, tarayıcı okuyabilir), yalnız sunucu
 * yanıtıyla yazılır — bkz. lib/auth/oturumSabitle.ts.
 */
export const OTURUM_CEREZI_ADI = /^sb-[a-z0-9]+-auth-token(?:\.\d+)?$/

export const OTURUM_CEREZI_SECENEKLERI = {
  path: '/',
  sameSite: 'lax' as const,
  httpOnly: false,
  secure: process.env.NODE_ENV === 'production',
  maxAge: 400 * 24 * 60 * 60,
}
