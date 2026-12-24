import { createPublicClient } from '@/lib/supabase/public'
import { kategoriMetaAciklamasi, kategoriSeoBasligi, kategoriTanitimi } from '@/lib/metin/kategoriMetni'
import { FREE_SHIPPING_LABEL } from '@/lib/shipping'
import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'
import type { Metadata } from 'next'
import ProductsClient from '@/components/store/ProductsClient'
import { notFound, redirect } from 'next/navigation'
import { buildCategoryFilter, getCategory, kategoriyeUyuyor } from '@/lib/catalog/categories'
import {
  LISTING_COLUMNS,
  listeKur,
  listeParametreleri,
  malzemeyeGoreSuz,
  sayfaNo,
  sonSayfaAdresi,
  type ListeSorgusu,
  type ListeUrunu,
} from '@/lib/catalog/listing'
import { renkHaritasiGetir } from '@/lib/catalog/renkVerisi'
import { gosterilenFiyat } from '@/lib/catalog/fiyatKovalari'
import { groupProducts, kartAdi } from '@/lib/catalog/variants'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import JsonLd from '@/components/seo/JsonLd'
import { getSiteContent } from '@/lib/supabase/content'
import { aramaAdresi } from '@/lib/gorsel/aramaAdresi'
import { breadcrumbJsonLd, faqJsonLd, itemListJsonLd, sayfaUstVerisi, webPageJsonLd } from '@/lib/seo'
import { kategoriRehberi, rehberDuzMetin } from '@/lib/metin/kategoriRehberi'
import KategoriRehberi from '@/components/store/KategoriRehberi'
import { listeOzeti } from '@/lib/metin/listeOzeti'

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
export async function kategoriUstVerisi(slug: string, sorgu: ListeSorgusu): Promise<Metadata> {
  const sayfa = sayfaNo(listeParametreleri(sorgu))
  const def = getCategory(slug)
  if (!def) return {}

  const icerik = await getSiteContent()
  const tanitim =
    (icerik[`kategori_tanitim_${slug}`] || '').trim() ||
    kategoriRehberi(slug)?.giris ||
    kategoriTanitimi(slug, def.title)[0] ||
    `${def.title} modelleri.`

  // Sayfa 2+ KENDİNE canonical: içerikleri farklı, birbirinin kopyası değil.
  const yol = sayfa > 1 ? `/kategori/${slug}?sayfa=${sayfa}` : `/kategori/${slug}`

  // Kök layout başlığa zaten "| NB Steelora" ekliyor (title.template); burada da
  // yazınca iki kez basılıyordu. `tamBaslik` şablonu atlar, sonek bir kez gelir.
  // Paylaşım görseli de sayfaUstVerisi'nden gelir: Next, sayfa kendi openGraph
  // nesnesini tanımladığında dosya tabanlı opengraph-image'i o nesneye EKLEMİYOR.
  return sayfaUstVerisi({
    // Sayfa 2+ kendi canonical'ını taşıyor; arama sonucunda aynı başlıkla dizilmesin.
    tamBaslik: `${kategoriSeoBasligi(slug, def.title)}${sayfa > 1 ? `, Sayfa ${sayfa}` : ''} | NB Steelora`,
    aciklama: kategoriMetaAciklamasi(
      tanitim,
      `${FREE_SHIPPING_LABEL}, hediye kutusu ve ${CAYMA_SURESI_GUN} gün iade.`
    ),
    yol,
    // Panel: Site Metinleri → Paylaşım görseli. Boşsa marka kartı.
    gorsel: icerik[`kategori_gorsel_${slug}`],
  })
}

/**
 * Kategori sayfasının gövdesi. İki sayfa dosyası kullanır (22 Ara 2026):
 * süzgeçsiz adres önbellekten (onbellek/kategori/[slug]), süzgeçli adres istek
 * anında (kategori/[slug]); ayrımı next.config.ts yönlendirmesi yapar.
 */
export default async function KategoriGovdesi({ slug, sorgu }: { slug: string; sorgu: ListeSorgusu }) {
  const def = getCategory(slug)
  if (!def) notFound()

  const p = listeParametreleri(sorgu)
  // Malzeme sayfasında (ör. /kategori/celik-kolye) malzeme sabittir.
  if (def.malzeme) delete p.malzeme

  const kategori = def.title
  const supabase = createPublicClient()
  const filtre = buildCategoryFilter(def)
  const okuma = supabase.from('products_display').select(`${LISTING_COLUMNS}, is_featured, trendyol_title`)
  const [{ data, error }, renkHaritasi, icerik, vitrin] = await Promise.all([
    filtre.kind === 'eq' ? okuma.eq(filtre.column, filtre.value) : okuma.or(filtre.expression),
    renkHaritasiGetir(),
    getSiteContent(),
    // Faz 11A-FIX (F5): filtre müşterinin gördüğü fiyatla konuşur.
    vitrinIndirimiGetir(),
  ])
  // Okunamayan liste "eşleşen ürün yok" diye gösterilmez (22 Ara 2026).
  if (error) throw new Error(`Ürünler okunamadı (${slug}): ${error.message}`)

  // Göbek piercing gibi sayfalarda kuralın ikinci yarısı (ad) sorguda değil burada.
  const urunler = ((data ?? []) as unknown as ListeUrunu[]).filter((u) => kategoriyeUyuyor(def, u))
  const liste = listeKur(malzemeyeGoreSuz(urunler, def.malzeme), p, {
    renkler: renkHaritasi,
    kampanyaOrani: vitrin?.fiyatGoster ? vitrin.oran : null,
    cipler: def.chips ?? (def.malzeme && def.ust ? getCategory(def.ust)?.chips : undefined),
  })
  const sonSayfa = sonSayfaAdresi(`/kategori/${slug}`, p, liste.totalPages)
  if (sonSayfa) redirect(sonSayfa)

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
  const ilkSayfa = liste.sayfa === 1
  const ust = def.ust ? getCategory(def.ust) : undefined
  // Rehberin başındaki özet: süzgeçten bağımsız, listenin tamamı. Kapak stoktaki
  // üyedir (compareForCover); ürün başına değil kart başına sayılır.
  const oran = vitrin?.fiyatGoster ? vitrin.oran : null
  const ozet = listeOzeti(
    groupProducts(malzemeyeGoreSuz(urunler, def.malzeme)).map((g) => ({
      fiyat: gosterilenFiyat(Number(g.cover.display_price), oran),
      stokta: Number(g.cover.trendyol_stock) > 0,
    }))
  )

  return (
    <>
      <JsonLd
        data={{
          ...webPageJsonLd({
            tip: 'CollectionPage',
            ad: kategoriSeoBasligi(slug, kategori),
            aciklama: tanitimMetni,
            path: `/kategori/${slug}`,
            gorsel: aramaAdresi(icerik[`kategori_gorsel_${slug}`] ?? ''),
          }),
          // 21 Ara 2026: sayfada görünen kartlar (lib/seo itemListJsonLd).
          mainEntity: itemListJsonLd(
            liste.cards.map((c) => ({ slug: String(c.product.slug), ad: kartAdi(c.product.display_title, c.optionCount) }))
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
        yol={`/kategori/${slug}`}
        liste={liste}
        parametreler={p}
        title={rehber?.h1 ?? kategori}
        tanitim={icerik[`kategori_tanitim_${slug}`] || rehber?.giris || undefined}
        baglantilar={rehber?.baglantilar}
      />
      {ilkSayfa && rehber && <KategoriRehberi rehber={rehber} ozet={ozet} />}
    </>
  )
}
