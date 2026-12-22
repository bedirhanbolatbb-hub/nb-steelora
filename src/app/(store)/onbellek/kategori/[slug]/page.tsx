import KategoriGovdesi, { kategoriUstVerisi } from '@/components/store/KategoriGovdesi'
import { LISTE_SAYFALARI } from '@/lib/catalog/categories'

/**
 * Süzgeçsiz /kategori/[slug] — ÖNBELLEKTEN verilir (22 Ara 2026): Google'dan ve
 * reklamdan gelen ziyaretçi soğuk işlevi (~0,8 sn) beklemez, ziyaret başına
 * sunucu süresi harcanmaz. Süzgeç, sıralama ya da sayfa taşımayan adres
 * next.config.ts'te buraya çevrilir; adres çubuğu değişmez.
 *
 * `dynamicParams = false` YAZILMAZ: önbellek tazelendiğinde (panel kaydı,
 * senkron) sayfa yeniden üretilmek yerine 404'e düşüyor. Bilinmeyen kategoriyi
 * gövdedeki notFound() karşılar.
 */
export const revalidate = 86400

export function generateStaticParams() {
  return LISTE_SAYFALARI.map((k) => ({ slug: k.slug }))
}

type Ozellik = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Ozellik) {
  return kategoriUstVerisi((await params).slug, {})
}

export default async function KategoriPage({ params }: Ozellik) {
  return <KategoriGovdesi slug={(await params).slug} sorgu={{}} />
}
