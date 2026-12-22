'use client'

import { useCallback, useEffect, useRef, useTransition, type ComponentProps } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

/**
 * Açık bir katmanın (sepet, menü, arama) içinden sayfaya geçiş (22 Ara 2026).
 *
 * İki iş yapar:
 *  · Katmanın geçmişe eklediği kaydın YERİNE geçer (hooks/useKatmanKlavyesi):
 *    ödeme sayfasından geri tuşu, katman açılmadan önceki sayfaya döner.
 *  · Katman yeni sayfa GELENE KADAR açık kalır. Eskiden dokunur dokunmaz
 *    kapanıyor, müşteri 1–3 saniye arkadaki eski sayfaya bakıyordu; dokunuşun
 *    işlendiğine dair hiçbir işaret yoktu.
 */
export function useKatmandanGecis(kapat: () => void) {
  const router = useRouter()
  const [bekliyor, gecis] = useTransition()
  const basildi = useRef(false)

  useEffect(() => {
    if (!basildi.current || bekliyor) return
    basildi.current = false
    kapat()
  }, [bekliyor, kapat])

  const git = useCallback(
    (adres: string) => {
      basildi.current = true
      gecis(() => router.replace(adres))
    },
    [router]
  )
  return { git, bekliyor }
}

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'prefetch' | 'replace'> & {
  href: string
  kapat: () => void
  /** Yeni sayfa beklenirken basılacak içerik (ör. "Ödeme sayfası açılıyor…"). */
  beklerken?: React.ReactNode
}

export default function KatmanBaglantisi({ href, kapat, beklerken, children, onClick, className, ...diger }: Props) {
  const { git, bekliyor } = useKatmandanGecis(kapat)
  return (
    <Link
      {...diger}
      prefetch={false}
      replace
      href={href}
      aria-busy={bekliyor || undefined}
      className={`${className ?? ''} ${bekliyor && !beklerken ? 'opacity-60' : ''}`}
      onClick={(e) => {
        onClick?.(e)
        // Yeni sekmede açma ve benzeri tarayıcı hareketleri aynen çalışır.
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        if (!bekliyor) git(href)
      }}
    >
      {bekliyor && beklerken ? beklerken : children}
    </Link>
  )
}
