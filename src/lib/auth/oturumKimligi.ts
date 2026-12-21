import { cookies } from 'next/headers'
import { createClient as createServerClient } from '@/lib/supabase/server'
import { OTURUM_CEREZI_ADI } from '@/lib/auth/oturumCerezi'

/**
 * İsteği yapan üyenin kimliği — yalnız oturum çerezinden (22 Ara 2026).
 *
 * Çerez yoksa Supabase'e hiç gidilmez: misafir isteğine ek sunucu süresi
 * binmez. Çerez varsa kimlik Supabase'de doğrulanır (çerezin içeriğine
 * güvenilmez). Doğrulama başarısızsa kişi misafir sayılır.
 */
export async function oturumKimligi(): Promise<{ userId: string | null; eposta: string | null }> {
  const oturumVar = (await cookies()).getAll().some((c) => OTURUM_CEREZI_ADI.test(c.name))
  if (!oturumVar) return { userId: null, eposta: null }
  try {
    const { data } = await (await createServerClient()).auth.getUser()
    return { userId: data?.user?.id ?? null, eposta: data?.user?.email ?? null }
  } catch {
    return { userId: null, eposta: null }
  }
}
