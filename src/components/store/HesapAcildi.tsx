'use client'

import { useEffect, useRef } from 'react'
import { useUyelikTesviki } from './UyelikTesvikContext'
import { uyelikTesvikCumlesi } from '@/lib/campaigns/uyelikTesviki'

/**
 * "Hesabınız açıldı" ekranı — kayıt formu ve Google dönüşü aynı ekranı gösterir
 * (iki ayrı kopyaydı, 22 Ara 2026). Dönüş adresiyle gelen yeni üye bunu görmez;
 * aynı bilgi döndüğü sayfada bir kez söylenir (HosGeldinKarti).
 */
export default function HesapAcildi() {
  const tesvik = useUyelikTesviki()
  // Form yerine geldiği için sayfa düğmenin olduğu yerde kalıyor, telefonda
  // başlık ekran dışında açılıyordu; ekran okuyucu da değişikliği duymuyordu.
  const baslik = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    baslik.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md text-center">
        <h1 ref={baslik} tabIndex={-1} className="mb-4 font-heading text-[30px] font-medium text-ink outline-none">
          Hesabınız açıldı
        </h1>
        <p className="mb-8 font-body text-[14px] leading-relaxed text-ink-soft">
          {tesvik ? uyelikTesvikCumlesi(tesvik, 'uye') : 'Siparişlerinizi hesabınızdan izleyebilirsiniz.'}
        </p>
        <a
          href="/urunler"
          className="basis inline-flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
        >
          Alışverişe başla
        </a>
        <p className="mt-6 font-body text-[13px]">
          <a href="/hesabim" className="text-accent-deep transition-colors hover:text-ink">
            Hesabıma git
          </a>
        </p>
      </div>
    </div>
  )
}
