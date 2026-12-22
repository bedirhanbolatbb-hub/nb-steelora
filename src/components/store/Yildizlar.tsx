import { cn } from '@/lib/utils'

const YILDIZ =
  'M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z'

/** Beş yıldızlı puan. Ekran okuyucuda "5 üzerinden 4" diye okunur. */
export default function Yildizlar({ puan, boy = 'h-4 w-4' }: { puan: number; boy?: string }) {
  return (
    <div role="img" aria-label={`5 üzerinden ${puan}`} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <svg
          key={s}
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn(boy, s <= Math.round(puan) ? 'fill-accent-line text-accent-deep' : 'fill-none text-line-strong')}
          aria-hidden
        >
          <path d={YILDIZ} />
        </svg>
      ))}
    </div>
  )
}
