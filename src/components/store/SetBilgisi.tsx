'use client'

import Image from 'next/image'
import Link from 'next/link'
import { vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import type { SetUrunu } from '@/lib/catalog/oneriVerisi'
import { IMAGE_QUALITY, gorselBoyutu, isRemoteMedia } from '@/lib/images'
import { formatPrice } from '@/lib/utils'
import { useVitrinIndirimi } from './KampanyaContext'

/**
 * Hediye seti ile parçaları arasındaki bağ (22 Ara 2026; lib/catalog/setler).
 *
 * Fiyatlar tarayıcıda, sayfanın kalanıyla aynı kaynaktan yazılır (UrunFiyati):
 * herkese açık bir indirim varken parçanın kendi sayfasında yazan tutar burada
 * da yazar, toplam ona göre çıkar.
 */
const SAYI = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı']

function useSetFiyatlari(parcalar: SetUrunu[]) {
  const kampanya = useVitrinIndirimi()
  const fiyati = (listeFiyati: number) => vitrinFiyati(listeFiyati, kampanya).gosterilen
  const toplam = Math.round(parcalar.reduce((t, p) => t + fiyati(p.listeFiyati), 0) * 100) / 100
  return { fiyati, toplam }
}

function KucukFoto({ urun, genislik }: { urun: SetUrunu; genislik: string }) {
  return (
    <span className={`relative aspect-[4/5] shrink-0 overflow-hidden rounded-[3px] bg-surface-muted ${genislik}`}>
      {urun.gorsel && (
        <Image
          src={gorselBoyutu(urun.gorsel, 128)}
          unoptimized={isRemoteMedia(urun.gorsel)}
          alt=""
          fill
          className="object-cover"
          sizes="64px"
          quality={IMAGE_QUALITY}
        />
      )}
    </span>
  )
}

/** Set sayfası: fiyatın altındaki tek satır. */
export function ParcaToplami({ parcalar, setFiyati }: { parcalar: SetUrunu[]; setFiyati: number }) {
  const { fiyati, toplam } = useSetFiyatlari(parcalar)
  if (toplam <= fiyati(setFiyati)) return null
  return (
    <p className="mt-2 font-body text-[14px] text-ink-soft">
      Parçaları tek tek: <span className="tabular-nums text-ink">{formatPrice(toplam)}</span>
    </p>
  )
}

/** Set sayfası: içindeki parçalar, her biri kendi sayfasına bağlı. */
export function SetParcalari({ parcalar }: { parcalar: SetUrunu[] }) {
  const { fiyati } = useSetFiyatlari(parcalar)
  return (
    <section className="mt-6 border-t border-line pt-5">
      <h2 className="font-body text-[15px] font-semibold text-ink">Sette {SAYI[parcalar.length]} parça var</h2>
      <ul className="mt-3 space-y-2">
        {parcalar.map((p) => (
          <li key={p.slug}>
            <Link prefetch={false} href={`/urun/${p.slug}`} className="group flex min-h-[44px] items-center gap-3 font-body text-[14px]">
              <KucukFoto urun={p} genislik="w-12" />
              <span className="min-w-0 flex-1 text-ink transition-colors group-hover:text-accent-deep">{p.ad}</span>
              <span className="shrink-0 tabular-nums text-ink-soft">{formatPrice(fiyati(p.listeFiyati))}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Parça sayfası: aynı parçanın bulunduğu set. Yalnız set, parçaların toplamından ucuzsa. */
export function SetteVar({ set, parcalar }: { set: SetUrunu; parcalar: SetUrunu[] }) {
  const { fiyati, toplam } = useSetFiyatlari(parcalar)
  const setFiyati = fiyati(set.listeFiyati)
  if (toplam <= setFiyati) return null
  const sayi = SAYI[parcalar.length]
  return (
    <Link
      prefetch={false}
      href={`/urun/${set.slug}`}
      className="group mt-5 flex items-center gap-3 rounded-[4px] border border-line p-3 transition-colors hover:border-ink"
    >
      <KucukFoto urun={set} genislik="w-16" />
      <span className="min-w-0 font-body text-[13px] leading-[1.5] text-ink-soft">
        <span className="block text-[14px] font-medium text-ink">Bu parça bir hediye setinde de var</span>
        {sayi.charAt(0).toLocaleUpperCase('tr-TR') + sayi.slice(1)} parça birlikte{' '}
        <span className="font-medium text-ink">{formatPrice(setFiyati)}</span>, tek tek toplamı {formatPrice(toplam)}.{' '}
        <span className="text-accent-deep underline underline-offset-4 group-hover:text-ink">Seti görün</span>
      </span>
    </Link>
  )
}
