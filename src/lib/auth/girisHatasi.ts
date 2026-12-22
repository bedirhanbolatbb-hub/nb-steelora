/** Çerez ya da depolama kapalı: oturum bu tarayıcıda tutulamaz. */
export const CEREZ_KAPALI_METNI =
  'Tarayıcınız çerezleri engelliyor; giriş için çerezlere izin verin. Siparişinizi üye olmadan da verebilirsiniz.'

export const BAGLANTI_METNI = 'Bağlantı kurulamadı. Lütfen yeniden deneyin.'

/** Üyelik sunucuda düştü: müşteri siparişinin buna bağlı olmadığını bilsin. */
export const KAYIT_HATASI = 'Hesabınız açılamadı. Lütfen yeniden deneyin. Sipariş vermek için üyelik gerekmez.'

/**
 * Giriş denemesinin hatasını müşteriye söylenecek cümleye çevirir (22 Ara 2026).
 *
 * Bağlantı koptuğunda da "e-posta veya şifre hatalı" deniyordu; şifresi doğru
 * olan müşteri şifresini sıfırlamaya gidiyordu. Supabase'e ulaşılamadıysa
 * durum kodu yoktur ya da 0'dır.
 */
export function girisHataMetni(hata: { status?: number }): string {
  if (hata.status === 429) return 'Çok sayıda deneme yapıldı. Lütfen birkaç dakika sonra yeniden deneyin.'
  if (!hata.status || hata.status >= 500) return BAGLANTI_METNI
  return 'E-posta veya şifre hatalı'
}
