'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { kaydirmaKilidi } from '@/lib/ui/kaydirmaKilidi'

const oynatIsareti = (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M5 2.9v10.2c0 .4.4.6.7.4l7.8-5.1a.5.5 0 0 0 0-.8L5.7 2.5c-.3-.2-.7 0-.7.4z" />
  </svg>
)

/**
 * Ürünün kısa videosu (24 Ara 2026; panel: Site Metinleri → Görsel listeleri →
 * Ürün videoları). Fotoğrafın sağ üstünde "Video" düğmesi; basınca tam ekranda
 * SESSİZ oynar. Dosya basılana kadar inmez, sayfa açılışına yük olmaz.
 *
 * Oynatıcının kendi düğmeleri videoya dokununca çıkar: açılışta görünselerdi
 * mankenli karedeki "Görsel yapay zekâ ile üretilmiştir" yazısını örtüyorlardı.
 *
 * Geri tuşu, X, Escape ve boşluğa dokunma büyük fotoğraftaki gibi yalnız
 * pencereyi kapatır (ProductImageGallery BuyukGorunum): açılırken geçmişe bir
 * kayıt eklenir, kapanırken o kayıt geri alınır.
 */
export default function UrunVideosu({ dosya, kapak, ad }: { dosya: string; kapak: string | null; ad: string }) {
  const [acik, setAcik] = useState(false)
  const kapandi = useCallback(() => setAcik(false), [])

  return (
    <>
      <button
        type="button"
        onClick={() => {
          // iOS 15.0–15.3 <dialog> tanımaz: video kendi oynatıcısında açılır.
          if (typeof window.HTMLDialogElement?.prototype.showModal !== 'function') {
            window.location.href = dosya
            return
          }
          window.history.pushState({ nbVideo: 1 }, '')
          setAcik(true)
        }}
        aria-label={`${ad} videosunu izleyin`}
        className="absolute right-0 top-0 z-10 flex h-14 items-start justify-end pl-6 pr-3 pt-3"
      >
        <span className="flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-2 font-body text-[12px] font-medium leading-none text-bg transition-colors hover:text-accent">
          {oynatIsareti}
          Video
        </span>
      </button>
      {acik && <Pencere dosya={dosya} kapak={kapak} ad={ad} onKapandi={kapandi} />}
    </>
  )
}

function Pencere({ dosya, kapak, ad, onKapandi }: { dosya: string; kapak: string | null; ad: string; onKapandi: () => void }) {
  const pencere = useRef<HTMLDialogElement>(null)
  const oynatici = useRef<HTMLVideoElement>(null)
  const [dugmeler, setDugmeler] = useState(false)

  const kapat = useCallback(() => {
    if (window.history.state?.nbVideo) window.history.back()
    else onKapandi()
  }, [onKapandi])

  useLayoutEffect(() => {
    const d = pencere.current!
    d.showModal()
    // Pil tasarrufunda telefon oynatmayı reddedebilir; video düğmeleriyle bekler.
    oynatici.current?.play().catch(() => setDugmeler(true))
    return () => d.close()
  }, [])

  useEffect(() => kaydirmaKilidi(true), [])

  useEffect(() => {
    window.addEventListener('popstate', onKapandi)
    return () => window.removeEventListener('popstate', onKapandi)
  }, [onKapandi])

  return (
    <dialog
      ref={pencere}
      aria-label="Ürün videosu"
      onCancel={(e) => {
        e.preventDefault()
        kapat()
      }}
      // Escape'e üst üste basılınca tarayıcı iptali dinlemeyip pencereyi kendisi kapatır.
      onClose={() => {
        if (!pencere.current?.open) kapat()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) kapat()
      }}
      className="lightbox-enter fixed inset-0 m-0 grid h-dvh max-h-none w-screen max-w-none place-items-center overflow-hidden bg-ink p-0 text-bg"
    >
      <button
        type="button"
        onClick={kapat}
        className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 flex h-11 w-11 items-center justify-center rounded-full bg-ink/40 text-bg transition-colors hover:text-accent"
        aria-label="Kapat"
      >
        <X size={24} />
      </button>
      <video
        ref={oynatici}
        src={dosya}
        poster={kapak ?? undefined}
        width={720}
        height={1280}
        preload="auto"
        playsInline
        muted
        loop
        controls={dugmeler}
        tabIndex={0}
        aria-label={`${ad} videosu`}
        onClick={() => setDugmeler(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setDugmeler(true)
        }}
        className="block aspect-[9/16] h-auto max-h-dvh w-[min(100vw,56.25svh)] bg-ink object-contain"
      />
    </dialog>
  )
}
