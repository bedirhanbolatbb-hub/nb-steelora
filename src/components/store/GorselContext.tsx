'use client'

import { createContext, useCallback, useContext, useMemo } from 'react'
import { gorselKimligi, odakAc, odakBul, type Odak } from '@/lib/gorsel/vitrinOdagi'

/**
 * Ürün fotoğraflarına dair vitrin bilgisi: kart kadrajı (lib/gorsel/vitrinOdagi)
 * ve yapay zekâ ile üretilmiş kareler. İkisi de vitrin kabuğunda bir kez okunur
 * (layout) ve fotoğrafın adresinden bulunur; böylece tarayıcıda yüklenen kartlar
 * (favoriler, son bakılanlar) da aynı görünür. Sağlayıcı yoksa (panel, önizleme)
 * fotoğraflar ortadan kırpılır ve not basılmaz.
 */
type Bilgi = { odaklar: ReadonlyMap<string, Odak>; yapayZeka: ReadonlySet<string> }
const Baglam = createContext<Bilgi>({ odaklar: new Map(), yapayZeka: new Set() })

export function GorselSaglayici({
  odaklar,
  yapayZeka,
  children,
}: {
  /** lib/gorsel/vitrinOdagi `odakPaketle` */
  odaklar: string
  /** Yapay zekâ karelerinin fotoğraf kimlikleri, virgülle. */
  yapayZeka: string
  children: React.ReactNode
}) {
  const bilgi = useMemo(
    () => ({ odaklar: odakAc(odaklar), yapayZeka: new Set(yapayZeka.split(',').filter(Boolean)) }),
    [odaklar, yapayZeka]
  )
  return <Baglam.Provider value={bilgi}>{children}</Baglam.Provider>
}

/** Fotoğrafın adresinden kart odağını bulan işlev. */
export function useOdakBul(): (url: string | null | undefined) => Odak | null {
  const { odaklar } = useContext(Baglam)
  return useCallback((url) => odakBul(odaklar, url), [odaklar])
}

/** Fotoğraf yapay zekâ ile mi üretildi? (panel: Site Metinleri → Görsel listeleri) */
export function useYapayZekaMi(): (url: string | null | undefined) => boolean {
  const { yapayZeka } = useContext(Baglam)
  return useCallback((url) => yapayZeka.has(gorselKimligi(url) ?? ''), [yapayZeka])
}
