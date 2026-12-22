import type { Metadata } from 'next'
import { createServiceClient } from '@/lib/supabase/service'
import { okunmusOlmali } from '@/lib/panel/veri'
import KoleksiyonlarClient, { type KoleksiyonVeri, type UyeVeri } from './KoleksiyonlarClient'

export const metadata: Metadata = { title: 'Koleksiyonlar' }
export const dynamic = 'force-dynamic'

export default async function PanelKoleksiyonlarPage() {
  const supabase = createServiceClient()

  // image_url seçilmediğinde kapak boş görünüyor, kaydedince de siliniyordu.
  const [koleksiyonSonuc, metinSonuc] = await Promise.all([
    supabase
      .from('collections')
      .select('id, name, slug, description, image_url, product_ids, is_active, sort_order')
      .order('sort_order', { ascending: true }),
    supabase.from('site_content').select('key, value').like('key', 'koleksiyon\\_%'),
  ])
  okunmusOlmali(koleksiyonSonuc, metinSonuc)
  const collections = koleksiyonSonuc.data
  const metin = Object.fromEntries((metinSonuc.data ?? []).map((m) => [m.key, m.value ?? '']))

  // Tüm üye ürünler tek sorguda çözülür (ad, görsel, aktiflik).
  const tumIdler = [...new Set((collections || []).flatMap((c: any) => c.product_ids || []))]
  let uyeler: Record<string, UyeVeri> = {}
  if (tumIdler.length > 0) {
    const { data: products } = await supabase
      .from('products')
      .select('id, slug, override_title, trendyol_title, trendyol_barcode, override_images, trendyol_images, trendyol_stock, is_active')
      .in('id', tumIdler)
    uyeler = Object.fromEntries(
      (products || []).map((p: any) => [
        p.id,
        {
          id: p.id,
          slug: p.slug,
          title: p.override_title || p.trendyol_title,
          barcode: p.trendyol_barcode,
          image:
            (p.override_images as string[] | null)?.[0] ??
            (p.trendyol_images as string[] | null)?.[0] ??
            null,
          stock: p.trendyol_stock ?? 0,
          active: Boolean(p.is_active),
        },
      ])
    )
  }

  const veri: KoleksiyonVeri[] = (collections || []).map((c: any) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description ?? '',
    imageUrl: c.image_url ?? null,
    productIds: (c.product_ids || []) as string[],
    sira: String(c.sort_order ?? 0),
    googleBaslik: metin[`koleksiyon_baslik_${c.slug}`] ?? '',
    googleAciklama: metin[`koleksiyon_aciklama_${c.slug}`] ?? '',
    sorular: metin[`koleksiyon_sss_${c.slug}`] ?? '',
  }))

  return <KoleksiyonlarClient koleksiyonlar={veri} uyeler={uyeler} />
}
