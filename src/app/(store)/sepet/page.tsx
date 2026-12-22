import type { Metadata } from 'next'
import CartPageClient from './CartPageClient'

/**
 * İşlevsel sayfa — arama sonucunda yeri yok (Faz 11F kapanış denetimi).
 *
 * Kendi başlığı/açıklaması olmadığı için ana sayfanın metnini birebir
 * tekrarlıyordu ve index,follow ile taranıyordu; Search Console bunu
 * "yinelenen içerik, kullanıcı tarafından kurallı etiket seçilmedi" diye
 * eliyor. follow açık kalır: içindeki bağlantılar izlenmeye devam eder.
 */
export const metadata: Metadata = {
  title: 'Sepet',
  robots: { index: false, follow: true },
}

/**
 * Sepetin içeriği tarayıcıda (localStorage) durur, sayfa bu yüzden önbellekten
 * verilir; paylaşılan sepet (?paylas=) da tarayıcıda okunur (22 Ara 2026).
 */
export const revalidate = 86400

export default function CartPage() {
  return <CartPageClient />
}
