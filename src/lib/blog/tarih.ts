import { tarih } from '@/lib/metin/ekler'

/**
 * Yazının görünen tarihi (22 Ara 2026): yayından bir haftadan uzun süre sonra
 * düzenlendiyse güncelleme günü. Yenilenen rehber hâlâ ilk yayın gününü
 * gösteriyordu. Yayınlanmamış yazıda null.
 */
export function yaziTarihi(y: { published_at: string | null; updated_at?: string | null }): { gun: string; metin: string } | null {
  if (!y.published_at) return null
  const guncel = y.updated_at && Date.parse(y.updated_at) - Date.parse(y.published_at) > 7 * 86_400_000 ? y.updated_at : null
  return { gun: guncel ?? y.published_at, metin: `${guncel ? 'Güncelleme: ' : ''}${tarih(guncel ?? y.published_at, true)}` }
}
