'use client'

import Image from 'next/image'
import Link from 'next/link'
import { kampanyaEtiketi } from '@/lib/campaignLabel'
import { vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import { materialLabel } from '@/lib/catalog/material'
import { secenekMetni } from '@/lib/catalog/secenek'
import { odakStili } from '@/lib/gorsel/vitrinOdagi'
import { kucukResim } from '@/lib/images'
import { SHIPPING_LINE_LABEL, tahminiTeslimEtiketi } from '@/lib/shipping'
import { formatPrice } from '@/lib/utils'
import { useOdakBul } from '@/components/store/GorselContext'
import { useVitrinIndirimi } from '@/components/store/KampanyaContext'
import type { SepetOzeti } from '@/hooks/useOtomatikIndirim'
import type { Product } from '@/types'

/**
 * Sipariş özeti: ne alınıyor, ne zaman gelir, ne ödenir.
 *
 * Telefonda iki yerde aynı içerik basılır: formun üstündeki kapalı kutuda ve
 * onay düğmesinden hemen önce (Mesafeli Sözleşmeler Yönetmeliği m.6: ürün ve
 * toplam bedel, ödeme yükümlülüğünden hemen önce gösterilir). Masaüstünde sağ
 * sütunda bir kez. Yönetmelik bu bilgiler için en az 12 punto (16 px) ister:
 * ürün, nitelik ve tutar satırları bundan küçük yazılmaz (22 Ara 2026).
 */
export default function OdemeOzeti({
  items,
  araToplam,
  ozet,
  havale,
  indirimNotu,
  kargo,
  toplam,
  bekliyor,
}: {
  items: { product: Product; quantity: number }[]
  araToplam: number
  ozet: SepetOzeti
  /** Yalnız havale seçiliyken düşülen ek indirim. */
  havale: { oran: number; tutar: number } | null
  indirimNotu: string | null
  kargo: number
  toplam: number
  /** Yeni tutar yolda: eski tutar soluk durur. */
  bekliyor: boolean
}) {
  const odak = useOdakBul()
  const kampanyaIndirimi = useVitrinIndirimi()
  const satir = 'flex items-baseline justify-between gap-4 font-body text-[16px]'
  return (
    <>
      <ul className="space-y-3">
        {items.map(({ product, quantity }) => {
          const f = vitrinFiyati(product.display_price, kampanyaIndirimi)
          return (
            <li key={product.id} className="flex items-center gap-3 border-b border-line pb-3">
              <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-[2px] bg-surface-muted">
                {product.display_images?.[0] && (
                  <Image
                    {...kucukResim(product.display_images[0], 256)}
                    alt=""
                    fill
                    className="object-cover"
                    style={odakStili(odak(product.display_images[0]))}
                    sizes="56px"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1 font-body">
                <p className="text-[16px] leading-snug text-ink">{product.display_title}</p>
                <p className="mt-0.5 text-[16px] leading-snug text-ink-soft">
                  {[secenekMetni(product), materialLabel(product.material_type), `${quantity} adet`].filter(Boolean).join(' · ')}
                </p>
              </div>
              <p className="price shrink-0 self-start text-[16px] text-ink">{formatPrice(f.gosterilen * quantity)}</p>
            </li>
          )
        })}
      </ul>

      <dl className="mt-4 space-y-2">
        <div className={satir}>
          <dt className="text-ink-soft">Ara toplam</dt>
          <dd className="price text-ink">{formatPrice(araToplam)}</dd>
        </div>
        {ozet.uygulananlar.map((u) => (
          <div key={u.kampanyaId} className={`${satir} text-accent-deep`}>
            <dt className="min-w-0">{kampanyaEtiketi(u.ad)}</dt>
            <dd className="price shrink-0">−{formatPrice(u.tutar)}</dd>
          </div>
        ))}
        {havale && havale.tutar > 0 && (
          <div className={`${satir} text-accent-deep`}>
            <dt>Havale/EFT indirimi (%{havale.oran})</dt>
            <dd className="price shrink-0">−{formatPrice(havale.tutar)}</dd>
          </div>
        )}
        {indirimNotu && <p className="font-body text-[14px] text-ink-soft">{indirimNotu}</p>}
        {ozet.yaklasanlar.length > 0 && (
          <p className="font-body text-[14px] text-accent-deep">
            {formatPrice(ozet.yaklasanlar[0].kalanTutar)} daha ekleyin,{' '}
            {ozet.yaklasanlar[0].oran
              ? `%${Math.round(ozet.yaklasanlar[0].oran)} kazanın`
              : `${kampanyaEtiketi(ozet.yaklasanlar[0].ad)} kampanyasından yararlanın`}
          </p>
        )}
        <div className={satir}>
          <dt className="text-ink-soft">Kargo</dt>
          <dd className="text-ink">{kargo === 0 ? SHIPPING_LINE_LABEL : formatPrice(kargo)}</dd>
        </div>
        <div className={satir}>
          <dt className="text-ink-soft">Tahmini teslim</dt>
          <dd className="text-ink">{tahminiTeslimEtiketi()}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
          <dt className="font-body text-[16px] font-medium text-ink">Toplam (KDV dahil)</dt>
          <dd aria-busy={bekliyor} className={`price text-[20px] text-ink ${bekliyor ? 'opacity-50' : ''}`}>
            {formatPrice(toplam)}
          </dd>
        </div>
      </dl>
      <Link
        prefetch={false}
        href="/sepet"
        className="mt-1 inline-flex min-h-[44px] items-center font-body text-[13px] text-ink-soft underline underline-offset-4 transition-colors hover:text-ink"
      >
        Sepeti düzenleyin
      </Link>
    </>
  )
}
