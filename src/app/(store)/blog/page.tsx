import Link from 'next/link'
import { gorselBoyutu, isRemoteMedia } from '@/lib/images'
import { yaziTarihi } from '@/lib/blog/tarih'
import Image from 'next/image'
import { createServiceClient } from '@/lib/supabase/service'
import type { Metadata } from 'next'
import JsonLd from '@/components/seo/JsonLd'
import KirintiYolu from '@/components/seo/KirintiYolu'
import { okumaSuresi } from '@/lib/blog/kategori'
import { webPageJsonLd, sayfaUstVerisi } from '@/lib/seo'

/** Meta açıklaması ile Blog şeması aynı cümleyi taşır. */
const BLOG_ACIKLAMA =
  'Takı malzemesi, kararma, ölçü ve bakım rehberleri: çelik, kaplama, bijuteri, charm bileklik, yüzük ölçüsü ve kolye zinciri uzunluğu.'

const ustVeri = sayfaUstVerisi({
  tamBaslik: 'Takı Rehberi: Malzeme, Ölçü ve Bakım Yazıları | NB Steelora',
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

export default async function BlogPage() {
  const supabase = createServiceClient()
  const { data: posts, error } = await supabase
    .from('blog_posts')
    .select('id, title, slug, excerpt, cover_image, published_at, updated_at, content')
    .eq('published', true)
    .order('published_at', { ascending: false })
  // Boş liste bir gün önbellekte kalmasın: hata olunca son sağlam sayfa sunulur.
  if (error) throw new Error(`Rehber listesi okunamadı: ${error.message}`)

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
      <div className="mb-10" data-reveal>
        <h1 className="font-heading text-[32px] font-medium leading-tight text-ink lg:text-[48px]">Takı Rehberi</h1>
        <p className="mt-2 max-w-prose font-body text-[14px] leading-relaxed text-ink-soft lg:text-[16px]">
          Takı malzemesi, kararma, ölçü ve bakım üzerine yazılar.
        </p>
      </div>

      {(!posts || posts.length === 0) ? (
        <p className="text-muted font-body text-[13px]">Henüz yayınlanmış yazı yok.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-6">
          {posts.map((post, i) => (
            <Link
              prefetch={false}
              key={post.id}
              href={`/blog/${post.slug}`}
              className="group flex flex-col bg-surface border border-line rounded-[4px] overflow-hidden hover:border-accent-line/50 transition-colors"
              data-reveal
              style={{ '--reveal-delay': `${(i % 3) * 50}ms` } as React.CSSProperties}
            >
              <div className="relative aspect-[3/2] bg-surface-muted overflow-hidden">
                {post.cover_image ? (
                  <Image
                    src={gorselBoyutu(post.cover_image, 828)}
                    unoptimized={isRemoteMedia(post.cover_image)}
                    alt={post.title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="font-heading text-[36px] text-muted">NB</span>
                  </div>
                )}
              </div>
              <div className="flex flex-col flex-1 p-5">
                <div className="flex items-center gap-2 text-[12px] font-body text-muted uppercase tracking-[0.06em]">
                  <time dateTime={yaziTarihi(post)?.gun}>{yaziTarihi(post)?.metin}</time>
                  <span className="text-line">·</span>
                  <span>{okumaSuresi(post.content)} dk okuma</span>
                </div>
                <h2 className="font-heading text-[19px] font-semibold text-ink leading-snug mt-2 group-hover:text-accent-deep transition-colors">
                  {post.title}
                </h2>
                {post.excerpt && (
                  <p className="text-[12px] font-body text-ink-soft mt-2 leading-relaxed line-clamp-3">
                    {post.excerpt}
                  </p>
                )}
                <span className="mt-4 pt-1 text-[12px] uppercase tracking-[0.1em] font-body font-semibold text-ink border-b border-accent-line pb-0.5 self-start">
                  Yazıyı okuyun
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
