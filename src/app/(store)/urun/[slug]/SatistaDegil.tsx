import Link from 'next/link'
import ProductImage from '@/components/store/ProductImage'
import ProductVariants from '@/components/store/ProductVariants'
import RelatedProducts from '@/components/store/RelatedProducts'
import ReviewList from '@/components/store/ReviewList'
import { dugmeSinifi } from '@/components/ui/Button'
import { markaKategoriYolu } from '@/lib/catalog/categories'
import { adHarfi } from '@/lib/catalog/variants'
import type { KartUrunu } from '@/lib/catalog/oneriVerisi'
import type { UrunYorumu } from '@/lib/yorum/yorumlar'
import UstSatir from './UstSatir'

/**
 * Satıştan kalkmış ürünün sayfası (22 Ara 2026).
 *
 * KUSUR: son adedi satılan ürünün adresi ertesi gün "Sayfa bulunamadı" oluyordu
 * (118 adresin 107'si); gönderide paylaşılmış ya da müşteriye yazılmış bağlantı
 * boşa düşüyor, yorum isteği e-postasındaki "#yorum" bağlantısı da çalışmıyordu.
 *
 * Fiyat ve sepete ekleme YOKTUR. Sayfa dizine girmez (page.tsx `robots`); ürün
 * yeniden satışa açılınca senkron bu adresi tazeler ve ürün sayfası geri gelir.
 */
export default function SatistaDegil({
  id,
  ad,
  gorsel,
  kategori,
  cinsiyet,
  olcu,
  ayniModel,
  benzerler,
  yorumlar,
}: {
  id: string
  ad: string
  gorsel: string | null
  kategori: string | null
  cinsiyet: string | null
  /** Yüzükte bu adresin numarası: "8 numara satışta değil" bilgisi kaybolmasın. */
  olcu: string | null
  ayniModel: KartUrunu[]
  benzerler: KartUrunu[]
  yorumlar: UrunYorumu[]
}) {
  const kategoriYolu = markaKategoriYolu(kategori)
  const yuzuk = kategoriYolu?.title === 'Yüzük'
  // Ölçü ya da harf biliniyorsa düğme basılır; fotoğraftan harf okunmuyor.
  const etiketli = ayniModel.map((u) => ({ ...u, variant_label: u.variant_label ?? adHarfi(u.display_title) }))
  const etiketler = etiketli.map((u) => u.variant_label)
  const dugmeli = etiketler.every(Boolean) && new Set(etiketler).size === etiketler.length
  const secenekler = dugmeli
    ? etiketli.sort((a, b) => a.variant_label!.localeCompare(b.variant_label!, 'tr', { numeric: true }))
    : ayniModel

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-8 pt-5 sm:pt-8 lg:px-8 lg:py-12">
      {/* Telefonda fotoğraf ile yazı yan yana, seçenekler altında tam genişlikte;
          geniş ekranda seçenekler de yazının altında. */}
      <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[15rem_minmax(0,1fr)] sm:grid-rows-[auto_1fr] sm:gap-x-8">
        <div className="relative aspect-[4/5] self-start overflow-hidden rounded-[4px] bg-surface-muted sm:row-span-2">
          <ProductImage
            src={gorsel}
            alt={ad}
            sizes="(min-width: 640px) 240px, 128px"
            enBoy={480}
            priority
            className="object-cover"
          />
        </div>
        <div>
          <UstSatir urun={{ trendyol_category: kategori, gender: cinsiyet }} malzeme={null} />
          <h1 className="mt-1.5 font-heading text-[20px] font-medium leading-[1.2] text-ink sm:text-[34px]">{ad}</h1>
          {olcu && <p className="mt-1 font-body text-[14px] text-ink-soft">Yüzük ölçüsü: {olcu}</p>}
          <p className="mt-2 font-body text-[14px] font-medium text-ink">Bu ürün şu an satışta değil.</p>
          {benzerler.length === 0 && kategoriYolu && (
            <Link prefetch={false} href={kategoriYolu.href} className={dugmeSinifi('outline', 'sm', 'mt-4')}>
              Satıştaki ürünler
            </Link>
          )}
        </div>
        <div className="col-span-2 sm:col-span-1 sm:col-start-2">
          <ProductVariants
            members={secenekler}
            currentId={id}
            variant={dugmeli ? 'chips' : 'thumbnails'}
            yuzuk={yuzuk}
            baslik={`Aynı modelin satıştaki ${!dugmeli ? 'seçenekleri' : yuzuk ? 'ölçüleri' : 'harfleri'}`}
          />
        </div>
      </div>

      <RelatedProducts baslik="Benzer ürünler" urunler={benzerler} kategori={kategori} cinsiyet={cinsiyet} />

      <ReviewList productId={id} yorumlar={yorumlar} />
    </div>
  )
}
