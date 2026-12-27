/**
 * Sitenin GİB e-Arşiv Portal'a girme izni (27 Ara 2026).
 *
 * BB'nin kararı: "ben panelden ne zaman neye basarsam onu yapsın; sadece imza
 * bana kalsın; otomatik hiçbir şey yapmasın, zamanlı bir iş yapmasın." Girişin
 * iki şartı var ve ikisi de tek kapıda, gibGiris() içinde (gib.ts) aranır:
 *  1. Düğmeler açık: alert_state `gib_giris` = "dugme" (panel → Fatura). Satır
 *     yoksa, okunamazsa ya da başka bir değerse kapalıdır. Eski "acik" değeri
 *     (zamanlanmış işlere de izin veriyordu) artık hiçbir şey açmaz.
 *  2. İstek paneldeki bir düğmeden geldi: iş dugmeyle() içinde çalışıyor. Yalnız
 *     yönetici oturumu denetlenmiş POST uçları böyle çağırır. Zamanlanmış iş,
 *     sayfanın açılması ve GET istekleri bu işareti taşımaz; GİB'e hiç gidemez.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { createServiceClient } from '@/lib/supabase/service'

const ANAHTAR = 'gib_giris'
const basis = new AsyncLocalStorage<true>()

export const GIB_KAPALI = 'GİB düğmeleri kapalı; panel → Fatura sayfasından açılır'
export const GIB_DUGMESIZ = 'GİB’e yalnız paneldeki düğmeye basınca girilir'

/** Panel düğmesinin işi. Yönetici oturumu denetlenmiş POST dışında kullanılmaz. */
export const dugmeyle = <T>(is: () => Promise<T>): Promise<T> => basis.run(true, is)
export const dugmeMi = (): boolean => basis.getStore() === true

export async function dugmelerAcikMi(): Promise<boolean> {
  try {
    const { data, error } = await createServiceClient()
      .from('alert_state')
      .select('fingerprint')
      .eq('key', ANAHTAR)
      .maybeSingle()
    return !error && data?.fingerprint === 'dugme'
  } catch {
    return false
  }
}

export async function dugmeleriAyarla(acik: boolean): Promise<void> {
  const simdi = new Date().toISOString()
  const { error } = await createServiceClient()
    .from('alert_state')
    .upsert(
      { key: ANAHTAR, fingerprint: acik ? 'dugme' : 'kapali', last_sent_at: simdi, count: 0, first_seen_at: simdi, updated_at: simdi },
      { onConflict: 'key' }
    )
  if (error) throw new Error(`GİB anahtarı yazılamadı: ${error.message}`)
}
