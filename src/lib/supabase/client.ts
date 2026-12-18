import { createBrowserClient } from '@supabase/ssr'
import { oturumuSabitle } from '@/lib/auth/oturumSabitle'

const SON_SABITLEME = 'nb_oturum_sabit'
const SABITLEME_ARALIGI_MS = 12 * 60 * 60 * 1000
let dinleyiciKuruldu = false

/**
 * Tarayıcı istemcisi. @supabase/ssr tarayıcıda zaten tek örnek döndürür;
 * oturum dinleyicisi de bir kez kurulur (19 Ara 2026, lib/auth/oturumSabitle):
 * jeton tazelenince çerez sunucuya yeniden yazdırılır, böylece iPhone'da
 * oturum 7 günde düşmez.
 */
export function createClient() {
  const istemci = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  if (typeof window !== 'undefined' && !dinleyiciKuruldu) {
    dinleyiciKuruldu = true
    istemci.auth.onAuthStateChange((olay) => {
      if (olay === 'TOKEN_REFRESHED') {
        void oturumuSabitle()
        return
      }
      if (olay !== 'SIGNED_IN') return
      // Sekmeye her dönüşte de SIGNED_IN gelir; günde iki kez yeter.
      let son = 0
      try {
        son = Number(window.localStorage.getItem(SON_SABITLEME) || 0)
      } catch {}
      if (Date.now() - son < SABITLEME_ARALIGI_MS) return
      try {
        window.localStorage.setItem(SON_SABITLEME, String(Date.now()))
      } catch {}
      void oturumuSabitle()
    })
  }
  return istemci
}
