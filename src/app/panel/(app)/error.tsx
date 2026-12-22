'use client'

import { PButton, PCard } from './_components/ui'

/** Panel ekranı çizilemediğinde (çoğunlukla veritabanı yanıt vermediğinde) gösterilir. */
export default function PanelHata() {
  return (
    <div className="mx-auto max-w-xl">
      <PCard title="Veriler şu an okunamadı">
        <p className="text-[13px] leading-relaxed text-[var(--p-ink-soft)]">
          Siparişleriniz ve ürünleriniz duruyor; veritabanı bu istekte yanıt vermedi. Birkaç dakika sonra yeniden
          deneyin. Sorun sürerse site de etkileniyor olabilir: ana sayfayı ve bir ürün sayfasını açıp bakın.
        </p>
        {/* reset() yalnız istemciyi yeniden çizer; veri sunucudan okunduğu için sayfa baştan yüklenir. */}
        <PButton className="mt-4" onClick={() => window.location.reload()}>Yeniden dene</PButton>
      </PCard>
    </div>
  )
}
