import type { Metadata } from 'next'
import { beyanEdilenMalzemeMi } from '@/lib/catalog/material'
import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/service'
import { modelKoduKolonuVar } from '@/lib/catalog/urunKodlari'
import UrunDetayClient from './UrunDetayClient'
import VitrinKadraji from './VitrinKadraji'
import { KADRAJ_ANAHTARI, ODAK_ANAHTARI, gorselKimligi, odakHaritasi } from '@/lib/gorsel/vitrinOdagi'

export const metadata: Metadata = { title: 'Ürün düzenle' }
export const dynamic = 'force-dynamic'

/** Bu sayfanın okuduğu ürün satırı (kolon listesi model koduna göre değişiyor). */
type UrunKaydi = {
  id: string
  slug: string
  trendyol_title: string
  trendyol_price: number | null
  trendyol_stock: number | null
  trendyol_category: string | null
  trendyol_barcode: string | null
  trendyol_images: string[] | null
  variant_label: string | null
  last_synced_at: string | null
  is_active: boolean | null
  override_title: string | null
  override_price: number | null
  override_description: string | null
  override_images: string[] | null
  badge: string | null
  is_featured: boolean | null
  material_type: string | null
  gender: string | null
  note: string | null
  trendyol_model_code?: string | null
}

export default async function PanelUrunDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = createServiceClient()
  const modelVar = await modelKoduKolonuVar(supabase)

  // Kolon listesi model kodu kolonuna göre değiştiği için sorgu metni sabit
  // değil; supabase-js tipi çıkaramaz, satır elle tiplenir.
  const { data: p } = (await supabase
    .from('products')
    .select(
      'id, slug, trendyol_title, trendyol_price, trendyol_stock, trendyol_category, trendyol_barcode, trendyol_images, variant_label, last_synced_at, is_active, override_title, override_price, override_description, override_images, badge, is_featured, material_type, gender, note' +
        (modelVar ? ', trendyol_model_code' : '')
    )
    .eq('id', id)
    .maybeSingle()) as { data: UrunKaydi | null }

  if (!p) notFound()

  // Vitrin kadrajı: genel anahtar + bu fotoğrafın değeri
  const { data: kadrajSatirlari } = await supabase
    .from('site_content')
    .select('key, value')
    .in('key', [KADRAJ_ANAHTARI, ODAK_ANAHTARI])
  const kadraj = Object.fromEntries((kadrajSatirlari ?? []).map((r) => [r.key, r.value ?? '']))
  const ilkGorsel =
    ((p.override_images as string[] | null) ?? [])[0] ?? ((p.trendyol_images as string[] | null) ?? [])[0] ?? null

  return (
    <UrunDetayClient
      kadrajKarti={
        <VitrinKadraji
          gorsel={ilkGorsel}
          genelAcik={kadraj[KADRAJ_ANAHTARI] !== 'kapali'}
          odak={odakHaritasi(kadraj[ODAK_ANAHTARI])[gorselKimligi(ilkGorsel) ?? '']}
        />
      }
      urun={{
        id: p.id,
        slug: p.slug,
        trendyolTitle: p.trendyol_title,
        trendyolPrice: Number(p.trendyol_price ?? 0),
        trendyolStock: p.trendyol_stock ?? 0,
        trendyolCategory: p.trendyol_category,
        trendyolBarcode: p.trendyol_barcode,
        trendyolModelCode: modelVar ? (p.trendyol_model_code ?? null) : null,
        trendyolImages: (p.trendyol_images as string[] | null) ?? [],
        variantLabel: p.variant_label,
        lastSyncedAt: p.last_synced_at,
        active: Boolean(p.is_active),
        overrideTitle: p.override_title ?? '',
        customPrice: p.override_price != null ? String(p.override_price) : '',
        overrideDescription: p.override_description ?? '',
        overrideImages: (p.override_images as string[] | null) ?? null,
        badge: p.badge ?? '',
        isFeatured: Boolean(p.is_featured),
        materialType: beyanEdilenMalzemeMi(p.material_type) ? p.material_type : '',
        gender: p.gender === 'women' || p.gender === 'men' ? p.gender : '',
        note: p.note ?? '',
      }}
    />
  )
}
