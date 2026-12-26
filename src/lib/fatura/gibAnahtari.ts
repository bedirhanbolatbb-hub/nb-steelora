/**
 * Sitenin GİB e-Arşiv Portal'a kendiliğinden girme izni (27 Ara 2026).
 *
 * BB'nin kararı: portala girişi artık kendisi yapıyor; kendisi "aç" diyene
 * kadar site girmez. Denetim tek yerde, gibGiris() içinde (gib.ts): zamanlanmış
 * işler, panel önizlemesi ve elle tetiklenen işler aynı kapıdan geçer.
 *
 * Kapalı başarısızlık: satır yoksa, okunamazsa ya da "acik" değilse GİRİLMEZ.
 * Veritabanında durur (alert_state, key `gib_giris`); açmak yayın istemez:
 * panel → Fatura, ya da POST /api/fatura?gib=ac | kapat.
 */
import { createServiceClient } from '@/lib/supabase/service'

const ANAHTAR = 'gib_giris'

export const GIB_KAPALI = 'GİB girişi kapalı; portala siz giriyorsunuz (panel → Fatura)'

export async function gibAcikMi(): Promise<boolean> {
  try {
    const { data, error } = await createServiceClient()
      .from('alert_state')
      .select('fingerprint')
      .eq('key', ANAHTAR)
      .maybeSingle()
    return !error && data?.fingerprint === 'acik'
  } catch {
    return false
  }
}

export async function gibAyarla(acik: boolean): Promise<void> {
  const simdi = new Date().toISOString()
  const { error } = await createServiceClient()
    .from('alert_state')
    .upsert(
      { key: ANAHTAR, fingerprint: acik ? 'acik' : 'kapali', last_sent_at: simdi, count: 0, first_seen_at: simdi, updated_at: simdi },
      { onConflict: 'key' }
    )
  if (error) throw new Error(`GİB anahtarı yazılamadı: ${error.message}`)
}
