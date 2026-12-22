import UrunlerGovdesi, { urunlerUstVerisi } from '@/components/store/UrunlerGovdesi'
import type { ListeSorgusu } from '@/lib/catalog/listing'

/**
 * Süzülmüş, sıralanmış ya da sayfalı ürün listesi; istek anında kurulur.
 * Süzgeçsiz adres önbellekten verilir (/onbellek/urunler; next.config.ts rewrites).
 */
type Ozellik = { searchParams: Promise<ListeSorgusu> }

export async function generateMetadata({ searchParams }: Ozellik) {
  return urunlerUstVerisi(await searchParams)
}

export default async function SuzulmusUrunler({ searchParams }: Ozellik) {
  return <UrunlerGovdesi sorgu={await searchParams} />
}
