import type { SupabaseClient } from '@supabase/supabase-js'
import { createServiceClient } from '@/lib/supabase/service'
import { renkGrubu, type RenkGrubu } from './renk'

/**
 * Renk kolonu var mı? (docs/renk/01-renk-alani.sql)
 *
 * Senkron bu kolonu DDL inmeden yazmaz: bilinmeyen bir kolon toplu yazmayı
 * düşürür ve sayfadaki ürünler koşu sonunda pasife çekilir (model koduyla aynı
 * koruma — lib/catalog/urunKodlari).
 */
export async function renkKolonuVar(supabase: SupabaseClient): Promise<boolean> {
  try {
    const { error } = await supabase.from('products').select('trendyol_color').limit(1)
    return !error
  } catch {
    return false
  }
}

/**
 * Ürün kimliği → renk grubu (yalnız satıştaki ürünler).
 *
 * Liste sayfaları ürünleri `products_display` görünümünden okur; görünümde
 * renk yok. Görünümü değiştirmek yerine küçük bir yan sorgu: iki kısa kolon,
 * birkaç yüz satır. Okunamazsa hata fırlatır (22 Ara 2026): liste sayfaları
 * önbellekten veriliyor, renk süzgeci olmayan bir kopya gün boyu kalırdı.
 */
export async function renkHaritasiGetir(): Promise<Map<string, RenkGrubu>> {
  const harita = new Map<string, RenkGrubu>()
  const { data, error } = await createServiceClient()
    .from('products')
    .select('id, trendyol_color, trendyol_title, override_title')
    .eq('is_active', true)
    .not('trendyol_color', 'is', null)
    .limit(1000)
  if (error) throw new Error(`Renkler okunamadı: ${error.message}`)
  type Satir = { id: string; trendyol_color: string | null; trendyol_title: string | null; override_title: string | null }
  for (const satir of (data ?? []) as Satir[]) {
    const grup = renkGrubu(satir.trendyol_color, satir.trendyol_title, satir.override_title)
    if (grup) harita.set(satir.id, grup)
  }
  return harita
}
