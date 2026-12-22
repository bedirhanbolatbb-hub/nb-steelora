import type { Metadata } from 'next'
import { sayfaUstVerisi } from '@/lib/seo'
import KargoTakipClient from './KargoTakipClient'
import SiparisleriniBul from '@/components/store/SiparisleriniBul'

// Sorgu parametreleriyle (?no=…&kod=…) çağrılabiliyor; kanonik adres
// parametresiz sayfadır (Faz 11F kapanış denetimi). Parametreleri tarayıcı okur
// (KargoTakipClient), sayfanın kendisi önbellekten verilir (22 Ara 2026).
export const revalidate = 86400

export const metadata: Metadata = sayfaUstVerisi({
  baslik: 'Kargo Takip',
  aciklama: 'Sipariş numaranız ve e-postanızla ya da takip kodunuzla kargonuzun durumunu görün.',
  yol: '/kargo-takip',
})

export default function KargoTakipPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <header className="mx-auto max-w-[560px] text-center">
        <p className="eyebrow">Kargo Takip</p>
        <h1 className="mt-3 font-heading text-[34px] font-medium leading-[1.15] text-ink sm:text-[46px]">
          Kargonuz nerede?
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-soft">
          Sipariş numaranız ve sipariş sırasında kullandığınız e-posta ile sorgulayabilir ya da
          size ilettiğimiz takip kodunu girebilirsiniz.
        </p>
      </header>

      <KargoTakipClient />

      {/* Faz 11C: mail ulaşmayan müşteri sipariş numarasını da bilmiyor —
          kısır döngüyü yalnız e-postayla kıran yol. */}
      <div className="mx-auto max-w-[560px]">
        <SiparisleriniBul />
      </div>
    </div>
  )
}
