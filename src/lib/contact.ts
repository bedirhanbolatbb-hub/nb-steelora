/**
 * İletişim bilgilerinin tek kaynağı (Faz 11).
 *
 * WhatsApp numarası altı ayrı dosyada elle yazılıydı; numara değişince biri
 * unutulabiliyordu. Numara yalnız burada durur, her yer buradan okur.
 */

/** Müşterinin yazacağı adres; lib/seo ORG_EMAIL aynı değeri okur. */
export const ILETISIM_EPOSTASI = 'info@nbsteelora.com'

/** Uluslararası biçim, yalnız rakam — wa.me bağlantısı bunu ister. */
export const WHATSAPP_NUMBER = '905051984646'

/** Ekranda gösterilecek yerel biçim. */
export const WHATSAPP_DISPLAY = '0505 198 46 46'

/** wa.me bağlantısı; metin verilirse hazır mesajla açılır. */
export function whatsappUrl(mesaj?: string): string {
  const taban = `https://wa.me/${WHATSAPP_NUMBER}`
  return mesaj ? `${taban}?text=${encodeURIComponent(mesaj)}` : taban
}

/** Mail şablonları gibi statik metinlerde kullanılan hazır bağlantı. */
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`

/** Yanıt saatleri — alt bilgi ve ürün sayfasındaki WhatsApp düğmesi aynı yerden okur (22 Ara 2026). */
export const YANIT_SAATLERI = 'Pazartesi–Cuma, 09.00–18.00'
