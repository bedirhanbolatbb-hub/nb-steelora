import { formatPrice } from '@/lib/utils'

/**
 * Üstü çizili önceki fiyat (22 Ara 2026).
 *
 * Üst çizgi yalnız gözle görülür: ekran okuyucu iki fiyatı arka arkaya okuyor,
 * hangisinin geçerli olduğu anlaşılmıyordu. Sözü görünmeyen yazıyla veriyor.
 */
export default function EskiFiyat({ tutar, className = '' }: { tutar: number; className?: string }) {
  return (
    <s className={className}>
      <span className="sr-only">Önceki fiyat: </span>
      {formatPrice(tutar)}
    </s>
  )
}
