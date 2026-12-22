import { oku, sil, yaz } from '@/lib/depo'

const ANAHTAR = 'nb_yeni_uye'

/**
 * Dönüş adresiyle üye olan müşteri (ör. ödemeden gelen) "Hesabınız açıldı"
 * ekranını görmeden sayfasına dönüyordu; indiriminin hazır olduğunu söyleyen
 * tek kelime yoktu (22 Ara 2026). İşaret bu sekmede durur, döndüğü sayfada bir
 * kez okunur (HosGeldinKarti). Adrese ek yazılmaz: paylaşılan bağlantı temiz
 * kalır, sayfa yine önbellekten verilir.
 */
export function yeniUyeyiIsaretle(): void {
  yaz(ANAHTAR, '1', 'oturum')
}

/** İşareti okur ve siler. */
export function yeniUyeMi(): boolean {
  const isaretli = oku(ANAHTAR, 'oturum') !== null
  if (isaretli) sil(ANAHTAR, 'oturum')
  return isaretli
}
