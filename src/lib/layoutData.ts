import { birDahaDene } from '@/lib/yenidenDene'
import { cache } from 'react'
import { createServiceClient } from '@/lib/supabase/service'
import type { CollectionCard } from '@/lib/collections'
import { ilkSiparisDuyurusu, type IlkSiparisDuyurusu } from '@/lib/campaigns/ilkSiparisKuponu'

/**
 * Vitrin layout'unun (navbar bandı + ilk sipariş duyurusu + footer) ortak verisi (Faz 9A).
 * Kişiye özel hiçbir şey içermez. Sayfalar önbellekten verildiği için burada
 * ayrıca bellek tutulmaz (22 Ara 2026): süreçteki 2 dakikalık eski kopya,
 * yeniden üretilen sayfaya yazılıp günlerce kalıyordu.
 */
export type LayoutData = {
  bannerText: string | null
  bannerColor: string | null
  /**
   * İlk sipariş kuponu duyurusu — otomatik kampanya varken null (Faz 19).
   * Sitede duyurulan TEK kod budur (site_content.ilk_siparis_kupon_kodu).
   * 22 Ara 2026'ya kadar panelde açılan son kod da sepette herkese yazılıyordu;
   * panel aynı koda "gizli" diyordu.
   */
  ilkSiparis: IlkSiparisDuyurusu | null
  collections: CollectionCard[]
  content: Record<string, string>
}

/** Footer künyesinde basılan alanlar (site_content'ten; boşlar basılmaz). */
export function kunyeSatirlari(content: Record<string, string>): string[] {
  return [
    content.veri_sorumlusu_unvan,
    content.veri_sorumlusu_adres,
    content.veri_sorumlusu_telefon,
    content.veri_sorumlusu_eposta,
    [content.veri_sorumlusu_vergi_dairesi, content.veri_sorumlusu_vergi].filter(Boolean).join(' — '),
    content.veri_sorumlusu_mersis ? `MERSİS: ${content.veri_sorumlusu_mersis}` : '',
  ]
    .map((s) => (s || '').trim())
    .filter(Boolean)
}

async function yukle(): Promise<LayoutData> {
  const supabase = createServiceClient()
  const now = new Date().toISOString()

  const oku = () => Promise.all([
    supabase
      .from('campaigns')
      .select('banner_text, banner_color')
      .eq('type', 'banner')
      .eq('is_active', true)
      .lte('starts_at', now)
      .or(`ends_at.is.null,ends_at.gte.${now}`)
      .limit(1)
      .maybeSingle(),
    supabase
      .from('collections')
      .select('slug, name, description, image_url, product_ids')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .throwOnError(),
    // Menü ve künye her sayfada: okuma düşerse sayfa eksik hâliyle önbelleğe
    // yazılmaz. Anlık kopmada bir kez daha denenir; yine düşerse hata yukarı
    // gider ve ziyaretçiye eldeki eski sayfa verilir.
    supabase.from('site_content').select('key, value').throwOnError(),
  ])
  const [bannerRes, collectionsRes, contentRes] = await birDahaDene(oku)

  const content: Record<string, string> = Object.fromEntries(
    (contentRes.data || []).map((r: any) => [r.key, r.value ?? ''])
  )

  // site_content zaten okundu, ikinci kez sorgulanmasın diye geçiliyor.
  const ilkSiparis = await ilkSiparisDuyurusu(undefined, content)

  const collections: CollectionCard[] = (collectionsRes.data || []).map((c: any) => ({
    slug: c.slug,
    name: c.name,
    description: c.description,
    cover: c.image_url ?? null,
    productCount: (c.product_ids || []).length,
  }))

  return {
    bannerText: bannerRes.data?.banner_text ?? null,
    bannerColor: bannerRes.data?.banner_color ?? null,
    ilkSiparis,
    collections,
    content,
  }
}

/** Aynı çizim içinde tek okuma. */
export const getLayoutData = cache(yukle)
