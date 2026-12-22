'use client'

import { useOturumVar } from '@/hooks/useOturumVar'
import { useUyelikTesviki } from '@/components/store/UyelikTesvikContext'
import { uyeIndirimiKosulu } from '@/lib/campaigns/uyeTeklifi'
import { formatPrice } from '@/lib/utils'

/**
 * Sepet çekmecesinde ve /sepet'te üyelik indiriminin tutarı (22 Ara 2026).
 *
 * Yalnız misafire ve yalnız gerçekten uygulanacaksa basılır. Tutar gelene kadar
 * aynı yükseklikte tutarsız cümle durur: satır sonradan belirip altındaki
 * düğmeyi parmağın altından kaydırmasın.
 */
export default function UyeTeklifiSatiri({
  teklif,
  yuklendi,
  className = '',
}: {
  teklif: { indirim: number; toplam: number } | null
  yuklendi: boolean
  className?: string
}) {
  const tesvik = useUyelikTesviki()
  const oturum = useOturumVar()
  if (!tesvik || oturum || (yuklendi && !teklif)) return null
  return (
    <p className={`rounded-[4px] bg-accent-soft px-3 py-2 font-body text-[13px] leading-snug text-ink ${className}`}>
      {teklif ? (
        <>
          Ödeme adımında üye olursanız <span className="font-semibold">{formatPrice(teklif.toplam)}</span> ödersiniz
        </>
      ) : (
        'Ödeme adımında üye olursanız indirim uygulanır'
      )}
      <span className="mt-0.5 block text-[12px] text-ink-soft">{uyeIndirimiKosulu(tesvik)}</span>
    </p>
  )
}
