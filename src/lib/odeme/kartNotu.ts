import { createServiceClient } from '@/lib/supabase/service'

/**
 * Ödeme ekranında "Kartla öde" seçili iken görünen kısa not (1 Ocak 2027).
 *
 * NEDEN: bazı bankaların kartlarında ödeme tamamlanamıyordu ve müşteri bunu
 * ancak üç kez deneyip reddedilince öğreniyordu. Not panelden yazılır ve
 * boşaltılınca kaybolur; yayın gerekmez.
 *
 * Yeni tablo açılmadı: panelin genel ayar tablosu `homepage_settings`,
 * section='odeme_kart'. Panel karşılığı: Ayarlar → "Kartla ödeme notu".
 */
export const KART_NOTU_BOLUMU = 'odeme_kart'
export const KART_NOTU_SINIRI = 240

/** Tek satır düz metin: satır sonları boşluğa iner, sınırı aşan kısım kesilir. */
export function kartNotuTemizle(ham: unknown): string {
  return typeof ham === 'string' ? ham.replace(/\s+/g, ' ').trim().slice(0, KART_NOTU_SINIRI) : ''
}

export async function kartNotuOku(): Promise<string> {
  try {
    const { data } = await createServiceClient()
      .from('homepage_settings')
      .select('payload')
      .eq('section', KART_NOTU_BOLUMU)
      .maybeSingle()
    return kartNotuTemizle((data?.payload as { not?: unknown } | null)?.not)
  } catch {
    // Not okunamazsa ödeme ekranı notsuz açılır.
    return ''
  }
}

export async function kartNotuYaz(not: string): Promise<{ ok: true } | { hata: string }> {
  const supabase = createServiceClient()
  const { data: mevcut } = await supabase
    .from('homepage_settings')
    .select('id')
    .eq('section', KART_NOTU_BOLUMU)
    .maybeSingle()
  const kayit = { product_ids: [], payload: { not }, updated_at: new Date().toISOString() }
  const { error } = mevcut
    ? await supabase.from('homepage_settings').update(kayit).eq('section', KART_NOTU_BOLUMU)
    : await supabase.from('homepage_settings').insert({ section: KART_NOTU_BOLUMU, ...kayit })
  return error ? { hata: error.message } : { ok: true }
}
