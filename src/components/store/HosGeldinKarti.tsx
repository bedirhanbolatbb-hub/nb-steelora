'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { useUyelikTesviki } from './UyelikTesvikContext'
import { useOturumVar } from '@/hooks/useOturumVar'
import { useCart } from '@/hooks/useCart'
import { uyelikTesvikCumlesi } from '@/lib/campaigns/uyelikTesviki'

const ANAHTAR = 'nb_hosgeldin_karti'
// Ödeme akışında ve hesap sayfalarında hiç görünmez.
const GIZLI_YOLLAR = /^\/(kayit|giris|odeme|sepet|hesabim|siparis|sifre|auth|panel)/

/**
 * Hoş geldiniz kartı (18 Ara 2026).
 *
 * Üyelere özel indirim varken ziyaretçinin bundan haberi olmuyordu: duyuru
 * yalnız ince şeritte ve ödeme sayfasında tek satırdı (30 günde 1 üyelik).
 * Bu kart misafire BİR KEZ, sayfada 10 saniye geçirdikten sonra, köşede
 * sessizce görünür; kapatılınca bir daha çıkmaz. Ekranı kaplamaz, sayfayı
 * kilitlemez, geri sayım ya da baskı dili yoktur (marka sesi).
 *
 * Çerez bandı açıkken gösterilmez (iki kart üst üste binmesin).
 */
export default function HosGeldinKarti() {
  const tesvik = useUyelikTesviki()
  const oturum = useOturumVar()
  // Sepeti dolu misafire teklif sepetin içinde söylenir; kart, açık sepetin
  // üstüne binip "Ödemeye geç" düğmesini örtüyordu (22 Ara 2026).
  const sepetDolu = useCart((s) => s.items.length > 0)
  const yol = usePathname() || '/'
  const [acik, setAcik] = useState(false)

  useEffect(() => {
    if (!tesvik || oturum || sepetDolu || GIZLI_YOLLAR.test(yol)) return
    try {
      if (window.localStorage.getItem(ANAHTAR)) return
    } catch {
      return
    }
    const t = window.setTimeout(() => {
      const rizaVar = /(?:^|;\s*)nb_consent=/.test(document.cookie)
      if (rizaVar) setAcik(true)
    }, 10000)
    return () => window.clearTimeout(t)
  }, [tesvik, oturum, sepetDolu, yol])

  if (!acik || !tesvik || oturum || sepetDolu || GIZLI_YOLLAR.test(yol)) return null

  const kapat = () => {
    try {
      window.localStorage.setItem(ANAHTAR, '1')
    } catch {}
    setAcik(false)
  }

  return (
    <aside
      aria-label="Hoş geldiniz kuponu"
      className="hosgeldin-karti fixed inset-x-3 bottom-3 z-[55] rounded-[6px] border border-line bg-bg p-4 pr-11 shadow-[0_12px_40px_rgba(0,0,0,0.14)] sm:inset-x-auto sm:left-5 sm:bottom-5 sm:w-[360px]"
    >
      <button
        type="button"
        onClick={kapat}
        aria-label="Kapat"
        className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center text-ink/50 transition-colors hover:text-ink"
      >
        <X size={16} strokeWidth={1.6} />
      </button>
      <p className="font-body text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-deep">
        Hoş geldiniz kuponu
      </p>
      <p className="mt-1.5 font-body text-[14px] leading-snug text-ink">{uyelikTesvikCumlesi(tesvik, 'kart')}</p>
      <a
        href={`/kayit?donus=${encodeURIComponent(yol)}`}
        onClick={kapat}
        className="basis mt-3 inline-flex min-h-[44px] items-center rounded-[4px] bg-ink px-6 font-body text-[12px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
      >
        Üye olun
      </a>
    </aside>
  )
}
