import { createServiceClient } from '@/lib/supabase/service'
import { birDahaDene } from '@/lib/yenidenDene'
import { tarihAraligi } from './kampanyaVitrini'
import type { UyelikTesviki } from './uyelikTesviki'

/** Yürürlükteki üyelik kampanyası — yalnız sunucuda (duyuru kuralları: ./uyelikTesviki). */
async function tesvikiOku(): Promise<UyelikTesviki | null> {
  const simdi = new Date().toISOString()
  const { data } = await createServiceClient()
    .from('campaigns')
    .select('name, discount_type, discount_value, starts_at, ends_at, requires_code, members_only, is_active, first_order_only, combinable')
    .eq('is_active', true)
    .eq('members_only', true)
    .eq('requires_code', false) // gizli kampanya duyurulmaz
    .or(`starts_at.is.null,starts_at.lte.${simdi}`)
    .or(`ends_at.is.null,ends_at.gte.${simdi}`)
    .order('discount_value', { ascending: false })
    .limit(1)
    .throwOnError()

  const k = data[0]
  if (!k || !k.discount_value) return null
  return {
    oran: Number(k.discount_value),
    tip: (k.discount_type ?? 'percent') === 'fixed' ? 'fixed' : 'percent',
    ad: String(k.name ?? ''),
    ilkSiparis: Boolean(k.first_order_only),
    tarih: tarihAraligi(k.starts_at, k.ends_at),
    birlesmez: !k.combinable,
  }
}

/** Anlık kopmada bir kez daha denenir; yine düşerse sayfa teşviksiz önbelleğe yazılmaz (bkz. vitrinIndirimi). */
export const uyelikTesvikiGetir = (): Promise<UyelikTesviki | null> => birDahaDene(tesvikiOku)
