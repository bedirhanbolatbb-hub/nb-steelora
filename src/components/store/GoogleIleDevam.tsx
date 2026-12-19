'use client'

import { useState, useSyncExternalStore } from 'react'
import { uygulamaIciTarayici } from '@/lib/auth/google'
import { googleaYonlen, type GoogleBaglam } from '@/lib/auth/googleYonlendir'

const aboneYok = () => () => {}
const uygunMu = () => !uygulamaIciTarayici(navigator.userAgent)

/**
 * "Google ile devam edin" düğmesi — kayıt ve giriş sayfalarında (19 Ara 2026).
 *
 * Düğme sitenin kendi düğmesidir; Google'ın betiği ya da çerçevesi yüklenmez,
 * bu yüzden her tarayıcıda (Safari, gizli pencere, içerik engelleyicili
 * telefonlar) görünür. Tıklanınca müşteri Google'ın sayfasına gider ve
 * /giris/google'a döner (lib/auth/googleYonlendir). Uygulama içi tarayıcılarda
 * (Instagram, TikTok…) Google girişi engellediği için düğme basılmaz.
 *
 * Görünüm Google'ın marka kuralına göre: beyaz zemin, gri çerçeve, dört renkli
 * "G" ve "Google ile devam edin" yazısı.
 */
export default function GoogleIleDevam({ baglam, donus }: { baglam: GoogleBaglam; donus: string | null }) {
  // Sunucu çiziminde düğme basılır (sayfa kaymasın); yalnız uygulama içi
  // tarayıcıda istemcide kaldırılır.
  const uygun = useSyncExternalStore(aboneYok, uygunMu, () => true)
  const [gidiyor, setGidiyor] = useState(false)
  const [hata, setHata] = useState('')

  if (!uygun) return null

  const tikla = () => {
    setHata('')
    setGidiyor(true)
    googleaYonlen(baglam, donus).catch(() => {
      setGidiyor(false)
      setHata('Google sayfası açılamadı. E-posta adresinizle devam edebilirsiniz.')
    })
  }

  return (
    <div className="mb-6">
      <button
        type="button"
        onClick={tikla}
        disabled={gidiyor}
        className="flex min-h-[44px] w-full items-center justify-center gap-3 rounded-[4px] border border-[#747775] bg-white px-4 text-[14px] font-medium text-[#1F1F1F] transition-colors hover:bg-[#F8F9FA] disabled:opacity-60"
        style={{ fontFamily: 'Roboto, Arial, sans-serif' }}
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
        <span>{gidiyor ? 'Google’a yönlendiriliyorsunuz…' : 'Google ile devam edin'}</span>
      </button>
      {hata && (
        <p role="alert" className="mt-2 text-center font-body text-[13px] text-red-700">
          {hata}
        </p>
      )}
      <div className="mt-6 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        <span className="font-body text-[12px] uppercase tracking-[0.12em] text-muted">ya da e-posta ile</span>
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  )
}
