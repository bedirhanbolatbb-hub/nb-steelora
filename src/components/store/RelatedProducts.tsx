import Link from 'next/link'
import { markaKategoriYolu } from '@/lib/catalog/categories'
import type { Product } from '@/types'
import ProductCardV2 from './ProductCardV2'

/**
 * Listenin tamamına giden bağlantı: sette "Tüm setler" ("Tüm setler modelleri"
 * yazıyordu), erkek ürününde erkek sayfası, ötekilerde "Tüm küpe modelleri".
 */
function tumuBaglantisi(kategori: string | null, cinsiyet: string | null): { href: string; ad: string } | null {
  const yol = markaKategoriYolu(kategori)
  if (!yol) return null
  if (yol.title === 'Setler') return { href: yol.href, ad: 'Tüm setler' }
  if (cinsiyet === 'men') return { href: '/kategori/erkek', ad: 'Tüm erkek takıları' }
  return { href: yol.href, ad: `Tüm ${yol.title.toLocaleLowerCase('tr-TR')} modelleri` }
}

/**
 * Ürün sayfasının öneri sırası (22 Ara 2026: sunucuda).
 *
 * Ürünler sayfa üretilirken seçilir (lib/catalog/oneri) ve HTML'e basılır;
 * eskiden tarayıcı her görüntülemede ayrıca istiyor, sayfa kaynağında başka
 * ürüne tek bağlantı durmuyordu.
 */
export default function RelatedProducts({
  baslik,
  urunler,
  kategori,
  cinsiyet,
}: {
  baslik: string
  urunler: Product[]
  /** Sayfadaki ürünün ham kategorisi ve cinsiyeti — bağlantı bunlardan kurulur. */
  kategori: string | null
  cinsiyet: string | null
}) {
  if (urunler.length === 0) return null
  const tumu = tumuBaglantisi(kategori, cinsiyet)

  return (
    <section className="mt-12 border-t border-line pt-10 lg:mt-16 lg:pt-14">
      {/* Satır dar ekranda ve büyük yazıda ALTA İNER (flex-wrap): bağlantı
          bölünmediği için belge 339–360 px'ten dar olamıyor, yapışkan "Sepete
          Ekle" çubuğu ekranın dışına taşıyordu. */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1 lg:mb-8">
        <h2 className="font-heading text-[24px] font-medium text-ink lg:text-[32px]">{baslik}</h2>
        {tumu && (
          <Link
            prefetch={false}
            href={tumu.href}
            className="-my-2.5 flex min-h-[44px] items-center font-body text-[14px] text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
          >
            {tumu.ad}
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-4 md:grid-cols-4 lg:gap-x-6">
        {urunler.map((urun) => (
          <ProductCardV2 key={urun.id} product={urun} />
        ))}
      </div>
    </section>
  )
}
