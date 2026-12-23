import { cache } from 'react'
import Image from 'next/image'
import { gorselBoyutu, isRemoteMedia } from '@/lib/images'
import Link from 'next/link'
import { dugmeSinifi } from '@/components/ui/Button'
import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/service'
import type { Metadata } from 'next'
import BolumBasligi from '@/components/home/BolumBasligi'
import JsonLd from '@/components/seo/JsonLd'
import KirintiYolu from '@/components/seo/KirintiYolu'
import { yaziTarihi } from '@/lib/blog/tarih'
import { aramaAdresi } from '@/lib/gorsel/aramaAdresi'
import { articleJsonLd, faqJsonLd, sayfaUstVerisi, SITE_URL } from '@/lib/seo'
import ProductGrid from '@/components/store/ProductGrid'
import RehberPini from '@/components/store/RehberPini'
import RehberVideosu from '@/components/store/RehberVideosu'
import YaziAraci from '@/components/store/YaziAraci'
import YaziIcindekiler from '@/components/store/YaziIcindekiler'
import { basliklariAdresle, ilkParagrafiAyir, yaziSorulari } from '@/lib/blog/bolumler'
import { pinKaynagi } from '@/lib/blog/rss'
import { rehberVideosu } from '@/lib/blog/video'
import {
  aracaBol,
  digerYazilar,
  elleSecilenler,
  icerigiBol,
  konudakiYeri,
  konununUrunleri,
  okumaSuresi,
  rehberKatalogu,
  yaziKonusu,
} from '@/lib/blog/kategori'

// En fazla 24 saat; panelden blog kaydı önbelleği hemen tazeler (lib/cache/vitrin).
export const revalidate = 86400

/**
 * Yayındaki yazılar derlemede üretilir (22 Ara 2026): her yayından sonra ilk
 * okur sayfanın kurulmasını bekliyor, iş ücretsiz planın sunucu süresinden
 * düşüyordu. Yeni yazı ilk açılışta üretilir.
 */
export async function generateStaticParams() {
  const { data, error } = await createServiceClient().from('blog_posts').select('slug').eq('published', true)
  if (error) throw new Error(`Rehber listesi okunamadı: ${error.message}`)
  return data.map((y) => ({ slug: String(y.slug) }))
}

/**
 * Yayındaki yazı; yoksa null. Okuma hatası "yazı yok" sayılmaz (22 Ara 2026):
 * 404 olarak 24 saat önbellekte kalıyordu. Hata fırlatılınca Next son sağlam
 * sayfayı sunmayı sürdürür. `cache`: üst veri ile sayfa aynı sorguyu paylaşır.
 */
const yaziGetir = cache(async (slug: string) => {
  const { data, error } = await createServiceClient()
    .from('blog_posts')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle()
  if (error) throw new Error(`Rehber okunamadı (${slug}): ${error.message}`)
  return data
})

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const data = await yaziGetir(slug)
  if (!data) return {}
  // Yazının KENDİ kapağı paylaşım kartına girer; yoksa marka kartı basılır.
  // Önceden yazı sayfaları paylaşım bilgisi hiç tanımlamıyordu ve kökün ana
  // sayfa kartını devralıyordu — 26 yazının tamamı "NB Steelora | Fine
  // Jewellery" ve ana sayfa adresiyle paylaşılıyordu (11 Eyl ölçümü).
  return sayfaUstVerisi({
    tamBaslik: data.meta_title || `${data.title} | NB Steelora Blog`,
    aciklama: data.meta_description || data.excerpt || '',
    yol: `/blog/${slug}`,
    gorsel: data.cover_image,
    tur: 'article',
  })
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = await yaziGetir(slug)
  if (!post) notFound()

  // Arama trafiğini ürüne çeviren bağ: yazının konusuna uyan ürünler — ikisi
  // ilk bölümün sonunda, kalanı yazının altında (kurallar: lib/blog/kategori).
  const konu = yaziKonusu(post.title)
  const [{ data }, katalog] = await Promise.all([
    createServiceClient()
      .from('blog_posts')
      .select('id, title, slug, cover_image')
      .eq('published', true)
      .order('published_at', { ascending: false }),
    rehberKatalogu(),
  ])
  const yazilar = data ?? []
  const related = digerYazilar(yazilar, slug, 3)
  const { icerik: govde, kodlar } = elleSecilenler(post.content ?? '')
  const { icerik, basliklar } = basliklariAdresle(govde)
  const urunler = konununUrunleri(katalog, konu, 6, { sira: konudakiYeri(yazilar, slug), kodlar })
  const [ilkBolum, devami] = icerigiBol(icerik)
  const [kisaCevap, ilkBolumKalani] = ilkParagrafiAyir(ilkBolum)
  const yaziIcinde = devami ? urunler.slice(0, 2) : []
  const yaziAltinda = urunler.slice(yaziIcinde.length, yaziIcinde.length + 4)
  // Elle seçilen ürün kaplama pirinç olabilir (kaplama rehberleri): "316L çelik
  // takılar" başlığının altında dört pirinç ürün duruyordu (22 Ara 2026).
  const karisik =
    konu.celik && !konu.tur && [...yaziIcinde, ...yaziAltinda].some((u) => u.material_type !== 'stainless_steel')
  const kutuBasligi = karisik ? 'Bu yazıyla ilgili ürünler' : konu.baslik
  const pin = pinKaynagi({ slug, cover_image: post.cover_image, content: post.content })
  const video = rehberVideosu(slug)
  const sorular = yaziSorulari(icerik)
  // Depodaki kapak arama motoruna kendi adresimizden verilir (lib/gorsel/aramaAdresi).
  const gorseller = new Set([post.cover_image && aramaAdresi(post.cover_image), pin && SITE_URL + pin.gorsel])

  return (
    <>
      {/* Article + BreadcrumbList — boş alan basılmaz (bkz. lib/seo.ts) */}
      <JsonLd
        data={articleJsonLd({
          slug,
          title: post.title,
          description: post.excerpt || '',
          images: [...gorseller],
          publishedAt: post.published_at || null,
          updatedAt: post.updated_at || null,
          video,
        })}
      />
      {sorular.length > 0 && <JsonLd data={faqJsonLd({ path: `/blog/${slug}`, ad: post.title, sorular })} />}
      <div>
        {post.cover_image && (
          <div className="max-w-4xl mx-auto px-4 lg:px-8 pt-8">
            <div className="relative aspect-[16/9] sm:aspect-[2/1] w-full overflow-hidden rounded-[4px] bg-surface-muted">
              <Image
                // Özgün dosya 1200×1800 (180 KB); telefonda bu boy yeter.
                src={gorselBoyutu(post.cover_image, 828)}
                unoptimized={isRemoteMedia(post.cover_image)}
                alt={post.title}
                fill
                sizes="(max-width: 1024px) 100vw, 900px"
                className="object-cover"
                priority
                fetchPriority="high"
              />
            </div>
          </div>
        )}

        <div className="max-w-[68ch] mx-auto px-4 py-12">
          <KirintiYolu
            className="mb-8"
            adimlar={[
              { ad: 'Ana Sayfa', path: '/' },
              { ad: 'Takı Rehberi', path: '/blog' },
              { ad: post.title, path: `/blog/${slug}` },
            ]}
          />

          {/* Header */}
          <div className="mb-10">
            <div className="flex items-center gap-2 mb-4 flex-wrap text-[12px] font-body text-muted uppercase tracking-[0.06em]">
              <time dateTime={yaziTarihi(post)?.gun}>{yaziTarihi(post)?.metin}</time>
              <span className="text-line">·</span>
              <span>{okumaSuresi(post.content)} dk okuma</span>
            </div>
            <h1 className="font-heading text-[36px] sm:text-[46px] font-medium text-ink leading-[1.1]">
              {post.title}
            </h1>
            {post.excerpt && (
              <p className="text-[14px] font-body text-ink-soft mt-4 leading-relaxed border-l-2 border-accent-line pl-4">
                {post.excerpt}
              </p>
            )}
          </div>

          {video && (
            <RehberVideosu
              baslik={video.baslik}
              saniye={video.saniye}
              dosya={video.dosya}
              kapak={video.kapak}
              youtubeAdresi={video.youtubeAdresi}
            />
          )}

          {/* Content */}
          {kisaCevap && <YaziMetni html={kisaCevap} />}
          <YaziIcindekiler basliklar={basliklar} />
          <YaziMetni html={ilkBolumKalani} />

          {yaziIcinde.length > 0 && (
            <aside aria-label={kutuBasligi} className="my-8 border-y border-line py-6">
              <div className="mb-3 flex items-center justify-between gap-4">
                <p className="font-heading text-[18px] font-medium text-ink">{kutuBasligi}</p>
                <Link
                  prefetch={false}
                  href={konu.adres}
                  className="-my-2.5 flex min-h-[44px] shrink-0 items-center whitespace-nowrap font-body text-[14px] text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
                >
                  {karisik ? konu.dugme : 'Tümünü görün'}
                </Link>
              </div>
              <div className="sm:max-w-md">
                <ProductGrid products={yaziIcinde} columns={2} priority={false} />
              </div>
            </aside>
          )}

          {devami && <YaziMetni html={devami} />}

          <RehberPini slug={slug} baslik={post.title} pin={pin} />
        </div>

        {/* Yazı sonu — konusuna uyan ürünler ve tam listesi */}
        <section className="border-t border-line py-12 lg:py-14">
          <div className="mx-auto max-w-[1400px] px-4 lg:px-8">
            {yaziAltinda.length > 0 && (
              <>
                <BolumBasligi baslik={kutuBasligi} />
                <ProductGrid products={yaziAltinda} priority={false} />
              </>
            )}
            <div className="mt-8 text-center">
              <Link prefetch={false} href={konu.adres} className={dugmeSinifi('primary', 'md')}>
                {konu.dugme}
              </Link>
            </div>
          </div>
        </section>

        {/* Related posts */}
        {related.length > 0 && (
          <section className="bg-surface-muted border-t border-line py-14">
            <div className="max-w-7xl mx-auto px-4 lg:px-8">
              <div className="mb-8" data-reveal>
                <h2 className="font-heading text-[24px] font-medium text-ink lg:text-[32px]">Diğer yazılar</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 lg:gap-6">
                {related.map((p, i) => (
                  <Link
                    prefetch={false}
                    key={p.id}
                    href={`/blog/${p.slug}`}
                    className="group bg-surface border border-line rounded-[4px] overflow-hidden hover:border-accent-line/50 transition-colors"
                    data-reveal
                    style={{ '--reveal-delay': `${i * 50}ms` } as React.CSSProperties}
                  >
                    <div className="relative aspect-[3/2] bg-surface-muted overflow-hidden">
                      {p.cover_image ? (
                        <Image
                          src={gorselBoyutu(p.cover_image, 828)}
                          unoptimized={isRemoteMedia(p.cover_image)}
                          alt={p.title}
                          fill
                          sizes="(max-width: 640px) 100vw, 33vw"
                          className="object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="font-heading text-[30px] text-muted">NB</span>
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="font-heading text-[17px] font-semibold text-ink group-hover:text-accent-deep transition-colors leading-snug">
                        {p.title}
                      </h3>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  )
}

/** Yazının bir bölümü; içinde "[arac: …]" işareti varsa araç o yerde basılır. */
function YaziMetni({ html }: { html: string }) {
  const { once, arac, sonra } = aracaBol(html)
  return (
    <>
      <div className="prose-blog" dangerouslySetInnerHTML={{ __html: once }} />
      {arac && <YaziAraci ad={arac} />}
      {sonra && <div className="prose-blog" dangerouslySetInnerHTML={{ __html: sonra }} />}
    </>
  )
}
