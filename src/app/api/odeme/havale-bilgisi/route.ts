import { NextResponse } from 'next/server'
import { havaleAyariOku } from '@/lib/odeme/havaleAyari'
import { havaleHazirMi, havaleIndirimiAktifMi, ibanBicimle } from '@/lib/odeme/havale'
import { kartNotuOku } from '@/lib/odeme/kartNotu'

export const dynamic = 'force-dynamic'

/**
 * Ödeme ekranının havale bilgisi (7 Kas 2026). Herkese açık: IBAN zaten
 * ödeme yapacak kişiye gösterilmek için var. Hesap sahibi sitedeki satıcı
 * adıyla aynıdır — müşteri parayı kime gönderdiğini sipariş öncesi görür.
 *
 * `kartNotu` (1 Oca 2027): "Kartla öde" seçili iken görünen, panelden yazılan
 * kısa not. Ayrı istek açılmasın diye burada taşınır.
 */
export async function GET() {
  const [ayar, kartNotu] = await Promise.all([havaleAyariOku(), kartNotuOku()])
  if (!havaleHazirMi(ayar)) {
    return NextResponse.json({ hazir: false, kartNotu }, { headers: { 'Cache-Control': 'no-store' } })
  }
  const simdi = new Date()
  return NextResponse.json(
    {
      hazir: true,
      banka: ayar.banka,
      alici: ayar.alici,
      iban: ibanBicimle(ayar.iban),
      indirim: havaleIndirimiAktifMi(ayar, simdi)
        ? { oran: ayar.indirimOrani, bitis: ayar.indirimBitis }
        : null,
      kartNotu,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
