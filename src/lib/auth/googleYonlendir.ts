import { GOOGLE_ISTEMCI_KIMLIGI } from './google'

/**
 * Google ile giriş — yönlendirmeli akış (19 Ara 2026).
 *
 * NEDEN: Google'ın sayfaya gömülen düğmesi (gsi/client betiği + çerçeve) bazı
 * tarayıcılarda hiç yüklenmiyordu: BB'nin iPhone Safari'sinde (normal sekme)
 * ve ilk denemede Chrome'un gizli penceresinde düğme görünmedi. Bu akış
 * Google'ın hiçbir betiğini sayfaya yüklemez: düğme bizim, tıklanınca müşteri
 * Google'ın kendi sayfasına gider, hesabını seçer ve /giris/google'a döner.
 *
 * Gizli anahtar gerekmez: Google kimlik belgesini (id_token) adresin # kısmında
 * verir — bu kısım sunucuya hiç gitmez — ve Supabase belgeyi Google'ın
 * imzasıyla doğrular (signInWithIdToken), sitenin istemci kimliğine verildiğini
 * de denetler.
 *
 * Güvenlik: state (başka bir sitenin başlattığı girişe karşı) ve nonce
 * (belgenin yeniden kullanılmasına karşı) yalnız bu sekmenin oturum belleğinde
 * tutulur; dönüşte eşleşmezse ya da 15 dakika geçtiyse giriş yapılmaz. Google'a
 * nonce'un SHA-256 özeti gider, Supabase'e ham hâli (Supabase özeti kendisi
 * hesaplayıp belgedekiyle karşılaştırır).
 *
 * Google Cloud → NB STEELORA → nb-steelora → Google Auth Platform → Clients →
 * "nbsteelora.com" → Authorized redirect URIs: https://www.nbsteelora.com/giris/google
 * ve https://nbsteelora.com/giris/google. Bu adresler orada yoksa Google
 * "redirect_uri_mismatch" der.
 */
export const GOOGLE_DONUS_YOLU = '/giris/google'
const ANAHTAR = 'nb_google_giris'
const GECERLILIK_MS = 15 * 60 * 1000

export type GoogleBaglam = 'kayit' | 'giris'

type Kayit = { state: string; nonce: string; donus: string | null; baglam: GoogleBaglam; t: number }

export type GoogleDonusu =
  | { token: string; nonce: string; donus: string | null; baglam: GoogleBaglam }
  | { hata: 'iptal' | 'gecersiz' }

function rastgele(bayt: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bayt)), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function sha256Hex(metin: string): Promise<string> {
  const ozet = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(metin))
  return Array.from(new Uint8Array(ozet), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Yalnız site içi yol (açık yönlendirme yok). */
function guvenliYol(yol: string | null): string | null {
  return yol && yol.startsWith('/') && !yol.startsWith('//') ? yol : null
}

/** Müşteriyi Google'ın hesap seçme sayfasına gönderir. */
export async function googleaYonlen(baglam: GoogleBaglam, donus: string | null): Promise<void> {
  const state = rastgele(16)
  const nonce = rastgele(32)
  const kayit: Kayit = { state, nonce, donus: guvenliYol(donus), baglam, t: Date.now() }
  sessionStorage.setItem(ANAHTAR, JSON.stringify(kayit))
  const p = new URLSearchParams({
    client_id: GOOGLE_ISTEMCI_KIMLIGI,
    redirect_uri: `${window.location.origin}${GOOGLE_DONUS_YOLU}`,
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce: await sha256Hex(nonce),
    state,
    prompt: 'select_account',
    hl: 'tr',
  })
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${p.toString()}`)
}

/**
 * Dönüşte adresin # kısmını okur ve HEMEN siler (belge tarayıcı geçmişinde
 * kalmasın). Kayıt tek kullanımlıktır: okunduğu anda oturum belleğinden düşer.
 */
export function googleDonusunuOku(): GoogleDonusu {
  const hash = new URLSearchParams(window.location.hash.slice(1))
  let ham: string | null = null
  try {
    ham = sessionStorage.getItem(ANAHTAR)
    sessionStorage.removeItem(ANAHTAR)
  } catch {
    ham = null
  }
  history.replaceState(null, '', window.location.pathname)

  if (hash.get('error')) return { hata: 'iptal' }
  let kayit: Kayit | null = null
  try {
    kayit = ham ? (JSON.parse(ham) as Kayit) : null
  } catch {
    kayit = null
  }
  const token = hash.get('id_token')
  if (!kayit || !token || hash.get('state') !== kayit.state || Date.now() - kayit.t > GECERLILIK_MS) {
    return { hata: 'gecersiz' }
  }
  return { token, nonce: kayit.nonce, donus: guvenliYol(kayit.donus), baglam: kayit.baglam }
}
