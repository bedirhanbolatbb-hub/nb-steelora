import type { Metadata } from 'next'
import { cache } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import ProductCardV2 from '@/components/store/ProductCardV2'
import { RehberMetni, RehberSorulari } from '@/components/store/KategoriRehberi'
import { aciklamaBol, aciklamaGirisi, getCollection, type SeckiKisayolu } from '@/lib/collections'
import { BLUR_PLACEHOLDER, IMAGE_QUALITY, gorselBoyutu, isRemoteMedia } from '@/lib/images'
import { formatPrice } from '@/lib/utils'
import { kartAdi } from '@/lib/catalog/variants'
import { getSiteContent } from '@/lib/supabase/content'
import { aramaAdresi } from '@/lib/gorsel/aramaAdresi'
import { createPublicClient } from '@/lib/supabase/public'
import { rehberDuzMetin } from '@/lib/metin/kategoriRehberi'
import { listeOzeti } from '@/lib/metin/listeOzeti'
import { sorulariOku } from '@/lib/metin/seckiSorulari'
import { vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import { vitrinIndirimiGetir, type VitrinIndirimi } from '@/lib/campaigns/vitrinIndirimi'
import JsonLd from '@/components/seo/JsonLd'
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, sayfaUstVerisi, webPageJsonLd } from '@/lib/seo'

/**
 * Önbellekten verilir (24 Kas 2026) — ürün sayfasıyla aynı düzen: ilk
 * ziyarette üretilir, en fazla 24 saat saklanır; panel kaydı, Trendyol
 * senkronu, stok değişimi ve gece yarısı tazelemesi önbelleği hemen yeniler
 * (lib/cache/vitrin). Önceden her istekte baştan çiziliyordu: 100 ürünlük
 * koleksiyonda sunucu yanıtı yarım saniyeyi buluyor, her tarayıcı ziyareti
 * ücretsiz plandaki sunucu süresinden yiyordu.
 */
export const revalidate = 86400

/** Satıştaki seçkiler derlemede üretilir (blog/[slug] ile aynı gerekçe). */
export async function generateStaticParams() {
  const { data, error } = await createPublicClient().from('collections').select('slug').eq('is_active', true)
  if (error) throw new Error(`Seçki listesi okunamadı: ${error.message}`)
  return data.map((k) => ({ slug: String(k.slug) }))
}

/** Üst veri ile sayfa aynı okumayı paylaşır. */
const seckiyiOku = cache(getCollection)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const [data, icerik] = await Promise.all([seckiyiOku(slug), getSiteContent()])
  if (!data) return {}

  const { collection } = data
  // Panel → Koleksiyonlar → Google başlığı ve açıklaması (22 Ara 2026). Ad
  // menüde kısa kalır, arama sonucunda aranan kelimeler yazar. Boşsa ad ve
  // açıklamanın giriş cümlesi (aciklamaBol).
  const googleBasligi = (icerik[`koleksiyon_baslik_${slug}`] ?? '').trim()
  const googleAciklamasi = fiyatiYaz(
    (icerik[`koleksiyon_aciklama_${slug}`] ?? '').trim(),
    data.products,
    await vitrinIndirimiGetir()
  )

  return sayfaUstVerisi({
    ...(googleBasligi ? { tamBaslik: googleBasligi } : { baslik: collection.name }),
    aciklama:
      googleAciklamasi ||
      aciklamaGirisi(collection.description) ||
      `${collection.name} koleksiyonu — NB Steelora küratörlü seçki.`,
    yol: `/koleksiyon/${slug}`,
    gorsel: data.cover,
  })
}

/** "{fiyat}" yerine listedeki en düşük ve en yüksek fiyat: "₺339,90–₺649,90". Ürün yoksa boş döner. */
function fiyatiYaz(
  metin: string,
  urunler: { override_price?: unknown; display_price?: unknown }[],
  indirim: VitrinIndirimi | null
): string {
  if (!metin.includes('{fiyat}')) return metin
  const fiyatlar = urunler
    .map((u) => vitrinFiyati(Number(u.override_price ?? u.display_price), indirim).gosterilen)
    .filter((f) => f > 0)
  if (fiyatlar.length === 0) return ''
  const [az, cok] = [Math.min(...fiyatlar), Math.max(...fiyatlar)].map(formatPrice)
  return metin.replaceAll('{fiyat}', az === cok ? az : `${az}–${cok}`)
}

/** Tür kısayolları: telefonda tek satır, yana kayar — ürünler aşağı itilmez. */
function TurKisayollari({
  kisayollar,
  className,
}: {
  kisayollar: (Omit<SeckiKisayolu, 'adet'> & { adet: number | null })[]
  className?: string
}) {
  return (
    <div
      className={`-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden ${className ?? ''}`}
      style={{ scrollbarWidth: 'none' }}
    >
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {kisayollar.map((k) => (
          <li key={k.href}>
            <Link
              prefetch={false}
              href={k.href}
              className="flex min-h-[44px] items-center whitespace-nowrap rounded-[4px] border border-line-strong bg-bg px-4 font-body text-[14px] text-ink transition-colors hover:border-ink"
            >
              {k.ad}
              {k.adet !== null && <span className="whitespace-pre text-[13px] text-muted"> {k.adet}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default async function KoleksiyonPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const [data, icerik, indirim] = await Promise.all([seckiyiOku(slug), getSiteContent(), vitrinIndirimiGetir()])
  if (!data) notFound()

  const { collection, products, cover, kisayollar } = data
  const aciklama = aciklamaBol(collection.description)
  const sorular = sorulariOku(icerik[`koleksiyon_sss_${slug}`])
  const ozet = listeOzeti(
    products.map((u) => ({
      fiyat: vitrinFiyati(Number(u.override_price ?? u.display_price), indirim).gosterilen,
      stokta: Number(u.trendyol_stock) > 0,
    }))
  )
  // 22 Ara 2026: koleksiyonun kendi görseli yoksa kapak ilk ürünün fotoğrafıdır.
  // Telefonda hemen altındaki kartın aynısıydı ve ilk fiyatı ikinci ekrana
  // itiyordu; orada basılmaz. Tembel yüklendiği için gizliyken inmez de.
  const kendiKapagi = Boolean(collection.image_url)

  return (
    <div>
      {/* 21 Ara 2026: seçki sayfası olduğunu ve içindeki ürünleri bildirir
          (önceden yalnız kırıntı yolu vardı). */}
      <JsonLd
        data={{
          ...webPageJsonLd({
            tip: 'CollectionPage',
            ad: collection.name,
            aciklama: aciklamaGirisi(collection.description),
            path: `/koleksiyon/${slug}`,
            gorsel: cover && aramaAdresi(cover),
          }),
          mainEntity: itemListJsonLd(
            products.map((p) => ({ slug: String(p.slug), ad: kartAdi(p.display_title, p.option_count) }))
          ),
        }}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Ana Sayfa', path: '/' },
          { name: collection.name, path: `/koleksiyon/${slug}` },
        ])}
      />

      {sorular.length > 0 && (
        <JsonLd
          data={faqJsonLd({
            path: `/koleksiyon/${slug}`,
            ad: collection.name,
            sorular: sorular.map((s) => ({ soru: s.soru, cevap: rehberDuzMetin(s.cevap) })),
          })}
        />
      )}

      {/* Hikâye bandı */}
      <section className="bg-surface-muted border-b border-line">
        <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-5 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-14 items-center">
            <div data-reveal>
              <p className="eyebrow">Koleksiyon · {products.length} ürün</p>
              <h1 className="font-heading text-[28px] lg:text-[48px] font-medium text-ink leading-[1.1] mt-1.5 lg:mt-2">
                {collection.name}
              </h1>
              {aciklama.giris && (
                <p className="text-[14px] lg:text-[16px] font-body text-ink-soft leading-relaxed mt-2 lg:mt-3 max-w-prose">
                  <RehberMetni metin={aciklama.giris} />
                </p>
              )}
            </div>

            {/* Kapak: koleksiyonun kendi görseli yoksa ilk aktif ürününki */}
            {cover && (
              <div
                className={`relative aspect-[4/3] lg:aspect-[3/2] overflow-hidden rounded-[4px] bg-surface order-first lg:order-last ${
                  kendiKapagi ? '' : 'hidden lg:block'
                }`}
                data-reveal
              >
                <Image
                  // Kutu en çok 560 px; özgün dosya 1200×1800 iniyordu.
                  src={gorselBoyutu(cover, 828)}
                  unoptimized={isRemoteMedia(cover)}
                  alt={collection.name}
                  fill
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 560px"
                  quality={IMAGE_QUALITY}
                  placeholder="blur"
                  blurDataURL={BLUR_PLACEHOLDER}
                  priority={kendiKapagi}
                  fetchPriority={kendiKapagi ? 'high' : undefined}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Ürünler */}
      <section className="max-w-[1400px] mx-auto px-4 lg:px-8 pb-10 pt-4 lg:py-16">
        {/* Kart adları H3: araya başlık girmezse H1'den H3'e atlanıyordu. */}
        <h2 className="sr-only">Ürünler</h2>
        {kisayollar.length > 1 && <TurKisayollari kisayollar={kisayollar} className="mb-4 lg:mb-8" />}
        {products.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-[15px] font-body text-ink-soft mb-4">
              Bu koleksiyondaki ürünler şu anda stokta değil.
            </p>
            <Link
              prefetch={false}
              href="/urunler"
              className="basis inline-flex min-h-[52px] items-center justify-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
            >
              Tüm ürünleri görün
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
            {products.map((product: any, i: number) => (
              <div
                key={product.id}
                data-reveal
                style={{ '--reveal-delay': `${(i % 4) * 40}ms` } as React.CSSProperties}
              >
                <ProductCardV2 product={product} priority={!kendiKapagi && i < 4} />
              </div>
            ))}
          </div>
        )}

        {/* Sona gelen müşteri için devam yolu: aynı türlerin tam listesi. */}
        {products.length > 0 && (
          <div className="mt-10 border-t border-line pt-8 lg:mt-14">
            <h2 className="font-heading text-[22px] font-medium text-ink lg:text-[28px]">Seçkiye devam edin</h2>
            <TurKisayollari
              className="mt-4"
              kisayollar={[...kisayollar, { href: '/urunler', ad: 'Tüm ürünler', adet: null }]}
            />
          </div>
        )}
      </section>

      {/* Uzun açıklamanın devamı ürünlerin altında: alışveriş eden önce
          ürünleri görür, bilgi arayan metnin tamamını burada bulur. */}
      {(aciklama.devam || sorular.length > 0 || ozet) && (
        <section className="border-t border-line bg-surface-muted">
          <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-10 lg:py-14 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
            {(aciklama.devam || ozet) && (
              <div className="min-w-0 max-w-prose">
                <h2 className="font-heading text-[22px] lg:text-[28px] font-medium text-ink">
                  Bu seçki hakkında
                </h2>
                {/* Canlı rakamlı özet: kaç ürün, hangi fiyat aralığı (lib/metin/listeOzeti). */}
                {ozet && <p className="text-[15px] lg:text-[16px] font-body text-ink leading-relaxed mt-3">{ozet}</p>}
                {aciklama.devam && (
                  <p className="text-[15px] lg:text-[16px] font-body text-ink-soft leading-relaxed mt-3">
                    <RehberMetni metin={aciklama.devam} />
                  </p>
                )}
              </div>
            )}
            <RehberSorulari sorular={sorular} />
          </div>
        </section>
      )}
    </div>
  )
}
