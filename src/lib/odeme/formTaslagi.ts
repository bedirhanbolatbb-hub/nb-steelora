/**
 * Ödeme formu taslağı (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: banka reddinden dönen, geri tuşuna basan, sayfayı yenileyen
 * ya da "üye ol" deyip gelen müşterinin yazdığı her şey (hediye notu dahil)
 * siliniyordu. /odeme `no-store` döndüğü için tarayıcının sayfa önbelleği de
 * kurtarmıyordu. İlk siparişini verecek kişi yedi alanı ikinci kez yazmak
 * zorunda kalıyordu.
 *
 * Yalnız bu sekmede (sessionStorage) durur, sunucuya gitmez; sipariş
 * tamamlanınca silinir, sekme kapanınca tarayıcı siler. Sözleşme onayı BİLEREK
 * saklanmaz: her siparişte yeniden verilir. Kart bilgisi bu sayfada hiç yok.
 * Depolama kapalıysa sessizce taslaksız çalışır.
 */
import { TASLAK_ANAHTARI as ANAHTAR } from './anahtarlar'
import type { OdemeFormu } from './dogrulama'

export type OdemeTaslagi = {
  form: OdemeFormu
  hediyeNotu: string
  kurumsal: boolean
  fatura: { firma: string; vergiDairesi: string; vergiNo: string }
  /**
   * Son gönderilen siparişin içeriği ve istek numarası. Yanıt yolda kaybolur ve
   * sayfa yenilenirse aynı içerik aynı numarayla gider; ikinci sipariş açılmaz.
   */
  istek?: { govde: string; no: string } | null
}

const metin = (d: unknown, azami: number) => (typeof d === 'string' ? d.slice(0, azami) : '')

export function taslakOku(): OdemeTaslagi | null {
  try {
    const ham = window.sessionStorage.getItem(ANAHTAR)
    if (!ham) return null
    const d = JSON.parse(ham)
    if (!d || typeof d !== 'object') return null
    return {
      form: {
        adSoyad: metin(d.form?.adSoyad, 100),
        email: metin(d.form?.email, 200),
        phone: metin(d.form?.phone, 30),
        city: metin(d.form?.city, 50),
        district: metin(d.form?.district, 50),
        address: metin(d.form?.address, 500),
      },
      hediyeNotu: metin(d.hediyeNotu, 300),
      kurumsal: d.kurumsal === true,
      fatura: {
        firma: metin(d.fatura?.firma, 150),
        vergiDairesi: metin(d.fatura?.vergiDairesi, 80),
        vergiNo: metin(d.fatura?.vergiNo, 11),
      },
      istek:
        typeof d.istek?.govde === 'string' && /^[0-9a-f]{32}$/.test(String(d.istek?.no))
          ? { govde: d.istek.govde, no: d.istek.no }
          : null,
    }
  } catch {
    return null
  }
}

export function taslakYaz(t: OdemeTaslagi): void {
  try {
    window.sessionStorage.setItem(ANAHTAR, JSON.stringify(t))
  } catch {
    // Depolama kapalı ya da dolu: form yalnız bu sayfa açıkken yaşar.
  }
}

export function taslakSil(): void {
  try {
    window.sessionStorage.removeItem(ANAHTAR)
  } catch {
    // yoksay
  }
}
