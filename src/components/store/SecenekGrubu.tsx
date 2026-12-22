'use client'

import { useEffect, useRef } from 'react'

/**
 * Ürün seçenekleri kutusu (22 Ara 2026).
 *
 * Seçenek değişince (yüzük ölçüsü, renk) adres ve sayfa değişir; basılan bağlantı
 * DOM'dan kalkar ve klavye/ekran okuyucu odağı sayfanın başına düşerdi. Yeni sayfa
 * çizilince odak, seçili seçeneğe geri verilir.
 */
let odakBekliyor = false

export default function SecenekGrubu({
  seciliId,
  etiketId,
  className,
  children,
}: {
  seciliId: string
  /** Görünen etiketin id'si ("Yüzük ölçüsü: 8"). */
  etiketId: string
  className?: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!odakBekliyor) return
    odakBekliyor = false
    ref.current?.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true })
  }, [seciliId])

  return (
    <div
      ref={ref}
      role="group"
      aria-labelledby={etiketId}
      className={className}
      onClickCapture={(e) => {
        if (e.target instanceof Element && e.target.closest('a:not([aria-current])')) odakBekliyor = true
      }}
    >
      {children}
    </div>
  )
}
