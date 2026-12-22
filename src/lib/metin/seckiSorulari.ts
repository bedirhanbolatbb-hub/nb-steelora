import type { RehberSorusu } from './kategoriRehberi'

/**
 * Seçki sayfasının soru-cevapları (22 Ara 2026; panel → Koleksiyonlar → "Sık
 * sorulanlar", site_content `koleksiyon_sss_<slug>`).
 *
 * Yazımı: soru bir satır, cevabı hemen altında; sorular arasında boş satır.
 * Cevapta [görünen metin](/site-içi-yol) bağlantı olur.
 */
export function sorulariOku(metin: string | null | undefined): RehberSorusu[] {
  return (metin ?? '').split(/\r?\n[ \t]*\r?\n/).flatMap((blok) => {
    const [soru, ...cevap] = blok
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    return soru && cevap.length > 0 ? [{ soru, cevap: cevap.join(' ') }] : []
  })
}
