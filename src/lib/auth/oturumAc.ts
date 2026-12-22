import { favorileriHesabaTasi } from '@/hooks/useWishlist'
import { BAGLANTI_METNI, CEREZ_KAPALI_METNI, girisHataMetni } from './girisHatasi'
import { oturumuSabitle } from './oturumSabitle'

/**
 * Supabase istemcisi giriş ve kayıt sayfalarının ilk yükünde DEĞİL (22 Ara 2026).
 *
 * İstemci sayfa çizilirken kuruluyordu: çerezleri engelleyen tarayıcıda depoya
 * dokunduğu için sayfanın tamamı çöküyor, herkes de formu görmeden ~59 KB
 * (sıkıştırılmış) kütüphane indiriyordu. Artık forma ilk dokunuşta iner,
 * gönderimde kurulur.
 */
const supabaseIstemcisi = () => import('@/lib/supabase/client').then((m) => m.createClient)

/** Formun `onFocus`u: müşteri yazarken kütüphane arkada iner, gönderim beklemez. */
export function supabaseHazirla(): void {
  supabaseIstemcisi().catch(() => {})
}

/** Çerezler kapalıysa istemci kurulurken SecurityError fırlatır; gerisi kütüphanenin inmemesidir. */
const kurulumHatasi = (e: unknown) =>
  e instanceof DOMException && e.name === 'SecurityError' ? CEREZ_KAPALI_METNI : BAGLANTI_METNI

/** E-posta ve şifreyle oturum açar. Olmazsa müşteriye söylenecek cümleyi döner. */
export async function oturumAc(email: string, password: string): Promise<string | null> {
  if (!navigator.cookieEnabled) return CEREZ_KAPALI_METNI
  try {
    const createClient = await supabaseIstemcisi()
    const { error } = await createClient().auth.signInWithPassword({ email, password })
    if (error) return girisHataMetni(error)
  } catch (e) {
    return kurulumHatasi(e)
  }
  await Promise.all([oturumuSabitle(), favorileriHesabaTasi()])
  return null
}

/**
 * Şifre sıfırlama bağlantısı ister. YALNIZ istek ulaşmadıysa hata döner;
 * adresin kayıtlı olup olmadığı hiçbir yanıttan anlaşılmaz (KVKK).
 *
 * Bağlantı önce /auth/confirm'e gider: oturum orada kurulur, sonra yeni şifre
 * ekranına aktarılır. Doğrudan /auth/sifremi-sifirla'ya gitmek oturumsuz bir
 * sayfa açıyordu ve şifre güncelleme hata veriyordu (Faz 11).
 */
export async function sifreBaglantisiIste(email: string): Promise<string | null> {
  try {
    const createClient = await supabaseIstemcisi()
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/confirm?next=/auth/sifremi-sifirla`,
    })
    return error && (!error.status || error.status >= 500) ? BAGLANTI_METNI : null
  } catch (e) {
    return kurulumHatasi(e)
  }
}
