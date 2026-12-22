/** Tarayıcıda saklanan ödeme anahtarları — tablo: lib/legal/cerezEnvanteri. */
export const TASLAK_ANAHTARI = 'nb_odeme_taslak'
export const KUPON_ANAHTARI = 'nb_kupon'
export const KART_DENEMESI_ANAHTARI = 'nb_kart_denemesi'

const DENEME_SURESI_MS = 2 * 60 * 60 * 1000

/**
 * Tosla sayfasına geçilen son kart denemesi (yalnız bu sekme, 2 saat).
 * Ödeyip dönüşü yarıda kalan müşteri ödeme sayfasını yeniden açınca önceki
 * denemeden söz edilmiyordu; ikinci kez ödeyebilirdi (22 Ara 2026).
 */
export function kartDenemesiYaz(siparisNo: string): void {
  try {
    window.sessionStorage.setItem(KART_DENEMESI_ANAHTARI, JSON.stringify({ no: siparisNo, t: Date.now() }))
  } catch {
    // Depolama kapalıysa uyarı çıkmaz; sipariş takibi yine sonucu gösterir.
  }
}

export function kartDenemesiOku(): string | null {
  try {
    const d = JSON.parse(window.sessionStorage.getItem(KART_DENEMESI_ANAHTARI) ?? 'null')
    return typeof d?.no === 'string' && Date.now() - Number(d.t) < DENEME_SURESI_MS ? d.no : null
  } catch {
    return null
  }
}

export function kartDenemesiSil(): void {
  try {
    window.sessionStorage.removeItem(KART_DENEMESI_ANAHTARI)
  } catch {
    // yoksay
  }
}

/**
 * Sipariş tamamlandı: form taslağı, kart denemesi ve kullanılan indirim kodu
 * geride kalmaz (kod kalırsa sonraki siparişte "kullanılmış kod" uyarısı çıkıyordu).
 */
export function siparisIzleriniSil(): void {
  kartDenemesiSil()
  try {
    window.sessionStorage.removeItem(TASLAK_ANAHTARI)
    window.localStorage.removeItem(KUPON_ANAHTARI)
  } catch {
    // Depolama kapalıysa silinecek bir şey de yoktur.
  }
}
