/**
 * Giriş ve üyelikten sonra dönülecek adres — TEK KAPI (22 Ara 2026).
 *
 * KUSUR: dört dosyada ayrı ayrı yazılan denetim ("/" ile başlasın, "//" ile
 * başlamasın) ters eğik çizgiyi kaçırıyordu. Tarayıcı `/\kotu.example`
 * adresini `//kotu.example` diye okur: sitemizin bağlantısıyla üye olan
 * müşteri dış siteye düşerdi (kimlik avı). Sekme ve satır sonu karakterleri de
 * adresten silindiği için aynı kapıyı açıyordu (`/<sekme>/kotu.example`).
 *
 * Adres önce karakter olarak, sonra tarayıcının çözeceği hâliyle denetlenir ve
 * çözülmüş hâli döner. Site içi olmayan her şey null'dır.
 */
const SITE_ICI = /^\/(?![/\\])/
const DENEME_KOKU = 'https://site.invalid'

export function guvenliDonus(ham: string | null | undefined): string | null {
  if (!ham || !SITE_ICI.test(ham) || /[\\\u0000-\u001f\u007f]/.test(ham)) return null
  try {
    const adres = new URL(ham, DENEME_KOKU)
    // `/.//kotu.example` çözülünce `//kotu.example` olur; bu yüzden sonuç da denetlenir.
    const yol = adres.pathname + adres.search + adres.hash
    return adres.origin === DENEME_KOKU && SITE_ICI.test(yol) ? yol : null
  } catch {
    return null
  }
}

/** Adres çubuğundaki `?donus=` — giriş ve kayıt sayfaları tarayıcıda okur. */
export function adrestekiDonus(): string | null {
  return guvenliDonus(new URLSearchParams(window.location.search).get('donus'))
}

/** Giriş ↔ kayıt bağlantıları dönüş adresini taşır (ödemeden gelen müşteri ödemesine döner). */
export function donusluAdres(sayfa: '/giris' | '/kayit', donus: string | null): string {
  return donus ? `${sayfa}?donus=${encodeURIComponent(donus)}` : sayfa
}
