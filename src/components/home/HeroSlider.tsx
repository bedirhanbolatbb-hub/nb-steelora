'use client'

import Image, { getImageProps } from 'next/image'
import Link from 'next/link'
import { createElement, useCallback, useEffect, useRef, useState } from 'react'
import { preload } from 'react-dom'
import { ChevronLeft, ChevronRight, Pause, Play, Truck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { BLUR_PLACEHOLDER, IMAGE_QUALITY, isRemoteMedia, varyantSec } from '@/lib/images'
import type { HeroSlide } from '@/lib/home/homeData'
import type { IlkEkranKampanyasi } from '@/lib/campaigns/kampanyaVitrini'
import { FREE_SHIPPING_EMPHASIS } from '@/lib/shipping'

type Slayt = HeroSlide & { href: string | null }

/**
 * Otomatik geçiş süresi. Süreyi bir zamanlayıcı değil, nokta satırındaki
 * ilerleme çizgisinin CSS animasyonu taşır: duraklatınca çizgi de durur,
 * devam edince kaldığı yerden sürer — ikisi hiç ayrışmaz.
 */
const SURE_MS = 7000

/**
 * Hero v5 — YUMUŞAK GEÇİŞ (18 Ara 2026).
 *
 * BB: "ana sayfa hareketsiz ve amatörce görünüyor". Slaytlar artık kayan bir
 * ray değil, üst üste duran katmanlar: etkin olan yavaşça belirir (yalnız
 * opacity), fotoğrafı çok yavaş yakınlaşır (yalnız transform), yazı satırları
 * sırayla gelir. Geçiş süresini nokta satırındaki ince çizgi gösterir.
 *
 * 15 Ağu kararı (otomatik kaydırma yanlış tıklamaya yol açıyordu) şöyle
 * korunur: fare ya da klavye odağı hero içindeyken, parmak ekrana
 * değmişken, sekme arka plandayken veya hero ekranda değilken geçiş DURUR.
 * Ziyaretçi ok, nokta, kaydırma ya da klavyeyle bir kez seçim yaparsa
 * otomatik geçiş tamamen kapanır; "Durdur" düğmesi her zaman var (WCAG 2.2.2).
 * Hareket azaltma tercihinde otomatik geçiş hiç başlamaz.
 *
 * LCP: ilk slayt baştan görünür, opacity ile anime edilmez. Diğer slaytların
 * görselleri sayfa yüklendikten sonra istenir — ilk görselle bant genişliği
 * paylaşmazlar.
 */
export default function HeroSlider({
  slides,
  kampanya = null,
}: {
  slides: Slayt[]
  /**
   * Kasım 2026: tüm ürünlerde geçerli koşulsuz indirim yürürlükteyse İLK
   * slaytın yazısı yerine kampanya yazılır (oran, tarih aralığı, düğme).
   * Görsel aynı kalır. Kampanya bitince slaytın kendi yazısı kendiliğinden
   * döner — kodda tarih yok, kaynak kampanya kaydı.
   */
  kampanya?: IlkEkranKampanyasi | null
}) {
  const [aktif, setAktif] = useState(0)
  const aktifRef = useRef(0)
  const [onceki, setOnceki] = useState<number | null>(null)
  const [tur, setTur] = useState(0)
  const [durdu, setDurdu] = useState(false)
  const [ustunde, setUstunde] = useState(false)
  const [gorunur, setGorunur] = useState(true)
  // Hidrasyona kadar "hareket yok" varsayılır: sunucu çizimi animasyonsuzdur.
  const [azHareket, setAzHareket] = useState(true)
  const [hazir, setHazir] = useState(false)
  const dokunusX = useRef<number | null>(null)
  const birakZamani = useRef<number | undefined>(undefined)
  const kokRef = useRef<HTMLElement>(null)
  const coklu = slides.length > 1

  const goster = useCallback(
    (i: number) => {
      const n = ((i % slides.length) + slides.length) % slides.length
      if (n === aktifRef.current) return
      setOnceki(aktifRef.current)
      aktifRef.current = n
      setAktif(n)
      setTur((t) => t + 1)
    },
    [slides.length]
  )
  // Ziyaretçinin kendi seçimi: otomatik geçiş kapanır.
  const elle = useCallback(
    (i: number) => {
      setDurdu(true)
      goster(i)
    },
    [goster]
  )

  // Çıkan slaytın yakınlaşması geçiş bitene kadar sürsün (sıçrama olmasın).
  useEffect(() => {
    if (onceki === null) return
    const t = window.setTimeout(() => setOnceki(null), 1100)
    return () => window.clearTimeout(t)
  }, [onceki, tur])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const f = () => setAzHareket(mq.matches)
    f()
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])

  // Diğer slaytların görselleri: sayfa yüklendikten kısa süre sonra.
  useEffect(() => {
    if (!coklu) return
    let t: number | undefined
    const basla = () => {
      t = window.setTimeout(() => setHazir(true), 1200)
    }
    if (document.readyState === 'complete') basla()
    else window.addEventListener('load', basla, { once: true })
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('load', basla)
    }
  }, [coklu])

  // Hero ekranda değilse ya da sekme arka plandaysa geçiş bekler.
  useEffect(() => {
    const el = kokRef.current
    if (!el || !coklu) return
    let ekranda = true
    let acik = !document.hidden
    const guncelle = () => setGorunur(ekranda && acik)
    const io = new IntersectionObserver(
      ([e]) => {
        ekranda = e.isIntersecting
        guncelle()
      },
      { threshold: 0.35 }
    )
    io.observe(el)
    const sekme = () => {
      acik = !document.hidden
      guncelle()
    }
    document.addEventListener('visibilitychange', sekme)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', sekme)
    }
  }, [coklu])

  useEffect(() => () => window.clearTimeout(birakZamani.current), [])

  // Klavye: hero görünürken ok tuşları
  useEffect(() => {
    if (!coklu) return
    const onKey = (e: KeyboardEvent) => {
      const hero = kokRef.current
      if (!hero) return
      const r = hero.getBoundingClientRect()
      if (r.bottom < 0 || r.top > window.innerHeight) return
      if (e.key === 'ArrowLeft') elle(aktifRef.current - 1)
      if (e.key === 'ArrowRight') elle(aktifRef.current + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [coklu, elle])

  const onTouchStart = (e: React.TouchEvent) => {
    dokunusX.current = e.touches[0].clientX
    window.clearTimeout(birakZamani.current)
    setUstunde(true)
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const bas = dokunusX.current
    dokunusX.current = null
    if (bas != null) {
      const fark = e.changedTouches[0].clientX - bas
      if (Math.abs(fark) > 48) elle(aktifRef.current + (fark < 0 ? 1 : -1))
    }
    // Sayfayı kaydıran parmak kalkınca geçiş biraz sonra sürer.
    birakZamani.current = window.setTimeout(() => setUstunde(false), 2500)
  }

  const oynat = coklu && hazir && !durdu && !azHareket
  const beklet = ustunde || !gorunur

  return (
    <section
      ref={kokRef}
      id="hero-slider"
      className="relative overflow-hidden bg-bg"
      onMouseEnter={coklu ? () => setUstunde(true) : undefined}
      onMouseLeave={coklu ? () => setUstunde(false) : undefined}
      onFocusCapture={coklu ? () => setUstunde(true) : undefined}
      onBlurCapture={
        coklu
          ? (e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setUstunde(false)
            }
          : undefined
      }
      onTouchStart={coklu ? onTouchStart : undefined}
      onTouchEnd={coklu ? onTouchEnd : undefined}
      aria-roledescription={coklu ? 'carousel' : undefined}
      aria-label={coklu ? 'Öne çıkan seçkiler' : undefined}
    >
      {/* Katmanlar aynı ızgara hücresinde üst üste: yükseklik en uzun slayttan gelir. */}
      <div className="grid">
        {slides.map((s, i) => {
          const etkin = i === aktif
          const gorselVar = i === 0 || hazir || etkin
          const kenBurns = !azHareket && (etkin || i === onceki)
          return (
            <div
              key={s.id}
              className={cn(
                '[grid-area:1/1] w-full motion-safe:transition-opacity motion-safe:duration-[900ms] motion-safe:ease-[cubic-bezier(0.22,0.61,0.36,1)]',
                etkin ? 'relative z-[1] opacity-100' : 'pointer-events-none opacity-0'
              )}
              aria-hidden={!etkin}
              inert={!etkin}
              aria-roledescription={coklu ? 'slide' : undefined}
              aria-label={coklu ? `${i + 1} / ${slides.length}` : undefined}
            >
              {s.yerlesim === 'tam' ? (
                <TamSlayt
                  slayt={s}
                  ilk={i === 0}
                  etkin={etkin}
                  kampanya={i === 0 ? kampanya : null}
                  gorselVar={gorselVar}
                  kenBurns={kenBurns}
                  metinAnahtari={etkin ? tur : -1}
                />
              ) : (
                <BolunmusSlayt slayt={s} ilk={i === 0} etkin={etkin} kampanya={i === 0 ? kampanya : null} />
              )}
            </div>
          )
        })}
      </div>

      {coklu && (
        <>
          {/* Oklar — fotoğrafın üzerinde durur */}
          <button
            onClick={() => elle(aktif - 1)}
            aria-label="Önceki slayt"
            className="absolute left-3 top-1/2 z-[2] hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/20 text-white/85 transition-colors hover:border-white/60 hover:text-white sm:flex lg:left-6"
          >
            <ChevronLeft size={20} strokeWidth={1.5} />
          </button>
          <button
            onClick={() => elle(aktif + 1)}
            aria-label="Sonraki slayt"
            className="absolute right-3 top-1/2 z-[2] hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/20 text-white/85 transition-colors hover:border-white/60 hover:text-white sm:flex lg:right-6"
          >
            <ChevronRight size={20} strokeWidth={1.5} />
          </button>

          {/* Nokta satırı: etkin slaytın çizgisi dolarken bir sonrakine geçilir. */}
          <div className="flex items-center justify-center gap-1 bg-bg">
            {slides.map((s, i) => (
              <button
                key={s.id}
                onClick={() => elle(i)}
                aria-label={`Slayt ${i + 1}`}
                aria-current={i === aktif}
                className="flex h-11 items-center px-1.5"
              >
                <span className="relative block h-[2px] w-10 overflow-hidden rounded-full bg-ink/15">
                  {i === aktif &&
                    (oynat ? (
                      <span
                        key={tur}
                        className={cn('hero-ilerleme absolute inset-0 bg-ink', beklet && 'duraklat')}
                        style={{ '--hero-sure': `${SURE_MS}ms` } as React.CSSProperties}
                        onAnimationEnd={() => goster(aktifRef.current + 1)}
                      />
                    ) : (
                      <span className="absolute inset-0 bg-ink" />
                    ))}
                </span>
              </button>
            ))}
            {!azHareket && (
              <button
                onClick={() => setDurdu((d) => !d)}
                aria-label={durdu ? 'Slaytları oynat' : 'Slaytları durdur'}
                className="ml-1 flex h-11 w-11 items-center justify-center text-ink/55 transition-colors hover:text-ink"
              >
                {durdu ? <Play size={14} strokeWidth={1.6} /> : <Pause size={14} strokeWidth={1.6} />}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}

/** Bölünmüş düzen (ürün fotoğrafı): yazı yanda, fotoğraf ayrı alanda. */
function BolunmusSlayt({
  slayt: s,
  ilk,
  etkin,
  kampanya,
}: {
  slayt: Slayt
  ilk: boolean
  etkin: boolean
  kampanya: IlkEkranKampanyasi | null
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-[1fr_1.5fr]">
      {/* ── Yazı: fildişi zemin, fotoğrafın üstünde DEĞİL ── */}
      <div className="order-1 flex items-center bg-bg px-5 py-8 sm:px-8 sm:py-10 md:px-10 md:py-14 lg:px-16 lg:py-20">
        <div className="max-w-lg">
          {ilk && kampanya ? (
            <KampanyaYazisi k={kampanya} Baslik="h1" etkin={etkin} ton="koyu" />
          ) : (
            <>
              {s.eyebrow && (
                <p className="eyebrow hero-line" style={{ '--hero-delay': '0ms' } as React.CSSProperties}>
                  {s.eyebrow}
                </p>
              )}
              {/* Faz 31: İLK slaydın başlığı h1 — sayfada tek h1 olmalı. */}
              {createElement(
                ilk ? 'h1' : 'h2',
                {
                  className:
                    'hero-line mt-3 font-heading text-[34px] font-medium leading-[1.08] text-ink sm:text-[44px] lg:text-[58px]',
                  style: { '--hero-delay': '70ms' } as React.CSSProperties,
                },
                s.title
              )}
              {s.subtitle && (
                <p
                  className="hero-line mt-4 max-w-md font-body text-[15px] leading-relaxed text-ink-soft lg:text-[16px]"
                  style={{ '--hero-delay': '140ms' } as React.CSSProperties}
                >
                  {s.subtitle}
                </p>
              )}
              {s.href && s.cta_label && (
                <Link
                  prefetch={false}
                  href={s.href}
                  tabIndex={etkin ? 0 : -1}
                  className="hero-line basis mt-7 inline-flex min-h-[52px] items-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
                  style={{ '--hero-delay': '210ms' } as React.CSSProperties}
                >
                  {s.cta_label}
                </Link>
              )}
            </>
          )}
          <KargoSatiri ton="koyu" />
        </div>
      </div>

      {/* ── Fotoğraf: kendi alanı, dikey oran ── */}
      <div className="relative order-2 aspect-[3/4] w-full sm:aspect-[4/3] md:aspect-[4/5] md:max-h-[min(900px,86vh)]">
        {s.href ? (
          <Link
            prefetch={false}
            href={s.href}
            className="absolute inset-0"
            tabIndex={etkin ? 0 : -1}
            aria-label={s.title}
          >
            <Gorsel slayt={s} ilk={ilk} />
          </Link>
        ) : (
          <div className="absolute inset-0">
            <Gorsel slayt={s} ilk={ilk} />
          </div>
        )}
        {s.yapay_zeka && <YapayZekaNotu />}
      </div>
    </div>
  )
}

const ODAK_SINIFI = { ust: 'object-top', orta: 'object-center', alt: 'object-bottom' } as const

/**
 * Tam ekran kampanya slaytı (Kasım 2026).
 *
 * Bölünmüş düzen ürün fotoğrafı için doğruydu; modelli kampanya görselinde
 * yazıyı ayrı bir krem bloğa koymak ilk ekranı boş ve şablon gibi
 * gösteriyordu (BB: "profesyonel değil"). Burada görsel alanın tamamı; yazı
 * telefonda görselin altında, masaüstünde solunda, koyulaşan bir perdenin
 * üstünde beyaz. Kontrast perdeden gelir, fotoğrafın tonuna bağlı değil.
 *
 * Telefonda 3:4: görsel ilk ekranın çoğunu alır ama altındaki kategori
 * başlığı görünür kalır (ziyaretçi sayfanın devam ettiğini görür).
 */
function TamSlayt({
  slayt: s,
  ilk,
  etkin,
  kampanya,
  gorselVar = true,
  kenBurns = false,
  metinAnahtari = 0,
}: {
  slayt: Slayt
  ilk: boolean
  etkin: boolean
  kampanya: IlkEkranKampanyasi | null
  /** Hero v5: ilk slayt dışındaki görseller sayfa yüklendikten sonra istenir. */
  gorselVar?: boolean
  /** Hero v5: etkin slaytın fotoğrafı çok yavaş yakınlaşır (yalnız transform). */
  kenBurns?: boolean
  /** Değişince yazı satırları yeniden sırayla belirir. */
  metinAnahtari?: number
}) {
  const Baslik = ilk ? 'h1' : 'h2'
  const gorsel = gorselVar ? (
    <div className={cn('absolute inset-0', kenBurns && 'hero-kb')}>
      <SanatYonetimliGorsel slayt={s} ilk={ilk} />
    </div>
  ) : null
  return (
    <div className="relative aspect-[3/4] w-full overflow-hidden bg-ink sm:aspect-[16/10] md:aspect-auto md:h-[min(78vh,760px)] md:min-h-[520px]">
      {s.href ? (
        <Link prefetch={false} href={kampanya ? kampanya.hedef : s.href} tabIndex={-1} aria-hidden="true" className="absolute inset-0">
          {gorsel}
        </Link>
      ) : (
        <div className="absolute inset-0">{gorsel}</div>
      )}
      {/* Kampanyada perde biraz daha koyu: büyük oran ve tarih satırı her
          fotoğraf tonunda okunmalı. */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 bg-gradient-to-t to-transparent md:bg-gradient-to-r md:to-transparent',
          kampanya
            ? 'from-black/75 via-black/25 md:from-black/65 md:via-black/15'
            : 'from-black/65 via-black/15 md:from-black/55 md:via-black/10'
        )}
      />
      {s.yapay_zeka && <YapayZekaNotu />}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-7 sm:px-8 sm:pb-10 md:inset-y-0 md:right-auto md:flex md:w-[min(56%,760px)] md:items-center md:px-14 md:pb-0 lg:px-20">
        <div key={metinAnahtari} className="pointer-events-auto max-w-xl text-white">
          {kampanya ? (
            <KampanyaYazisi k={kampanya} Baslik={Baslik} etkin={etkin} ton="acik" />
          ) : (
            <>
              {s.eyebrow && (
                <p
                  className="hero-line font-body text-[12px] font-semibold uppercase tracking-[0.14em] text-white/90"
                  style={{ '--hero-delay': '0ms' } as React.CSSProperties}
                >
                  {s.eyebrow}
                </p>
              )}
              <Baslik
                className="hero-line mt-2 font-heading text-[30px] font-medium leading-[1.08] text-white sm:text-[40px] lg:text-[56px]"
                style={{ '--hero-delay': '70ms' } as React.CSSProperties}
              >
                {s.title}
              </Baslik>
              {s.subtitle && (
                // Telefonda alt metin gizli: görselin alt kısmındaki takıyı
                // (kolyenin ucu, bileklik) yazı bloğu örtmesin.
                <p
                  className="hero-line mt-3 hidden max-w-md font-body text-[15px] leading-relaxed text-white/90 sm:block lg:text-[16px]"
                  style={{ '--hero-delay': '140ms' } as React.CSSProperties}
                >
                  {s.subtitle}
                </p>
              )}
              {s.href && s.cta_label && (
                <Link
                  prefetch={false}
                  href={s.href}
                  tabIndex={etkin ? 0 : -1}
                  className="hero-line mt-6 inline-flex min-h-[52px] items-center rounded-[4px] bg-white px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-bg"
                  style={{ '--hero-delay': '210ms' } as React.CSSProperties}
                >
                  {s.cta_label}
                </Link>
              )}
            </>
          )}
          <KargoSatiri ton="acik" />
        </div>
      </div>
    </div>
  )
}

/**
 * Kampanya yazısı (Kasım 2026) — ilk ekranın tamamı tek mesaja hizmet eder:
 * büyük oran, ne olduğu, ne zamana kadar, nereye tıklanacağı.
 *
 * Tarih satırı ZORUNLU: indirimli satış reklamında başlangıç ve bitiş tarihi
 * yazılmalı (bkz. lib/campaigns/kampanyaVitrini.ts). Telefonda da görünür.
 * Ekran okuyucu başlığı tek cümle olarak okur ("Tüm ürünlerde %25 indirim");
 * görsel bölünme ona yansımaz.
 */
function KampanyaYazisi({
  k,
  Baslik,
  etkin,
  ton,
}: {
  k: IlkEkranKampanyasi
  Baslik: 'h1' | 'h2'
  etkin: boolean
  ton: 'acik' | 'koyu'
}) {
  const acik = ton === 'acik'
  const kalan = k.baslik.replace(k.vurgu, '').replace(/\s{2,}/g, ' ').trim()
  return (
    <>
      <p
        className={cn(
          'hero-line font-body text-[12px] font-semibold uppercase tracking-[0.14em]',
          acik ? 'text-white/90' : 'text-accent-deep'
        )}
        style={{ '--hero-delay': '0ms' } as React.CSSProperties}
      >
        {k.ustBaslik} · {k.tarih}
      </p>
      <Baslik className="hero-line mt-2" style={{ '--hero-delay': '70ms' } as React.CSSProperties}>
        <span className="sr-only">{k.baslik}</span>
        <span aria-hidden="true" className="block">
          <span
            className={cn(
              'block font-heading text-[56px] font-medium leading-none tracking-[-0.01em] sm:text-[84px] lg:text-[112px]',
              acik ? 'text-[#EBD5A6]' : 'text-accent-deep'
            )}
          >
            {k.vurgu}
          </span>
          <span
            className={cn(
              'mt-2 block font-heading text-[26px] font-medium leading-[1.1] sm:mt-3 sm:text-[34px] lg:text-[44px]',
              acik ? 'text-white' : 'text-ink'
            )}
          >
            {kalan.charAt(0).toLocaleUpperCase('tr-TR') + kalan.slice(1)}
          </span>
        </span>
      </Baslik>
      <p
        className={cn(
          'hero-line mt-3 hidden max-w-md font-body text-[15px] leading-relaxed sm:block lg:text-[16px]',
          acik ? 'text-white/85' : 'text-ink-soft'
        )}
        style={{ '--hero-delay': '140ms' } as React.CSSProperties}
      >
        {k.aciklama}
      </p>
      <Link
        prefetch={false}
        href={k.hedef}
        tabIndex={etkin ? 0 : -1}
        className={cn(
          'hero-line mt-5 inline-flex min-h-[52px] items-center rounded-[4px] px-9 font-body text-[13px] font-semibold uppercase tracking-[0.1em] transition-colors sm:mt-6',
          acik ? 'bg-white text-ink hover:bg-bg' : 'bg-ink text-white hover:bg-accent-deep'
        )}
        style={{ '--hero-delay': '210ms' } as React.CSSProperties}
      >
        {k.cta}
      </Link>
    </>
  )
}

/**
 * Ücretsiz kargo satırı (Kasım 2026) — kampanya olsun olmasın ilk ekranda,
 * telefonda da görünür. BB: "alt limit olmaksızın kargo ücretsiz; ana
 * sayfada dikkat çekici görülmeli." Metin tek kaynaktan (lib/shipping.ts).
 */
function KargoSatiri({ ton }: { ton: 'acik' | 'koyu' }) {
  const acik = ton === 'acik'
  return (
    <p
      className={cn(
        'hero-line mt-4 flex items-center gap-2 font-body text-[13px] font-medium sm:text-[14px]',
        acik ? 'text-white/90' : 'text-ink-soft'
      )}
      style={{ '--hero-delay': '280ms' } as React.CSSProperties}
    >
      <Truck size={16} strokeWidth={1.6} aria-hidden="true" className={acik ? 'text-[#EBD5A6]' : 'text-accent-deep'} />
      {FREE_SHIPPING_EMPHASIS}
    </p>
  )
}

/**
 * Yapay zekâ açıklaması (Kasım 2026). 1 Ağustos 2026'dan beri reklamda
 * insandan ayırt edilemeyen yapay zekâ karakteri kullanılıyorsa bunun açık,
 * anlaşılır ve ayırt edilebilir biçimde belirtilmesi zorunlu (Ticari Reklam
 * ve Haksız Ticari Uygulamalar Yönetmeliği değişikliği, RG 1 Temmuz 2026).
 * Panel: Kürasyon → slayt → "Görsel yapay zekâ ile üretildi".
 *
 * BB (7 Kas): "bu yazıyı kaldıralım" → KALDIRILMADI, sadeleştirildi: kutu
 * yok, küçük ve yumuşak; köşede, yüzden uzakta. Yasal şart "açık, anlaşılır
 * ve ayırt edilebilir" — okunur kalması gerekiyor. 18 Ara: masaüstünde sağ
 * alttaydı, WhatsApp balonu notun bir kısmını örtüyordu; sağ üste alındı.
 */
function YapayZekaNotu() {
  return (
    <p className="pointer-events-none absolute right-3 top-3 z-[1] rounded-[2px] bg-ink/55 px-2 py-1 font-body text-[12px] leading-none text-white md:right-5 md:top-4">
      Yapay zekâ ile üretilmiş görsel
    </p>
  )
}

type Varyant = { w: number; url: string }

/** Kayıtta üretilmiş kopyalardan `srcset` (her biri gerçek genişliğiyle). */
function varyantSeti(varyantlar: Varyant[] | null | undefined): string | undefined {
  if (!varyantlar || varyantlar.length < 2) return undefined
  return [...varyantlar]
    .sort((a, b) => a.w - b.w)
    .map((v) => `${v.url} ${v.w}w`)
    .join(', ')
}

/** Kayıtta üretilmiş duyarlı kopyalar varsa onlardan seçen yükleyici. */
function varyantYukleyici(varyantlar: Varyant[] | null | undefined, kaynak: string) {
  if (!varyantlar || varyantlar.length < 2) return undefined
  return ({ width }: { width: number }) => varyantSec(varyantlar, width) ?? kaynak
}

/**
 * Sanat yönetimli görsel: masaüstüne yatay ana görsel, telefona (varsa) ayrı
 * dikey görsel. <picture> yalnız ekrana uyanı indirir — ikisi birden inmez,
 * LCP isteği tek kalır. Telefon görseli yoksa ana görsel kullanılır.
 */
function SanatYonetimliGorsel({ slayt, ilk }: { slayt: Slayt; ilk: boolean }) {
  const odak = ODAK_SINIFI[slayt.odak ?? 'orta']
  const ortak = { alt: slayt.title || '', fill: true, quality: IMAGE_QUALITY, sizes: '100vw' } as const

  const masaustuYukleyici = varyantYukleyici(slayt.image_varyant, slayt.image_url)
  const masaustu = getImageProps({
    ...ortak,
    src: slayt.image_url,
    loader: masaustuYukleyici,
    unoptimized: masaustuYukleyici ? false : isRemoteMedia(slayt.image_url),
  }).props

  const mobilKaynak = slayt.image_mobil_url || slayt.image_url
  const mobilVaryant = slayt.image_mobil_url ? slayt.image_mobil_varyant : slayt.image_varyant
  const mobilYukleyici = varyantYukleyici(mobilVaryant, mobilKaynak)
  const mobil = getImageProps({
    ...ortak,
    src: mobilKaynak,
    loader: mobilYukleyici,
    unoptimized: mobilYukleyici ? false : isRemoteMedia(mobilKaynak),
  }).props

  const bulanik = (slayt.image_mobil_url ? slayt.image_mobil_blur : null) || slayt.image_blur || BLUR_PLACEHOLDER
  const { style: mobilStil, ...mobilOzellik } = mobil
  const ayri = Boolean(slayt.image_mobil_url)

  // 18 Ara 2026: kaynak kümesi doğrudan kayıt anında üretilen kopyalardan
  // kurulur. next/image'in genişlik basamakları 1600'de bitiyordu; 1800
  // piksellik ekranın iki katı yoğunlukta 3600 piksel gerekirken tarayıcıya
  // en fazla "1600w" sunuluyordu. Artık her kopya kendi gerçek genişliğiyle
  // listelenir, tarayıcı ekrana uyanı seçer (orijinal en büyük aday).
  const masaustuSeti = varyantSeti(slayt.image_varyant) ?? masaustu.srcSet
  const mobilSeti = varyantSeti(mobilVaryant) ?? mobil.srcSet

  // LCP: <picture> içindeki görsel gövdede geç keşfediliyordu (PageSpeed
  // "kaynak yükleme gecikmesi" 480 ms). İlk slaytın görselleri ekrana göre
  // AYRI ön yüklenir — telefon yalnız kendi görselini indirir.
  //
  // 8 Kas 2026: JSX <link> yerine react-dom `preload()`. Ölçüm: JSX bağlantı
  // <head>'in SONUNA düşüyordu — stil dosyası, 10 betik ve tüm meta
  // etiketlerinden sonra (36. sıra); tarayıcı önce betikleri istiyor, hero
  // görseli bant genişliği için sıra bekliyordu. `preload()` ile React
  // yüksek öncelikli görsel ön yüklemesini <head>'in EN BAŞINA, stil ve
  // betiklerden önce koyar (React 19 kaynak sırası; yerelde doğrulandı).
  if (ilk) {
    preload(mobil.src, {
      as: 'image',
      fetchPriority: 'high',
      imageSrcSet: mobilSeti,
      imageSizes: mobil.sizes,
      media: ayri ? '(max-width: 767px)' : undefined,
    })
    if (ayri) {
      preload(masaustu.src, {
        as: 'image',
        fetchPriority: 'high',
        imageSrcSet: masaustuSeti,
        imageSizes: masaustu.sizes,
        media: '(min-width: 768px)',
      })
    }
  }

  return (
    <picture>
      {slayt.image_mobil_url && (
        <source media="(min-width: 768px)" srcSet={masaustuSeti ?? masaustu.src} sizes={masaustu.sizes} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element -- <picture> sanat yönetimi next/image ile kurulamıyor */}
      <img
        {...mobilOzellik}
        srcSet={mobilSeti}
        loading={ilk ? 'eager' : 'lazy'}
        // Faz 36 dersi: yüksek öncelik açıkça istenmeli (bkz. Gorsel).
        fetchPriority={ilk ? 'high' : undefined}
        // Hero v5: "nefes" yakınlaşması artık sarmalayıcıda (.hero-kb).
        className={`object-cover ${odak}`}
        style={{
          ...mobilStil,
          backgroundImage: `url(${bulanik})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />
    </picture>
  )
}

function Gorsel({ slayt, ilk }: { slayt: Slayt; ilk: boolean }) {
  // Faz 12: duyarlı varyantlar kayıt anında üretilmiş olarak gelir; next/image
  // `sizes`'a göre uygun genişliği loader ile seçer. Varyant yoksa (eski
  // kayıt) orijinal, eskisi gibi.
  const varyantlar = slayt.image_varyant ?? null
  const duyarli = Boolean(varyantlar && varyantlar.length > 1)
  const odak = ODAK_SINIFI[slayt.odak ?? 'orta']
  return (
    <Image
      src={slayt.image_url}
      loader={duyarli ? ({ width }) => varyantSec(varyantlar, width) ?? slayt.image_url : undefined}
      unoptimized={duyarli ? false : isRemoteMedia(slayt.image_url)}
      alt={slayt.title || ''}
      fill
      priority={ilk}
      // Faz 36: Next 16'da `priority` yalnız ön yükleme bağlantısı basıyor,
      // öncelik İSTEMİYOR — bağlantı ve <img> "düşük" öncelikle sıraya
      // giriyordu (PageSpeed: "LCP isteği keşfi — fetchpriority=high yok",
      // mobil LCP 4,4 sn). Yüksek öncelik hem bağlantıya hem görsele geçer.
      fetchPriority={ilk ? 'high' : undefined}
      quality={IMAGE_QUALITY}
      // Fotoğraf artık tam genişlik değil: masaüstünde sütunun payı kadar.
      sizes="(max-width: 767px) 100vw, 60vw"
      placeholder="blur"
      blurDataURL={slayt.image_blur || BLUR_PLACEHOLDER}
      // Faz 12: kadraj odağı panelden (üst/orta/alt). F7'nin sabit "üst"
      // hizası bu fotoğrafta takıyı dizüstü ekranında kadraj dışı bırakıyordu.
      // `hero-media`: giriş ölçeği + yüklendikten sonra 8 sn'lik sessiz
      // yakınlaşma (globals.css) — yalnız transform, LCP'ye dokunmaz.
      className={`object-cover ${odak} ${ilk ? 'hero-media' : ''}`}
    />
  )
}
