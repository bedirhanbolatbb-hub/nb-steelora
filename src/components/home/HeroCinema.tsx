import Image from 'next/image'
import Link from 'next/link'
import { BLUR_PLACEHOLDER, IMAGE_QUALITY, isRemoteMedia } from '@/lib/images'

/**
 * Hero v2 ("Sessiz Atölye") — kolaj yerine tek full-bleed sinema karesi.
 * Kaynak: Kürasyon'daki hero_top ürününün ilk görseli. Görsel yoksa boş krem
 * kutu ASLA basılmaz: ivory zemin + büyük tipografi fallback'ine düşer.
 * Metinler site_content'ten (mevcut anahtarlar), CTA'lar değişmedi.
 */
export default function HeroCinema({
  c,
  image,
  imageHref,
  blur,
}: {
  c: Record<string, string>
  image: string | null
  imageHref: string | null
  /** Görselden üretilmiş gerçek blur (lib/blur); yoksa marka tonu sabiti. */
  blur?: string
}) {
  const baslik1 = c.hero_title_line1 || 'Çelik'
  const baslik2 = c.hero_title_line2 || 've kaplama'
  const baslik3 = c.hero_title_line3 || 'takılar'

  const metinBlogu = (
    <div className="max-w-[1400px] mx-auto px-4 lg:px-8 w-full">
      <div className="max-w-xl">
        {/* Fotoğraflı hero KOYU zemindir: orada AÇIK altın doğru seçim,
            koyu ton okunmaz olurdu (Faz 24 kontrast düzeltmesinin istisnası). */}
        <span className={`eyebrow hero-line ${image ? 'eyebrow-acik' : ''}`}>
          {/* Faz 11A: varsayılan "Yeni Koleksiyon — 2026" idi ama katalogda yeni
              ürün yok — karşılığı olmayan bir vaat. Yerine her zaman doğru olan
              iki bilgi. Panelde hero_badge doluysa o basılır. */}
          {c.hero_badge || '316L Çelik · Tüm siparişlerde ücretsiz kargo'}
        </span>
        <h2
          className={`font-heading text-[42px] sm:text-[56px] lg:text-[68px] font-medium leading-[1.05] mt-4 hero-line ${
            image ? 'text-white' : 'text-ink'
          }`}
          style={{ '--hero-delay': '70ms' } as React.CSSProperties}
        >
          {baslik1} <span className={`italic ${image ? 'text-[#E5C990]' : 'text-accent-deep'}`}>{baslik2}</span> {baslik3}
        </h2>
        <p
          className={`text-[15px] lg:text-[16px] font-body leading-relaxed mt-5 max-w-md hero-line ${
            image ? 'text-white/85' : 'text-ink-soft'
          }`}
          style={{ '--hero-delay': '140ms' } as React.CSSProperties}
        >
          {c.hero_description || '316L paslanmaz çelik ve kaplama takılar. Her ürünün malzemesi kendi sayfasında yazar.'}
        </p>
        <div
          className="flex flex-wrap items-center gap-5 mt-8 hero-line"
          style={{ '--hero-delay': '210ms' } as React.CSSProperties}
        >
          <Link
            prefetch={false}
            href="/urunler"
            className={`basis inline-flex min-h-[52px] items-center text-[13px] uppercase tracking-[0.1em] font-body font-semibold px-8 rounded-[4px] ${
              image
                ? 'bg-bg text-ink hover:bg-accent-deep hover:text-white'
                : 'bg-ink text-bg hover:bg-accent-deep'
            }`}
          >
            {c.hero_cta || 'Koleksiyonu Keşfet'}
          </Link>
          <Link
            prefetch={false}
            href="/#one-cikanlar"
            className={`inline-flex min-h-[44px] items-center text-[13px] uppercase tracking-[0.1em] font-body font-medium underline underline-offset-4 transition-colors ${
              image ? 'text-white/80 hover:text-white' : 'text-accent-deep hover:text-ink'
            }`}
          >
            Öne Çıkanlar →
          </Link>
        </div>
      </div>
    </div>
  )

  if (!image) {
    // Zarif fallback: ivory zemin + büyük tipografi
    return (
      <section className="bg-surface-muted border-b border-line flex items-center min-h-[60vh] py-20">
        {metinBlogu}
      </section>
    )
  }

  return (
    <section className="relative min-h-[85vh] lg:min-h-[75vh] flex items-end lg:items-center overflow-hidden">
      {imageHref ? (
        <Link prefetch={false} href={imageHref} className="absolute inset-0" aria-label="Hero ürününe git">
          <Image
            src={image}
            unoptimized={isRemoteMedia(image)}
            alt=""
            fill
            priority
            fetchPriority="high"
            quality={IMAGE_QUALITY}
            sizes="100vw"
            placeholder="blur"
            blurDataURL={blur || BLUR_PLACEHOLDER}
            className="object-cover hero-media"
          />
        </Link>
      ) : (
        <Image
          src={image}
          unoptimized={isRemoteMedia(image)}
          alt=""
          fill
          priority
          fetchPriority="high"
          quality={IMAGE_QUALITY}
          sizes="100vw"
          placeholder="blur"
          blurDataURL={blur || BLUR_PLACEHOLDER}
          className="object-cover hero-media"
        />
      )}

      {/* Alttan koyu gradyan — metin okunurluğu */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/35 to-ink/10" />

      <div className="relative w-full pb-16 pt-40 lg:py-24">{metinBlogu}</div>
    </section>
  )
}
