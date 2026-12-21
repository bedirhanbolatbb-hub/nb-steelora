import { createClient } from '@/lib/supabase/server'
import { kategoriMetaAciklamasi, kategoriSeoBasligi, kategoriTanitimi } from '@/lib/metin/kategoriMetni'
import { FREE_SHIPPING_LABEL } from '@/lib/shipping'
import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'
import type { Metadata } from 'next'
import ProductsClient from '@/components/store/ProductsClient'
import { notFound } from 'next/navigation'
import { buildCategoryFilter, getCategory } from '@/lib/catalog/categories'
import {
  LISTING_COLUMNS,
  PER_PAGE,
  malzemeSecenekleri,
  malzemeyeGoreSuz,
  paginateGroupedProducts,
} from '@/lib/catalog/listing'
import { renkSecenekleri, renkeGoreSuz } from '@/lib/catalog/renk'
import { renkHaritasiGetir } from '@/lib/catalog/renkVerisi'
import { fiyatKovalari, gosterilenFiyat, listeFiyatina } from '@/lib/catalog/fiyatKovalari'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import JsonLd from '@/components/seo/JsonLd'
import { getSiteContent } from '@/lib/supabase/content'
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, sayfaUstVerisi, webPageJsonLd } from '@/lib/seo'
import { kategoriRehberi, rehberDuzMetin } from '@/lib/metin/kategoriRehberi'
import KategoriRehberi from '@/components/store/KategoriRehberi'

/**
 * Kategori sayfası üst verisi (Faz 11A).
 *
 * KUSUR: kategori sayfalarının title ve description'ı ANASAYFAYLA AYNIYDI ve
 * canonical yoktu. Arama motoru sekiz kategori sayfasını da anasayfanın
 * kopyası sanıyordu; hiçbiri kendi başına sıralanamıyordu.
 *
 * Açıklama Faz 21 kategori tanıtım cümlesinden gelir (site_content:
 * kategori_tanitim_*) — yeni metin uydurulmaz. O da yoksa kütüphanenin
 * kendi cümlesi kullanılır.
 */
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | undefined>>
}): Promise<Metadata> {
  const { slug } = await params
  const sp = await searchParams
  const def = getCategory(slug)
  if (!def) return {}

  const icerik = await getSiteContent()
  const tanitim =
    (icerik[`kategori_tanitim_${slug}`] || '').trim() ||
    kategoriRehberi(slug)?.giris ||
    kategoriTanitimi(slug, def.title)[0] ||
    `${def.title} modelleri.`

  const sayfa = Math.max(1, parseInt(sp.sayfa || '1'))
  // Sayfa 2+ KENDİNE canonical: içerikleri farklı, birbirinin kopyası değil.
  const yol = sayfa > 1 ? `/kategori/${slug}?sayfa=${sayfa}` : `/kategori/${slug}`

  // Kök layout başlığa zaten "| NB Steelora" ekliyor (title.template); burada da
  // yazınca iki kez basılıyordu. `tamBaslik` şablonu atlar, sonek bir kez gelir.
  // Paylaşım görseli de sayfaUstVerisi'nden gelir: Next, sayfa kendi openGraph
  // nesnesini tanımladığında dosya tabanlı opengraph-image'i o nesneye EKLEMİYOR.
  return sayfaUstVerisi({
    tamBaslik: `${kategoriSeoBasligi(slug, def.title)} | NB Steelora`,
    aciklama: kategoriMetaAciklamasi(
      tanitim,
      `${FREE_SHIPPING_LABEL}, hediye kutusu ve ${CAYMA_SURESI_GUN} gün iade.`
    ),
    yol,
  })
}

export default async function KategoriPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { slug } = await params
  const sp = await searchParams

  const def = getCategory(slug)
  if (!def) notFound()

  const kategori = def.title
  const supabase = await createClient()
  const icerik = await getSiteContent()
  // Faz 11A-FIX (F5): filtre müşterinin gördüğü fiyatla konuşur.
  const vitrin = await vitrinIndirimiGetir()
  const kampanyaOrani = vitrin?.fiyatGoster ? vitrin.oran : null

  const filter = buildCategoryFilter(def, sp.tip)

  // Gruplama görüntüleme katmanında yapıldığı için sayfalama sunucuda değil,
  // gruplandıktan sonra uygulanır; eşleşen tüm satırlar hafif kolonlarla çekilir.
  let query = supabase.from('products_display').select(LISTING_COLUMNS)
  query =
    filter.kind === 'eq'
      ? query.eq(filter.column, filter.value)
      : query.or(filter.expression)

  // Fiyat aralığı — sınırlar gösterilen fiyattan liste fiyatına çevrilir.
  if (sp.min_fiyat) {
    query = query.gte('display_price', listeFiyatina(parseFloat(sp.min_fiyat), kampanyaOrani) - 0.01)
  }
  if (sp.max_fiyat) {
    query = query.lte('display_price', listeFiyatina(parseFloat(sp.max_fiyat), kampanyaOrani) + 0.01)
  }

  // Sıralama
  switch (sp.siralama) {
    case 'fiyat-artan':
      query = query.order('display_price', { ascending: true })
      break
    case 'fiyat-azalan':
      query = query.order('display_price', { ascending: false })
      break
    case 'yeni':
      query = query.order('created_at', { ascending: false })
      break
    default:
      query = query.order('created_at', { ascending: false })
  }

  const sayfa = parseInt(sp.sayfa || '1')
  // Renk haritası liste sorgusuyla birlikte istenir (lib/catalog/renkVerisi).
  const [{ data: hamUrunler }, renkHaritasi] = await Promise.all([query, renkHaritasiGetir()])
  // 21 Ara 2026: malzeme sayfası (ör. /kategori/celik-kolye) aynı kategori
  // sorgusunu kullanır, malzeme süzgecini SABİT uygular; malzeme seçeneği basılmaz.
  const tabanUrunler = def.malzeme
    ? malzemeyeGoreSuz((hamUrunler || []) as any[], def.malzeme)
    : ((hamUrunler || []) as any[])
  // 24 Kas 2026: malzeme süzgeci (lib/catalog/listing) — ek sorgu yok.
  const malzemeler = def.malzeme ? [] : malzemeSecenekleri(tabanUrunler)
  // Renk süzgeci aynı düzende (lib/catalog/renk).
  const renkler = renkSecenekleri(tabanUrunler, renkHaritasi)
  const products = renkeGoreSuz(
    def.malzeme ? tabanUrunler : malzemeyeGoreSuz(tabanUrunler, sp.malzeme),
    renkHaritasi,
    sp.renk
  )
  const { cards, total } = paginateGroupedProducts(products as any[], sayfa)

  // Faz 11A: fiyat kovaları bu kategorinin gerçek fiyatlarından türer.
  const fiyatAraliklari = fiyatKovalari(
    (products || []).map((p: any) => gosterilenFiyat(Number(p.display_price) || 0, kampanyaOrani))
  )

  // Kategori sayfası bir SEÇKİ sayfasıdır. /urunler bunu CollectionPage ile
  // bildiriyordu, kategoriler bildirmiyordu — arama motoru sekiz kategoriyi de
  // türü belirsiz bir sayfa sayıyordu. Ad ve açıklama sayfanın kendi
  // metninden gelir; yeni cümle uydurulmaz.
  const rehber = kategoriRehberi(slug)
  const tanitimMetni =
    (icerik[`kategori_tanitim_${slug}`] || '').trim() ||
    rehber?.giris ||
    kategoriTanitimi(slug, def.title)[0] ||
    `${def.title} modelleri.`

  // Rehber bölümü ve SSS şeması yalnız ilk sayfada: sayfalı listenin her
  // sayfasında aynı metni basmak kendi kendini kopyalamak olurdu.
  const ilkSayfa = !(sayfa > 1)
  const ust = def.ust ? getCategory(def.ust) : undefined

  return (
    <>
      <JsonLd
        data={{
          ...webPageJsonLd({
            tip: 'CollectionPage',
            ad: kategoriSeoBasligi(slug, kategori),
            aciklama: tanitimMetni,
            path: `/kategori/${slug}`,
          }),
          // 21 Ara 2026: sayfada görünen kartlar (lib/seo itemListJsonLd).
          mainEntity: itemListJsonLd(
            cards.map((c) => ({ slug: String(c.product.slug), ad: String(c.product.display_title) }))
          ),
        }}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Ana Sayfa', path: '/' },
          { name: 'Ürünler', path: '/urunler' },
          ...(ust ? [{ name: ust.title, path: `/kategori/${ust.slug}` }] : []),
          { name: kategori, path: `/kategori/${slug}` },
        ])}
      />
      {ilkSayfa && rehber && rehber.sss.length > 0 && (
        <JsonLd
          data={faqJsonLd({
            path: `/kategori/${slug}`,
            ad: rehber.h1,
            sorular: rehber.sss.map((q) => ({ soru: q.soru, cevap: rehberDuzMetin(q.cevap) })),
          })}
        />
      )}
      <ProductsClient
      cards={cards}
      total={total}
      categories={[kategori]}
      fiyatAraliklari={fiyatAraliklari}
      malzemeler={malzemeler}
      renkler={renkler}
      currentPage={sayfa}
      perPage={PER_PAGE}
      currentParams={{
        kategori,
        siralama: sp.siralama || '',
        min_fiyat: sp.min_fiyat || '',
        max_fiyat: sp.max_fiyat || '',
        tip: sp.tip || '',
        malzeme: sp.malzeme || '',
        renk: sp.renk || '',
      }}
      title={rehber?.h1 ?? kategori}
      tanitim={icerik[`kategori_tanitim_${slug}`] || rehber?.giris || undefined}
      baglantilar={rehber?.baglantilar}
      chips={def.chips?.map((c) => ({ value: c.value, label: c.label }))}
      />
      {ilkSayfa && rehber && <KategoriRehberi rehber={rehber} />}
    </>
  )
}
