import type { Metadata } from 'next'
import NotFoundContent from '@/components/store/NotFoundContent'
import TamSayfaGecisi from '@/components/store/TamSayfaGecisi'
import RootLayout, { metadata as kok } from './layout'
import StoreLayout from './(store)/layout'

/**
 * Hiçbir rotaya uymayan adreslerin 404 sayfası — mağaza kabuğuyla, derlemede
 * bir kez üretilir ve önbellekten verilir (22 Ara 2026).
 *
 * Eskiden app/not-found.tsx'teydi: Next o dosyayı HER sayfanın verisine ekler,
 * kabuk (menü + alt bilgi) bu yüzden her sayfada iki kez kuruluyor ve iki kez
 * gönderiliyordu. global-not-found yalnız eşleşmeyen adreste kullanılır.
 */
// Kök düzenin üstverisi bu sayfaya kendiliğinden geçmez.
export const metadata: Metadata = {
  metadataBase: kok.metadataBase,
  icons: kok.icons,
  formatDetection: kok.formatDetection,
  title: 'Sayfa bulunamadı | NB Steelora',
}

export default function GlobalNotFound() {
  return (
    <RootLayout>
      <StoreLayout>
        <TamSayfaGecisi />
        <NotFoundContent />
      </StoreLayout>
    </RootLayout>
  )
}
