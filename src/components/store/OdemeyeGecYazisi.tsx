'use client'

import { useLinkStatus } from 'next/link'

/**
 * Ödeme bağlantısının yazısı (22 Ara 2026). /odeme istek anında kurulur; yanıt
 * gelene kadar ekranda hiçbir şey değişmiyordu. Bağlantının İÇİNE konur.
 */
export default function OdemeyeGecYazisi({ kisa = false }: { kisa?: boolean }) {
  const { pending } = useLinkStatus()
  if (!pending) return 'Ödemeye geç'
  return kisa ? 'Açılıyor…' : 'Ödeme sayfası açılıyor…'
}
