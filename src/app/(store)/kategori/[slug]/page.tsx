import KategoriGovdesi, { kategoriUstVerisi } from '@/components/store/KategoriGovdesi'
import type { ListeSorgusu } from '@/lib/catalog/listing'

/**
 * Süzülmüş, sıralanmış ya da sayfalı kategori listesi; istek anında kurulur.
 * Süzgeçsiz adres next.config.ts'te /onbellek/kategori/[slug]'a çevrilir ve
 * önbellekten verilir.
 *
 * Ters kurulmaz (süzgeçli adresi iç sayfaya çevirmek): Next'in yönlendiricisi
 * süzgeçli adresin sayfasını süzgeçsizden tahmin ediyor, tahmin tutmayınca aynı
 * isteği ikinci kez gönderiyor, hızlı ikinci seçimde sayfayı baştan yüklüyordu.
 */
type Ozellik = { params: Promise<{ slug: string }>; searchParams: Promise<ListeSorgusu> }

export async function generateMetadata({ params, searchParams }: Ozellik) {
  return kategoriUstVerisi((await params).slug, await searchParams)
}

export default async function SuzulmusKategori({ params, searchParams }: Ozellik) {
  return <KategoriGovdesi slug={(await params).slug} sorgu={await searchParams} />
}
