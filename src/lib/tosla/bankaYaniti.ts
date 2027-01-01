/**
 * Banka yanıtının müşteriye ve panele Türkçe açıklaması (21 Kas 2026).
 *
 * Tosla, kartı reddeden bankanın yanıtını İngilizce ve kısa iletiyor (ör.
 * "Transaction is not valid."). Ödeme sayfasında müşteri bunu okuyup ne
 * yapacağını anlamıyor, "ödeme yapamıyorum" diye yazıyordu. Banka yanıt kodu
 * (ISO 8583) biliniyorsa ona, bilinmiyorsa mesajın kendisine bakılır.
 *
 * Uydurma yok: açıklamalar bu kodların bankalarca yaygın kullanılan
 * anlamlarıdır; kesin olmayan yerde "çoğunlukla" denir. Eşleşme yoksa null
 * döner, ekran bankanın kendi mesajını basar.
 *
 * Saf fonksiyon (tarayıcıda da çalışır): ödeme sonucu sayfası ve panel kullanır.
 */

const KODLAR: Record<string, string> = {
  '05':
    'Bankanız işlemi onaylamadı. Kartın internet alışverişine açık olduğunu bankanızın uygulamasından kontrol edebilir ya da başka bir kartla deneyebilirsiniz.',
  // 1 Oca 2027: Tosla'nın hareket dökümü okundu. Bu kodla dönen beş denemenin
  // beşinde de müşteri bankasının şifre adımını geçmiş (geçemeseydi kod "MD:…"
  // olurdu), ret ondan sonra gelmiş: kart internet alışverişine açık. Müşteriyi
  // bankasına göndermek onu oyalar (bkz. kartSistemindenOlabilir).
  '12':
    'Bankanızın doğrulama adımı tamamlandı, ödeme ondan sonra onaylanmadı. Sebep büyük olasılıkla kartınız değil, kart ödeme sistemimizdeki bir aksaklık.',
  '14': 'Kart numarası bankada bulunamadı. Numarayı kontrol edip yeniden deneyin.',
  '51': 'Kartınızın kullanılabilir limiti ya da bakiyesi bu tutar için yetersiz.',
  '54': 'Kartınızın son kullanma tarihi geçmiş görünüyor. Başka bir kartla deneyebilirsiniz.',
  '57':
    'Kartınız bu işleme kapalı; çoğunlukla internet alışverişi kapalıdır. Bankanızın uygulamasından açabilir ya da başka bir kartla deneyebilirsiniz.',
  '58': 'Bankanız bu kartla bu ödemeye izin vermedi. Başka bir kartla deneyebilirsiniz.',
  '61': 'Kartınızın işlem tutarı sınırı aşıldı. Bankanızın uygulamasından sınırı kontrol edebilirsiniz.',
  '62': 'Kartınız kısıtlı görünüyor. Bankanızla görüşebilir ya da başka bir kartla deneyebilirsiniz.',
  '65': 'Kartınızın günlük işlem sayısı sınırı doldu. Başka bir kartla ya da daha sonra deneyebilirsiniz.',
  '91': 'Bankanıza şu an ulaşılamadı. Birkaç dakika sonra yeniden deneyin.',
  '96': 'Bankanızın sisteminde geçici bir sorun oluştu. Birkaç dakika sonra yeniden deneyin.',
}

const UC_D =
  '3D Secure doğrulaması tamamlanamadı (bankanızın gönderdiği tek kullanımlık şifre adımı). Yeniden deneyebilir ya da başka bir kartla ödeyebilirsiniz.'

/** Küçük harf + noktasız ı → i: "Insufficient" Türkçe kurala göre "ınsufficient" oluyor, desen tutmuyordu. */
const duz = (mesaj: string | null | undefined): string =>
  typeof mesaj === 'string' ? mesaj.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i') : ''

export function bankaYanitiAciklamasi(
  kod: string | null | undefined,
  mesaj: string | null | undefined
): string | null {
  const k = typeof kod === 'string' ? kod.trim() : ''
  if (k && KODLAR[k]) return KODLAR[k]
  const m = duz(mesaj)
  if (!m) return null
  if (/3d|3-d|secure|notenrolled/.test(m)) return UC_D
  if (/not valid|invalid transaction|geçersiz işlem|gecersiz islem/.test(m)) return KODLAR['12']
  if (/do not honou?r|onaylanmad/.test(m)) return KODLAR['05']
  if (/insufficient|yetersiz/.test(m)) return KODLAR['51']
  if (/expired|süresi dolmuş|son kullanma/.test(m)) return KODLAR['54']
  if (/not permitted|izin verilmeyen|kapali/.test(m)) return KODLAR['57']
  return null
}

/**
 * Ret müşterinin kartından değil, üye işyeri tanımımızdan ya da ödeme
 * kuruluşundan da kaynaklanıyor olabilir mi? (31 Ara 2026)
 *
 * Kod 12 ("Transaction is not valid"), 3D kaydı bulunamadı (NotEnrolled; 16
 * Kas'ta tanım eksikliğinden çıkmıştı) ve 3D yanıtı okunamadı (Parse Hatası).
 * Bu yanıtlarda aynı kartla yeniden denemek müşteriyi oyalıyor: iki müşteri üçer
 * kez denedi, hiçbiri geçmedi. Sonuç sayfası bu durumda önce havale/EFT'yi
 * gösterir. Bakiye, limit, süresi dolmuş kart gibi yanıtlar buraya girmez.
 */
export function kartSistemindenOlabilir(
  kod: string | null | undefined,
  mesaj: string | null | undefined
): boolean {
  if (typeof kod === 'string' && kod.trim() === '12') return true
  return /not valid|invalid transaction|geçersiz işlem|gecersiz islem|parse|notenrolled/.test(duz(mesaj))
}
