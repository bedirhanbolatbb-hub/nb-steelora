/**
 * Google ile giriş (19 Ara 2026, BB: "tek tek e-posta girmek zor geliyor").
 *
 * Google'ın kendi düğmesi sitenin içinde açılır (Google Identity Services);
 * onay penceresinde müşteri "nbsteelora.com" adını görür. Google'dan gelen
 * kimlik belgesi Supabase'e verilir (signInWithIdToken); şifre yoktur.
 *
 * İstemci kimliği gizli değildir (her ziyaretçinin tarayıcısına gider). BOŞSA
 * düğme hiç basılmaz. Kaynak: Google Cloud, NB STEELORA hesabı, "nb-steelora"
 * projesi → Google Auth Platform → Clients → "nbsteelora.com" (Web; kökenler
 * https://www.nbsteelora.com ve https://nbsteelora.com; yayında). Supabase'te
 * Google sağlayıcısı açık, Client IDs'e bu kimlik yazılı; gizli anahtar
 * kullanılmıyor (yalnız Google'ın kimlik belgesi doğrulanıyor).
 */
export const GOOGLE_ISTEMCI_KIMLIGI = '497755348981-etdglk5kmk9nrmmjatp28k9fs091em9o.apps.googleusercontent.com'

/**
 * Instagram, Facebook, TikTok gibi uygulamaların içindeki tarayıcılar ve
 * telefondaki gömülü pencereler: Google bu pencerelerde girişi engelliyor
 * ("403 disallowed_useragent"). Orada düğme hiç gösterilmez, e-posta formu
 * kalır.
 *
 * 22 Ara 2026: Threads (Barcelona) ve LinkedIn listede yoktu; adı bilinmeyen
 * iPhone pencerelerinde de düğme görünüyordu. Gömülü iPhone penceresinin genel
 * işareti, kimlikte "Safari/" bulunmamasıdır; Safari, Chrome, Firefox ve Google
 * uygulamasının kimliğinde bulunur.
 */
export function uygulamaIciTarayici(ua: string): boolean {
  return (
    /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Barcelona|LinkedInApp|Line\/|TikTok|musical_ly|Bytedance|Snapchat|Pinterest|Twitter|; wv\)/i.test(ua) ||
    (/iPhone|iPod|iPad/.test(ua) && !/Safari\//.test(ua))
  )
}
