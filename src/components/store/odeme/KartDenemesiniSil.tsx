'use client'

import { useEffect } from 'react'
import { kartDenemesiSil } from '@/lib/odeme/anahtarlar'

/** Sonucu bilinen (reddedilen) deneme: ödeme sayfası artık "sonucu henüz gelmedi" demez. */
export default function KartDenemesiniSil() {
  useEffect(kartDenemesiSil, [])
  return null
}
