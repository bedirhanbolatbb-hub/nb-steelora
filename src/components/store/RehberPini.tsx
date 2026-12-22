import { pinGorseli, pinMedyasi } from '@/lib/blog/rss'
import { SITE_URL } from '@/lib/seo'

/**
 * Yazı sonunda dikey rehber görseli ve Pinterest'e kaydetme bağlantısı
 * (22 Ara 2026). Görsel sitenin kendi adresinde: görsel aramada yazıya
 * bağlanır. Pinterest'e medya deposundaki kopyası verilir (bkz. PIN_MEDYASI);
 * kaydedilen Pin doğrudan yazıya döner. Görseli olmayan yazıda basılmaz.
 */
export default function RehberPini({ slug, baslik }: { slug: string; baslik: string }) {
  const gorsel = pinGorseli(slug)
  const medya = pinMedyasi(slug)
  if (!gorsel || !medya) return null
  const e = encodeURIComponent
  const kaydet = `https://www.pinterest.com/pin/create/button/?url=${e(`${SITE_URL}/blog/${slug}`)}&media=${e(medya)}&description=${e(baslik)}`
  return (
    <aside aria-label="Rehberi kaydedin" className="mt-10 flex items-center gap-5 border-t border-line pt-8">
      {/* eslint-disable-next-line @next/next/no-img-element -- dosya zaten ölçüsünde; görsel dönüştürme kotası harcanmaz */}
      <img
        src={gorsel}
        alt={baslik}
        width={1000}
        height={1500}
        loading="lazy"
        decoding="async"
        className="h-auto w-[104px] shrink-0 rounded-[4px] border border-line"
      />
      <div>
        <p className="font-heading text-[18px] font-medium leading-snug text-ink">Rehberi sonra okumak için kaydedin</p>
        <a
          href={kaydet}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex min-h-[44px] items-center font-body text-[14px] text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
        >
          Pinterest&apos;te kaydet
        </a>
      </div>
    </aside>
  )
}
