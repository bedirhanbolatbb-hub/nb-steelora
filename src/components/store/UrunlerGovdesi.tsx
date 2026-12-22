import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createPublicClient } from '@/lib/supabase/public'
import { FILTRE_KATEGORILERI } from '@/lib/catalog/categories'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import ProductsClient from '@/components/store/ProductsClient'
import JsonLd from '@/components/seo/JsonLd'
import KirintiYolu from '@/components/seo/KirintiYolu'
import { webPageJsonLd, sayfaUstVerisi } from '@/lib/seo'
import {
  LISTING_COLUMNS,
  listeKur,
  listeParametreleri,
  sayfaNo,
  sonSayfaAdresi,
  type ListeSorgusu,
  type ListeUrunu,
} from '@/lib/catalog/listing'
import { renkHaritasiGetir } from '@/lib/catalog/renkVerisi'
import { getSiteContent } from '@/lib/supabase/content'

/**
 * Katalog sayfasının KENDİ metadata'sı yoktu: başlığı da açıklaması da kök
 * layout'tan geliyordu, yani arama sonucunda ana sayfayla birebir aynı metni
 * gösteriyordu (Faz 11F kapanış denetimi). Filtre parametreleri kanonik adresi
 * çoğaltmaz; ikinci ve sonraki sayfalar kategorilerdeki gibi kendini gösterir
 * (22 Ara 2026: içerikleri birbirinin kopyası değil).
 */
/** Meta açıklaması ile CollectionPage şeması aynı cümleyi taşır. */
const KATALOG_ACIKLAMA =
  'NB Steelora kataloğunun tamamı: 316L paslanmaz çelik ve kaplama pirinç kolye, küpe, bileklik, yüzük, piercing ve setler. Kategori, malzeme ve fiyata göre süzün.'

export function urunlerUstVerisi(sorgu: ListeSorgusu): Metadata {
  const sayfa = sayfaNo(listeParametreleri(sorgu))
  return sayfaUstVerisi({
    // H1 "Tüm Ürünler" kalır; arama sonucunda ne satıldığı yazar.
    baslik: `Takı Modelleri: Kolye, Küpe, Bileklik, Yüzük${sayfa > 1 ? `, Sayfa ${sayfa}` : ''}`,
    aciklama: KATALOG_ACIKLAMA,
    yol: sayfa > 1 ? `/urunler?sayfa=${sayfa}` : '/urunler',
  })
}

/** Tüm ürünler sayfasının gövdesi; iki sayfa dosyası kullanır (bkz. KategoriGovdesi). */
export default async function UrunlerGovdesi({ sorgu }: { sorgu: ListeSorgusu }) {
  const p = listeParametreleri(sorgu)
  const supabase = createPublicClient()
  const [{ data, error }, renkHaritasi, icerik, vitrin] = await Promise.all([
    supabase.from('products_display').select(`${LISTING_COLUMNS}, is_featured, trendyol_title`),
    renkHaritasiGetir(),
    getSiteContent(),
    // Faz 11A-FIX (F5): fiyat filtresi MÜŞTERİNİN GÖRDÜĞÜ fiyatla konuşur.
    vitrinIndirimiGetir(),
  ])
  // Okunamayan liste "eşleşen ürün yok" diye gösterilmez (22 Ara 2026).
  if (error) throw new Error(`Ürünler okunamadı: ${error.message}`)

  // Süzgeçteki kategoriler menüdeki marka taksonomisidir; tedarikçinin ham
  // kategori adları ("Bijuteri Küpe") hiç görünmez (Faz 11A).
  const liste = listeKur((data ?? []) as unknown as ListeUrunu[], p, {
    renkler: renkHaritasi,
    kampanyaOrani: vitrin?.fiyatGoster ? vitrin.oran : null,
    kategoriler: FILTRE_KATEGORILERI,
    setlerGeride: true,
  })
  const sonSayfa = sonSayfaAdresi('/urunler', p, liste.totalPages)
  if (sonSayfa) redirect(sonSayfa)

  return (
    <>
      <JsonLd
        data={webPageJsonLd({
          tip: 'CollectionPage',
          ad: 'Tüm Ürünler',
          aciklama: KATALOG_ACIKLAMA,
          path: '/urunler',
        })}
      />
      <ProductsClient
        yol="/urunler"
        ustSerit={
          <KirintiYolu
            adimlar={[
              { ad: 'Ana Sayfa', path: '/' },
              { ad: 'Tüm Ürünler', path: '/urunler' },
            ]}
          />
        }
        liste={liste}
        parametreler={{ ...p, kategori: liste.kategori }}
        tanitim={icerik['kategori_tanitim_tum-urunler'] || undefined}
      />
    </>
  )
}
