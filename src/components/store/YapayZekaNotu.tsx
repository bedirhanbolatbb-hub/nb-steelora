import { cn } from '@/lib/utils'

/**
 * Yapay zekâ ile üretilmiş fotoğrafın üstündeki not (Ticari Reklam Yön. m.18/8,
 * 1 Ağustos 2026). Ana sayfa slaydı ve ürün fotoğrafları aynı notu basar.
 */
export default function YapayZekaNotu({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'pointer-events-none rounded-[3px] bg-ink/75 px-2 py-1 font-body text-[11px] leading-snug text-white',
        className
      )}
    >
      Yapay zekâ ile üretilmiş görsel
    </span>
  )
}
