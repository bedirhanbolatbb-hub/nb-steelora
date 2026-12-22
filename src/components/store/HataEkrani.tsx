'use client'

import { useEffect, useState } from 'react'
import { WHATSAPP_URL } from '@/lib/contact'

const DUGME =
  'basis inline-flex min-h-[52px] w-full items-center justify-center rounded-[4px] px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] sm:w-auto'

/**
 * Hata ekranı (22 Ara 2026) — app/(store)/error ve app/global-error; görünümü
 * 404 sayfasıyla aynı aileden (NotFoundContent).
 *
 * KUSUR: ikisi de yoktu. Mobil bağlantıda tek bir betik parçası inmeyince mağaza
 * yerine Next'in İngilizce "This page couldn't load" ekranı geliyordu. Kopan
 * parça çoğu kez yenilemeyle iner: sayfa önce kendisi yenilenir, olmazsa müşteri
 * bu ekranı görür. İlk açılışta kopan betiği lib/izleme/acilisBekcisi karşılar.
 */
export default function HataEkrani({ error }: { error: Error & { digest?: string } }) {
  // Betik parçası inmedi: bağlantı koptu ya da yeni yayınla dosyanın adı değişti.
  const parca = error?.name === 'ChunkLoadError'
  const [yenileniyor, setYenileniyor] = useState(parca)

  useEffect(() => {
    // Next, bizim ekranımızın yakaladığı hatayı yalnız konsola yazar; olay
    // pencereye verilir ki Sentry görmeye devam etsin (instrumentation-client).
    // `digest` taşıyan hata sunucuda oldu, orada zaten bildirildi.
    if (!error?.digest) window.dispatchEvent(new ErrorEvent('error', { error, message: error?.message }))
    if (!parca) return
    // Kısa ara: bağlantı toparlansın, Sentry'ye giden istek yarıda kalmasın.
    const t = window.setTimeout(() => {
      if (!window.nbYenile?.()) setYenileniyor(false)
    }, 700)
    return () => window.clearTimeout(t)
  }, [error, parca])

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center lg:px-8 lg:py-24">
      <div role="alert">
        <h1 className="font-heading text-[30px] font-medium leading-tight text-ink lg:text-[40px]">
          {yenileniyor ? 'Sayfa yenileniyor' : 'Sayfa yüklenemedi'}
        </h1>
        <p className="mt-4 font-body text-[15px] leading-relaxed text-ink-soft">
          {parca ? 'Bağlantınız kısa süreliğine kesilmiş olabilir.' : 'Sayfa açılırken bir hata oluştu.'} Sepetiniz
          duruyor; sayfayı yenileyip kaldığınız yerden devam edebilirsiniz.
        </p>
      </div>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={`${DUGME} bg-ink text-white hover:bg-accent-deep`}
        >
          Sayfayı yenileyin
        </button>
        {/* Sayfa baştan yüklenmeli: <Link> bozuk durumu taşır, ana sayfadayken de hiçbir şey yapmaz. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={`${DUGME} border border-ink text-ink hover:bg-ink hover:text-bg`}>
          Ana sayfa
        </a>
      </div>
      <p className="mt-10 font-body text-[14px] text-ink-soft">
        Sorun sürerse{' '}
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-ink underline decoration-accent underline-offset-4"
        >
          WhatsApp&apos;tan yazın
        </a>
        ; yardımcı olalım.
      </p>
    </div>
  )
}
