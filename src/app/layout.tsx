import type { Metadata } from 'next'
import { Playfair_Display, Inter } from 'next/font/google'
import './globals.css'
// Yazı tiplerinden sonra gelmeli (dosyanın başındaki açıklama).
import '@/fonts/turkce-harfler.css'
import { ACILIS_BEKCISI } from '@/lib/izleme/acilisBekcisi'
import { ERKEN_DOKUNUS } from '@/lib/ui/erkenDokunus'
import { ANA_SAYFA_ACIKLAMASI, ANA_SAYFA_BASLIGI } from '@/lib/seo'

// latin-ext olmadan Türkçe dışı harfler (č, ő…) yedek yazı tipine düşer;
// ğ ş İ ₺ 22 Ara 2026'dan beri küçük Türkçe dosyadan gelir (src/fonts).
const display = Playfair_Display({
  subsets: ['latin', 'latin-ext'],
  weight: ['600', '700'],
  display: 'swap',
  variable: '--font-display',
  // Faz 36 (ikinci adım): Inter'in ön yüklemesi kapatılınca mobil LCP
  // 4,4 → 3,3 sn oldu; kalan iki Playfair dosyası da ana fotoğrafla aynı
  // anda yüksek öncelikle iniyordu. Başlıkların ölçü ayarlı yedek fontu var
  // (kayma 0); hero başlığı zaten giriş animasyonuyla göründüğü için font
  // değişimi çoğu bağlantıda fark edilmiyor.
  preload: false,
})

const sans = Inter({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  display: 'swap',
  variable: '--font-sans',
  // Faz 36: ön yükleme kapalı. Ölçüm (6 Kas, ana sayfa): Next ilk baytla
  // dört font dosyasını (2 yazı tipi × 2 alt küme) yüksek öncelikle ön
  // yüklüyordu; mobilde ana sayfa fotoğrafı bu dosyalarla bant genişliği
  // paylaşıyordu. Gövde yazısının ölçüsü ayarlı yedek fontu var (kayma
  // olmaz), Inter geldiğinde yerine geçer. Başlık fontu (Playfair) ön
  // yüklenmeye devam eder — marka görünümü ilk ekranda ondan gelir.
  preload: false,
})

export const metadata: Metadata = {
  title: {
    default: ANA_SAYFA_BASLIGI,
    template: '%s | NB Steelora',
  },
  description: ANA_SAYFA_ACIKLAMASI,
  authors: [{ name: 'NB Steelora' }],
  creator: 'NB Steelora',
  metadataBase: new URL('https://www.nbsteelora.com'),
  // apple-touch-icon sabit adreste durur: iOS ve bağlantı önizlemeleri onu
  // etikete bakmadan da ister. `icons` yazılınca Next icon.tsx'i kendisi
  // eklemez, bu yüzden o da burada; favicon.ico her durumda eklenir.
  icons: {
    icon: { url: '/icon', type: 'image/png', sizes: '96x96' },
    apple: '/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    url: 'https://www.nbsteelora.com',
    siteName: 'NB Steelora',
    title: ANA_SAYFA_BASLIGI,
    description: ANA_SAYFA_ACIKLAMASI,
  },
  twitter: {
    card: 'summary_large_image',
    title: ANA_SAYFA_BASLIGI,
    description: ANA_SAYFA_ACIKLAMASI,
  },
  robots: {
    index: true,
    follow: true,
    // Google Görseller ve Keşfet'te küçük kare yerine büyük fotoğraf (22 Ara 2026).
    'max-image-preview': 'large',
  },
  /**
   * iPhone metindeki telefon, tarih ve adresi kendiliğinden bağlantıya
   * çeviriyor; React sayfayı devralmadan önce olursa sunucudan gelen gövde
   * atılıp baştan kuruluyor (#418). `tel:` bağlantıları bundan etkilenmez
   * (22 Ara 2026).
   */
  formatDetection: { telephone: false, date: false, address: false, email: false },
  /**
   * Search Console doğrulaması (15 Eyl 2026).
   *
   * İlk anahtar hangi Google hesabıyla kurulduğu bilinmeyen eski kayıt; o
   * hesaba erişimimiz yok, ama kaldırılırsa oradaki doğrulama düşer — duruyor.
   * İkinci anahtar marka hesabının (nbsteelora@gmail.com) kaydı: arama
   * performansı artık görülebiliyor. Google birden çok anahtarı kabul eder.
   */
  verification: {
    google: [
      'KLeocfEgs-ztRnuoXebjx8HU8QvM5RF8HszV9tmjGdo',
      'lFWWUMH08iuZMLmWMJMJOiqnkV6NDGnJxaMQRXZhcgw',
    ],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="tr" className={`h-full antialiased ${display.variable} ${sans.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ACILIS_BEKCISI }} />
        <script dangerouslySetInnerHTML={{ __html: ERKEN_DOKUNUS }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  )
}
