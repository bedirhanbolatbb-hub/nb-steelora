'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

/**
 * 404 sayfasından çıkış (22 Ara 2026). global-not-found kendi belgesini kurar:
 * istemci geçişi adresi ve sekme başlığını değiştirir ama ekran "Bu sayfayı
 * bulamadık"ta kalır; hiçbir bağlantı çalışmıyormuş gibi görünür. Adres
 * değişince sayfa sunucudan açılır.
 */
export default function TamSayfaGecisi() {
  const yol = usePathname()
  const ilk = useRef<string | null>(null)
  useEffect(() => {
    ilk.current ??= window.location.pathname
    if (window.location.pathname !== ilk.current) window.location.reload()
  }, [yol])
  return null
}
