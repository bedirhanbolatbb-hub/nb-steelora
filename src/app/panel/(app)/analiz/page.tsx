import type { Metadata } from 'next'
import { createServiceClient } from '@/lib/supabase/service'
import { donemCoz, raporUret } from '@/lib/analytics/report'
import { kampanyaRaporu } from '@/lib/analytics/kampanyaRaporu'
import { tarayiciRaporu } from '@/lib/izleme/tarayiciRaporu'
import AnalizClient from './AnalizClient'

export const metadata: Metadata = { title: 'Analiz' }
export const dynamic = 'force-dynamic'

export default async function PanelAnalizPage({
  searchParams,
}: {
  searchParams: Promise<{ donem?: string; bas?: string; bit?: string }>
}) {
  const sp = await searchParams
  const donem = donemCoz(sp.donem || 'son7', sp.bas, sp.bit)
  const rapor = await raporUret(donem)
  // Faz 11E: kampanya işe yaradı mı — siparişlerden sayılır, motor
  // sayaçlarından değil; iptal/iade edilenler dışarıda.
  const kampanyalar = await kampanyaRaporu(donem.baslangic, donem.bitis)
  // 24 Kas 2026: yapay zekâ ve arama tarayıcıları — ziyaretçi ölçümünden
  // ayrı tutulur (robotlar orada bilerek dışarıda).
  const tarayicilar = await tarayiciRaporu(donem.baslangic, donem.bitis)

  // Ölçüm geçmişi notu: veri taşındığı için eski dönemler boş görünüyor;
  // metin panelden değiştirilebilir, gerek kalmayınca boşaltılıp kaldırılır.
  const notSupabase = createServiceClient()
  const { data: notSatiri } = await notSupabase
    .from('site_content')
    .select('value')
    .eq('key', 'analiz_notu')
    .maybeSingle()
  const olcumNotu = (notSatiri?.value ?? '').trim()

  // Ürün kimliklerini okunur ada çevir (rapor katmanı yalnız kimlikle çalışır).
  const idler = [
    ...new Set([
      ...[...rapor.urunler, ...rapor.firsatlar, ...rapor.favoriler].map((u) => u.productId),
      ...rapor.kisiHunisi.yarimSepetler.flatMap((s) => s.urunler.map((u) => u.id)),
    ]),
  ]
  let adlar: Record<string, { ad: string; slug: string; gorsel: string | null }> = {}
  if (idler.length > 0) {
    const supabase = createServiceClient()
    const { data } = await supabase
      .from('products')
      .select('id, slug, override_title, trendyol_title, override_images, trendyol_images')
      .in('id', idler)
    // 19 Ara 2026: ad sitedeki ürün sayfasına bağlanır, yanında küçük fotoğraf.
    adlar = Object.fromEntries(
      (data || []).map((p: any) => [
        p.id,
        {
          ad: p.override_title || p.trendyol_title || p.slug,
          slug: p.slug,
          gorsel:
            (p.override_images as string[] | null)?.[0] ?? (p.trendyol_images as string[] | null)?.[0] ?? null,
        },
      ])
    )
  }

  return (
    <AnalizClient
      rapor={rapor}
      secili={sp.donem || 'son7'}
      adlar={adlar}
      olcumNotu={olcumNotu}
      kampanyalar={kampanyalar}
      tarayicilar={tarayicilar}
    />
  )
}
