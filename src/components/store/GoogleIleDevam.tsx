'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createClient } from '@/lib/supabase/client'
import { GOOGLE_ISTEMCI_KIMLIGI, uygulamaIciTarayici } from '@/lib/auth/google'
import { oturumuSabitle } from '@/lib/auth/oturumSabitle'
import { izle } from '@/lib/analytics/izle'

export type GoogleSonucu = {
  /** Hesap bu girişte açıldıysa true (ilk kez gelen müşteri). */
  yeniUye: boolean
  /** Eski şifreli hesap Google'a bağlandı ve şifresi kapatıldı. */
  sifreKapatildi: boolean
}

type GsiYaniti = { credential?: string }
type GsiKimlik = {
  initialize: (secenek: Record<string, unknown>) => void
  renderButton: (kutu: HTMLElement, secenek: Record<string, unknown>) => void
}
type GsiPencere = Window & { google?: { accounts?: { id?: GsiKimlik } } }

let gsiSozu: Promise<GsiKimlik> | null = null

/**
 * Google'ın düğme betiğini bir kez yükler (sayfa içinden; nonce'lu güvenlik
 * politikası buna izin verir). Yüklenemezse 1,5 sn sonra bir kez daha denenir:
 * gizli pencerede ilk istek ağ ya da gizlilik katmanında düşebiliyor.
 */
function gsiYukle(deneme = 0): Promise<GsiKimlik> {
  const hazir = (window as GsiPencere).google?.accounts?.id
  if (hazir) return Promise.resolve(hazir)
  if (gsiSozu) return gsiSozu
  gsiSozu = new Promise<GsiKimlik>((tamam, hata) => {
    const betik = document.createElement('script')
    betik.src = 'https://accounts.google.com/gsi/client'
    betik.async = true
    betik.onload = () => {
      const id = (window as GsiPencere).google?.accounts?.id
      if (id) tamam(id)
      else hata(new Error('gsi'))
    }
    betik.onerror = () => {
      gsiSozu = null
      betik.remove()
      if (deneme >= 1) {
        console.warn('[nb-google] Google betiği yüklenemedi')
        hata(new Error('gsi'))
        return
      }
      setTimeout(() => gsiYukle(deneme + 1).then(tamam, hata), 1500)
    }
    document.head.appendChild(betik)
  })
  return gsiSozu
}

/** Supabase ham nonce bekler, Google ise SHA-256 özetini (onaltılık). */
async function nonceCifti(): Promise<[string, string]> {
  const ham = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
  const ozet = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ham))
  const hex = Array.from(new Uint8Array(ozet))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return [ham, hex]
}

const aboneYok = () => () => {}
const uygunMu = () => Boolean(GOOGLE_ISTEMCI_KIMLIGI) && !uygulamaIciTarayici(navigator.userAgent)

/**
 * "Google ile devam edin" düğmesi (19 Ara 2026) — kayıt ve giriş sayfalarında.
 * İstemci kimliği yoksa, uygulama içi tarayıcıdaysa ya da Google'ın betiği
 * yüklenemezse hiçbir şey basılmaz; e-posta formu her durumda yerinde kalır.
 */
export default function GoogleIleDevam({
  baglam,
  onBasari,
}: {
  baglam: 'kayit' | 'giris'
  onBasari: (sonuc: GoogleSonucu) => void
}) {
  const uygun = useSyncExternalStore(aboneYok, uygunMu, () => false)
  const kutu = useRef<HTMLDivElement>(null)
  const basari = useRef(onBasari)
  const [durum, setDurum] = useState<'yukleniyor' | 'hazir' | 'bozuk'>('yukleniyor')
  const [hata, setHata] = useState('')

  useEffect(() => {
    basari.current = onBasari
  })

  useEffect(() => {
    if (!uygun) return
    let iptal = false
    Promise.all([gsiYukle(), nonceCifti()])
      .then(([gsi, [ham, ozet]]) => {
        if (iptal || !kutu.current) return
        const supabase = createClient()
        // 19 Ara 2026: tarayıcının kendi giriş penceresi (FedCM düğme kipi)
        // kapatıldı. Chrome'un gizli penceresinde düğme hiç görünmüyordu,
        // uygulama içi (Electron) tarayıcıda da tıklama pencere açmıyordu.
        // Klasik açılır pencere (popup) Chrome, Safari ve Firefox'ta çalışır;
        // /giris ve /kayit'taki same-origin-allow-popups başlığı bunun için var.
        gsi.initialize({
          client_id: GOOGLE_ISTEMCI_KIMLIGI,
          nonce: ozet,
          context: baglam === 'kayit' ? 'signup' : 'signin',
          ux_mode: 'popup',
          callback: async (yanit: GsiYaniti) => {
            setHata('')
            if (!yanit.credential) return
            const { data, error } = await supabase.auth.signInWithIdToken({
              provider: 'google',
              token: yanit.credential,
              nonce: ham,
            })
            if (error || !data.user) {
              setHata('Google ile giriş yapılamadı. E-posta adresinizle devam edebilirsiniz.')
              return
            }
            const yeniUye = Date.now() - new Date(data.user.created_at).getTime() < 2 * 60 * 1000
            izle(yeniUye ? 'signup' : 'login')
            const [, koruma] = await Promise.all([
              oturumuSabitle(),
              fetch('/api/hesap/google-baglandi', { method: 'POST', credentials: 'same-origin' })
                .then((r) => (r.ok ? (r.json() as Promise<{ sifreKapatildi?: boolean }>) : null))
                .catch(() => null),
            ])
            basari.current({ yeniUye, sifreKapatildi: Boolean(koruma?.sifreKapatildi) })
          },
        })
        gsi.renderButton(kutu.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'center',
          locale: 'tr',
          width: Math.min(400, Math.max(240, kutu.current.clientWidth || 320)),
        })
        setDurum('hazir')
      })
      .catch((e) => {
        console.warn('[nb-google] düğme kurulamadı:', (e as Error)?.message)
        if (!iptal) setDurum('bozuk')
      })
    return () => {
      iptal = true
    }
  }, [uygun, baglam])

  if (!uygun || durum === 'bozuk') return null

  return (
    <div className="mb-6">
      <div ref={kutu} className="flex min-h-[44px] justify-center" />
      {hata && (
        <p role="alert" className="mt-2 text-center font-body text-[13px] text-red-700">
          {hata}
        </p>
      )}
      {durum === 'hazir' && (
        <div className="mt-6 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-line" />
          <span className="font-body text-[12px] uppercase tracking-[0.12em] text-muted">ya da e-posta ile</span>
          <span className="h-px flex-1 bg-line" />
        </div>
      )}
    </div>
  )
}
