import UrunlerGovdesi, { urunlerUstVerisi } from '@/components/store/UrunlerGovdesi'

/** Süzgeçsiz /urunler — önbellekten (next.config.ts rewrites); süzgeçli adres istek anında kurulur. */
export const revalidate = 86400

export const metadata = urunlerUstVerisi({})

export default function UrunlerPage() {
  return <UrunlerGovdesi sorgu={{}} />
}
