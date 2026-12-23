import Link from 'next/link'
import DuyarliGorsel from '@/components/store/DuyarliGorsel'
import { yaziTarihi } from '@/lib/blog/tarih'
import { createServiceClient } from '@/lib/supabase/service'
import type { Metadata } from 'next'
import JsonLd from '@/components/seo/JsonLd'
import KirintiYolu from '@/components/seo/KirintiYolu'
import { rehberleriGrupla } from '@/lib/blog/bolumler'
import { okumaSuresi } from '@/lib/blog/kategori'
import { webPageJsonLd, sayfaUstVerisi } from '@/lib/seo'

/** Meta açıklaması ile Blog şeması aynı cümleyi taşır. */
const BLOG_ACIKLAMA =
  'Takı rehberi: piercing bakımı ve ölçüleri, kararan takı temizliği, yüzük ve kolye ölçüsü, zincir modelleri, takı sembolleri, çelik ve kaplama farkı.'

const ustVeri = sayfaUstVerisi({
  tamBaslik: 'Takı Rehberi: Piercing, Bakım, Ölçü ve Anlamlar | NB Steelora',
  aciklama: BLOG_ACIKLAMA,
  yol: '/blog',
})
export const metadata: Metadata = {
  ...ustVeri,
  // Tarayıcı, haber okuyucu ve Pinterest akışı buradan bulur (22 Ara 2026).
  alternates: { ...ustVeri.alternates, types: { 'application/rss+xml': [{ url: '/blog/rss.xml', title: 'NB Steelora Takı Rehberi' }] } },
}

// Yazıların kendisi gibi önbellekten: panel kaydı tazeler (lib/cache/vitrin
// blogTazele). 22 Ara 2026'ya kadar her ziyarette sunucuda çiziliyordu.
export const revalidate = 86400

type Yazi = {
  id: string
  title: string
  slug: string
  excerpt: string | null
  cover_image: string | null
  published_at: string | null
  updated_at: string | null
  content: string | null
}

export default async function BlogPage() {
  const supabase = createServiceClient()
  const { data: posts, error } = await supabase
    .from('blog_posts')
    .select('id, title, slug, excerpt, cover_image, published_at, updated_at, content')
    .eq('published', true)
    .order('published_at', { ascending: false })
  // Boş liste bir gün önbellekte kalmasın: hata olunca son sağlam sayfa sunulur.
  if (error) throw new Error(`Rehber listesi okunamadı: ${error.message}`)
  // Konu başlıkları (23 Ara 2026): yazı sayısı 35'e çıktı, tek uzun listede aranan bulunmuyordu.
  const gruplar = rehberleriGrupla((posts ?? []) as Yazi[])

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:pt-10 lg:px-8">
      <JsonLd
        data={webPageJsonLd({ tip: 'Blog', ad: 'Takı Rehberi', aciklama: BLOG_ACIKLAMA, path: '/blog' })}
      />
      <KirintiYolu
        adimlar={[
          { ad: 'Ana Sayfa', path: '/' },
          { ad: 'Takı Rehberi', path: '/blog' },
        ]}
        className="mb-6"
      />
      <div data-reveal>
        <h1 className="font-heading text-[32px] font-medium leading-tight text-ink lg:text-[48px]">Takı Rehberi</h1>
        <p className="mt-2 max-w-prose font-body text-[14px] leading-relaxed text-ink-soft lg:text-[16px]">
          Piercing, takı bakımı, ölçü, anlamlar ve malzeme üzerine yazılar.
        </p>
      </div>

      {gruplar.length === 0 ? (
        <p className="mt-10 text-muted font-body text-[13px]">Henüz yayınlanmış yazı yok.</p>
      ) : (
        <>
          {gruplar.length > 1 && (
            <nav aria-label="Rehber konuları" className="mt-6 flex flex-wrap gap-2">
              {gruplar.map((g) => (
                <a
                  key={g.kimlik}
                  href={`#${g.kimlik}`}
                  className="flex min-h-[44px] items-center rounded-full border border-line bg-surface px-4 font-body text-[14px] text-ink transition-colors hover:border-accent-line hover:text-accent-deep"
                >
                  {g.baslik}
                </a>
              ))}
            </nav>
          )}
          {gruplar.map((g) => (
            <section key={g.kimlik} id={g.kimlik} aria-labelledby={`${g.kimlik}-baslik`} className="mt-12 scroll-mt-24">
              <h2 id={`${g.kimlik}-baslik`} className="mb-5 font-heading text-[24px] font-medium text-ink lg:text-[32px]">
                {g.baslik}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 lg:gap-6">
                {g.yazilar.map((y, i) => (
                  <RehberKarti key={y.id} yazi={y} sira={i} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  )
}

/** Telefonda fotoğraf solda, tek satır kart: 35 büyük kart 17 bin piksel tutuyordu (23 Ara 2026). */
function RehberKarti({ yazi, sira }: { yazi: Yazi; sira: number }) {
  const tarih = yaziTarihi(yazi)
  return (
    <Link
      prefetch={false}
      href={`/blog/${yazi.slug}`}
      className="group flex bg-surface border border-line rounded-[4px] overflow-hidden hover:border-accent-line/50 transition-colors sm:flex-col"
      data-reveal
      style={{ '--reveal-delay': `${(sira % 3) * 50}ms` } as React.CSSProperties}
    >
      <div className="relative min-h-[116px] w-[112px] shrink-0 overflow-hidden bg-surface-muted sm:aspect-[3/2] sm:min-h-0 sm:w-auto">
        {yazi.cover_image ? (
          <DuyarliGorsel
            src={yazi.cover_image}
            alt={yazi.title}
            sizes="(max-width: 639px) 112px, (max-width: 1023px) 50vw, 400px"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="font-heading text-[36px] text-muted">NB</span>
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center p-4 sm:justify-start sm:p-5">
        <div className="flex items-center gap-2 text-[12px] font-body text-muted uppercase tracking-[0.06em]">
          <time dateTime={tarih?.gun} className="hidden sm:inline">{tarih?.metin}</time>
          <span className="hidden text-line sm:inline">·</span>
          <span>{okumaSuresi(yazi.content)} dk okuma</span>
        </div>
        <h3 className="mt-1.5 font-heading text-[16px] font-semibold leading-snug text-ink transition-colors group-hover:text-accent-deep sm:mt-2 sm:text-[19px]">
          {yazi.title}
        </h3>
        {yazi.excerpt && (
          <p className="mt-2 hidden font-body text-[12px] leading-relaxed text-ink-soft line-clamp-3 sm:block">{yazi.excerpt}</p>
        )}
        <span className="mt-4 hidden self-start border-b border-accent-line pb-0.5 pt-1 font-body text-[12px] font-semibold uppercase tracking-[0.1em] text-ink sm:block">
          Yazıyı okuyun
        </span>
      </div>
    </Link>
  )
}
