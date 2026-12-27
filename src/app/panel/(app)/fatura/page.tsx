import type { Metadata } from 'next'
import FaturaClient from './FaturaClient'

export const metadata: Metadata = { title: 'Fatura' }
export const dynamic = 'force-dynamic'

/**
 * Fatura düğmeleri (30 Kas 2026, BB: "fatura kesme / Trendyol'a yükleme
 * butonları istiyorum"). 27 Ara 2026: GİB işi yalnız bu düğmelerle yapılır,
 * zamanlanmış tur yok (lib/fatura/gibAnahtari.ts, docs/fatura-otomatik.md).
 */
export default function PanelFaturaPage() {
  return <FaturaClient />
}
