import { ExternalLink } from 'lucide-react'
import { gorselBoyutu } from '@/lib/images'
import { cn } from '@/lib/utils'

/**
 * Panelde ürün adı → sitedeki ürün sayfası (19 Ara 2026, BB: "panelde ürün
 * isimlerine tıklayınca nbsteelora.com'da o ürünün ekranı açılsın; hangi ürün
 * olduğunu görmek için tek tek uğraşıyorum").
 *
 * Yeni sekmede açılır. Panel çerezi taşıyan tarayıcıdan yapıldığı için bu
 * ziyaret ölçüme yazılmaz (lib/analytics/kendiTrafik). Görsel verilirse adın
 * soluna küçük fotoğraf konur — Trendyol CDN'inin küçültülmüş kopyası
 * (lib/images gorselBoyutu), sunucu süresi harcamaz.
 */
export default function UrunBaglantisi({
  ad,
  slug,
  gorsel,
  className,
}: {
  ad: string
  slug?: string | null
  gorsel?: string | null
  className?: string
}) {
  const kucuk = gorsel ? gorselBoyutu(gorsel, 80) : null
  const icerik = (
    <>
      {kucuk && (
        // eslint-disable-next-line @next/next/no-img-element -- küçük CDN kopyası; next/image dönüşüm kotası harcanmasın
        <img
          src={kucuk}
          alt=""
          width={28}
          height={42}
          loading="lazy"
          decoding="async"
          className="h-[42px] w-7 shrink-0 rounded-[3px] bg-[var(--p-bg)] object-cover"
        />
      )}
      <span className="min-w-0 truncate">{ad}</span>
    </>
  )

  if (!slug) {
    return <span className={cn('inline-flex min-w-0 max-w-full items-center gap-2', className)}>{icerik}</span>
  }

  return (
    <a
      href={`/urun/${slug}`}
      target="_blank"
      rel="noopener noreferrer"
      title="Sitede aç"
      className={cn(
        'group inline-flex min-w-0 max-w-full items-center gap-2 text-[var(--p-ink)] hover:text-[var(--p-accent-deep)]',
        className
      )}
    >
      {icerik}
      <ExternalLink size={11} className="shrink-0 opacity-40 group-hover:opacity-100" aria-hidden="true" />
    </a>
  )
}
