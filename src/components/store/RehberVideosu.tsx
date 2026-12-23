'use client'

import { useEffect, useRef, useState } from 'react'
import type { RehberVideosu as Video } from '@/lib/blog/video'

const BAGLANTI =
  'inline-flex min-h-[44px] items-center font-body text-[14px] text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep'

/**
 * Rehberin kısa videosu (lib/blog/video). Metnin önünde küçük bir satır olarak
 * durur; dokununca yerinde büyür ve oynar. Kendi kendine oynamaz, video dosyası
 * dokunmadan inmez.
 */
export default function RehberVideosu({
  baslik,
  saniye,
  dosya,
  kapak,
  youtubeAdresi,
}: Pick<Video, 'baslik' | 'saniye' | 'dosya' | 'kapak' | 'youtubeAdresi'>) {
  const oynatici = useRef<HTMLVideoElement>(null)
  const [acik, setAcik] = useState(false)

  const oynat = () => {
    setAcik(true)
    // iPhone sesli oynatmaya yalnız dokunuşun içinde izin verir. Reddederse
    // video kendi düğmeleriyle bekler.
    oynatici.current?.play().catch(() => {})
  }

  useEffect(() => {
    if (!acik) return
    oynatici.current?.focus({ preventScroll: true })
    oynatici.current?.scrollIntoView({ block: 'nearest' })
  }, [acik])

  return (
    <aside aria-label="Rehberin videosu" className="mb-10 border-y border-line py-5">
      <div className={acik ? 'text-center' : 'relative flex items-center gap-5'}>
        <div className={acik ? 'mx-auto max-w-[320px]' : 'relative w-[96px] shrink-0'}>
          <video
            ref={oynatici}
            src={dosya}
            poster={kapak}
            width={720}
            height={1280}
            preload="none"
            playsInline
            controls={acik}
            tabIndex={acik ? 0 : -1}
            aria-label={baslik}
            aria-hidden={!acik}
            className="block aspect-[9/16] h-auto w-full scroll-mb-4 scroll-mt-24 rounded-[4px] bg-surface-muted object-cover"
          />
          {!acik && (
            <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-ink/80 text-bg">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M5 2.9v10.2c0 .4.4.6.7.4l7.8-5.1a.5.5 0 0 0 0-.8L5.7 2.5c-.3-.2-.7 0-.7.4z" /></svg>
              </span>
            </span>
          )}
        </div>
        <div className={acik ? 'mt-3' : ''}>
          <p className="font-heading text-[18px] font-medium leading-snug text-ink">{baslik}</p>
          <p className="mt-1 font-body text-[14px] text-muted">{saniye} saniyelik video</p>
          <div className={`flex flex-wrap gap-x-5 ${acik ? 'justify-center' : ''}`}>
            {/* Satırın tamamı düğmedir (after:inset-0); YouTube bağlantısı üstünde kalır. */}
            {!acik && (
              <button type="button" onClick={oynat} className={`${BAGLANTI} after:absolute after:inset-0 after:content-['']`}>
                Videoyu izleyin
              </button>
            )}
            <a href={youtubeAdresi} target="_blank" rel="noopener noreferrer" className={`${BAGLANTI} relative z-10`}>
              YouTube&apos;da açın
            </a>
          </div>
        </div>
      </div>
    </aside>
  )
}
