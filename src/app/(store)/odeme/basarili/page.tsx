import { redirect } from 'next/navigation'

/**
 * Eski teşekkür adresi (iyzico dönemi). 22 Ara 2026: sayfa, adres çubuğundaki
 * her metni "Sipariş numarası" diye basıp "Siparişiniz alındı" diyordu; artık
 * siparişi veritabanından okuyan tek sayfaya gider.
 */
export default async function BasariliPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams
  redirect(`/siparis-tamamlandi${typeof order === 'string' ? `?siparis=${encodeURIComponent(order)}` : ''}`)
}
