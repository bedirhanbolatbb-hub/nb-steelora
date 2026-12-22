'use client'

import { useEffect, useState } from 'react'

/**
 * Ekran klavyesi açık mı (ya da odak bir form alanında mı) — telefonda ekranın
 * altına yapışan çubuklar yazarken çekilsin diye. StickyBuyBar'dan ayrıldı
 * (22 Ara 2026): sepet çubuğu da aynı kuralı kullanır.
 */
export function useKlavyeAcik(): boolean {
  const [alanda, setAlanda] = useState(false)
  const [kapali, setKapali] = useState(false)

  useEffect(() => {
    const odak = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null
      setAlanda(Boolean(el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)))
    }
    const birak = () => setAlanda(false)
    // Klavye ekranın altından belirgin bir pay kapatır; küçük tarayıcı
    // çubukları (60–80 px) çubuğu gizlemeye yetmemeli.
    const olc = () => {
      const vv = window.visualViewport
      setKapali(Boolean(vv) && vv!.height < window.innerHeight - 150)
    }
    olc()
    document.addEventListener('focusin', odak)
    document.addEventListener('focusout', birak)
    window.addEventListener('resize', olc)
    window.visualViewport?.addEventListener('resize', olc)
    return () => {
      document.removeEventListener('focusin', odak)
      document.removeEventListener('focusout', birak)
      window.removeEventListener('resize', olc)
      window.visualViewport?.removeEventListener('resize', olc)
    }
  }, [])

  return alanda || kapali
}
