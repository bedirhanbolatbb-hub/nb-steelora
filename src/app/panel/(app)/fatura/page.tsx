import type { Metadata } from 'next'
import FaturaClient from './FaturaClient'

export const metadata: Metadata = { title: 'Fatura' }
export const dynamic = 'force-dynamic'

/**
 * Fatura düğmeleri (30 Kas 2026, BB: "fatura kesme / Trendyol'a yükleme
 * butonları istiyorum"). Sunucu tarafı zaten vardı (POST /api/fatura ve
 * ?yukle=evet, docs/fatura-otomatik.md); bu ekran yalnız onları tek
 * dokunuşla çağırır. Sabah ve akşam turları aynen sürer.
 */
export default function PanelFaturaPage() {
  return <FaturaClient />
}
