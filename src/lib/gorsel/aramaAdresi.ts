import { SITE_URL } from '@/lib/seo'

/**
 * Panel medyasının arama motorlarına verilen adresi (23 Ara 2026).
 *
 * NEDEN: Supabase, herkese açık dosyaları `X-Robots-Tag: none` başlığıyla
 * veriyor (23 Ara ölçümü). Google o adresteki fotoğrafı Görseller'e almaz, arama
 * sonucunun yanındaki küçük resimde de kullanmaz. Aynı dosya kendi alan
 * adımızdan (app/gorsel) o başlık olmadan verilir.
 *
 * PAYLAŞIM GÖRSELİNDE (og:image) DEPO ADRESİ KALIR: sitenin bot kalkanı
 * telefonların bağlantı önizlemesini kendi adresimizde durduruyor (22–23 Ara
 * ölçümü); medya deposunun önünde kalkan yok. Pinterest beslemesine bu kareler
 * hiç girmez (lib/besleme/gorselListeleri kanalKareleri).
 */

/** api/panel/media'nın ürettiği yol: "2026-12-24/samanyolu-bileklik-nbb083-x7k2ab.jpg". */
export const MEDYA_YOLU = /^\d{4}-\d{2}-\d{2}\/[a-z0-9][a-z0-9-]*\.(?:jpg|png|webp)$/

/** Medya deposunun herkese açık kökü (bu proje). */
const DEPOLAR = `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').trim().replace(/\/$/, '')}/storage/v1/object/public/`
export const MEDYA_DEPOSU = `${DEPOLAR}media/`
/** Ürün videolarının deposu (api/panel/media ilk videoda kurar). */
export const VIDEO_DEPOSU = `${DEPOLAR}video/`

/** Depodaki fotoğrafın kendi alan adımızdaki adresi; başka adres olduğu gibi döner. */
export function aramaAdresi(url: string): string {
  if (!url.startsWith(MEDYA_DEPOSU)) return url
  const yol = url.slice(MEDYA_DEPOSU.length).replace(/[?#].*$/, '')
  return MEDYA_YOLU.test(yol) ? `${SITE_URL}/gorsel/${yol}` : url
}
