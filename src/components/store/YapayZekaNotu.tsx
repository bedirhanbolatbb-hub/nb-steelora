import { cn } from '@/lib/utils'

/**
 * Yapay zekâ ile üretilmiş fotoğrafın üstündeki not (Ticari Reklam Yön. m.18/8,
 * 1 Ağustos 2026). Ana sayfa slaydı ve ürün fotoğrafları aynı notu basar.
 * `sade`: kutusuz, gölgeli beyaz yazı (ürün sayfası, 27 Ara 2026); arkasında galerinin
 * alt gölgesi durur, açık renkli fotoğrafta da okunur.
 */
export default function YapayZekaNotu({ className, sade = false }: { className?: string; sade?: boolean }) {
  return (
    <span
      className={cn(
        'pointer-events-none font-body text-[11px] leading-snug text-white',
        sade ? '[text-shadow:0_0_3px_rgb(0_0_0/.6)]' : 'rounded-[3px] bg-ink/75 px-2 py-1',
        className
      )}
    >
      Yapay zekâ ile üretilmiş görsel
    </span>
  )
}
