'use client'

import { useEffect } from 'react'

const SORU = 'Kaydedilmemiş değişiklik var. Çıkarsanız silinir.'

/** Ekran içindeki "geri" düğmeleri için: sayfa değişmediğinden tarayıcı uyaramaz. */
export const birakilsinMi = () => window.confirm(SORU)

/**
 * Kaydedilmemiş değişiklik varken sekme kapanır, sayfa yenilenir ya da panelde
 * başka bir bağlantıya basılırsa sorar (22 Ara 2026). Blogda yazılan metin tek
 * tıkla, uyarısız siliniyordu.
 */
export function useKaydedilmemis(degisti: boolean) {
  useEffect(() => {
    if (!degisti) return
    const kapanirken = (e: BeforeUnloadEvent) => e.preventDefault()
    const tiklaninca = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null
      if (!a || a.getAttribute('target') === '_blank' || a.hasAttribute('download')) return
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.getAttribute('href')?.startsWith('#')) return
      if (birakilsinMi()) return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('beforeunload', kapanirken)
    // Yakalama evresi: Next bağlantısı kendi tıklamasını işlemeden önce.
    document.addEventListener('click', tiklaninca, true)
    return () => {
      window.removeEventListener('beforeunload', kapanirken)
      document.removeEventListener('click', tiklaninca, true)
    }
  }, [degisti])
}
