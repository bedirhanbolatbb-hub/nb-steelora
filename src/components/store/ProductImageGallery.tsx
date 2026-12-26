'use client'

import { ViewTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { kaydirmaKilidi } from '@/lib/ui/kaydirmaKilidi'
import { IMAGE_QUALITY, gorselBoyutu, isRemoteMedia } from '@/lib/images'
import { useYapayZekaMi } from './GorselContext'
import ProductImage from './ProductImage'
import UrunVideosu from './UrunVideosu'
import YapayZekaNotu from './YapayZekaNotu'

interface ProductImageGalleryProps {
  images: string[]
  title: string
  /** "316L Paslanmaz Çelik" — ilk fotoğrafın alt metninde adın yanında yazar. */
  malzeme?: string | null
  /** Faz 12: kartla paylaşılan geçiş adı (ürün id'si). */
  morphAd?: string
  /** "Son 1 adet" / "Yeni" — kartlardaki gibi fotoğrafın sol üstünde. */
  rozet?: string | null
  /** Ürünün kısa videosunun dosyası; fotoğrafın sağ üstünde "Video" düğmesi çıkar. */
  video?: string | null
}

/** Fotoğrafın alt metni: ilki malzemeyi, sonrakiler kaçıncı kare olduğunu söyler. */
const kareAdi = (title: string, malzeme: string | null | undefined, i: number) =>
  i === 0 ? [title, malzeme].filter(Boolean).join(', ') : `${title}, ${i + 1}. fotoğraf`

/**
 * Yapay zekâ karesinin köşesinde gömülü yazı da var; 4:5 kırpımda yarısı görünüyordu
 * (27 Ara 2026). Kare %7 büyür, gömülü yazı kadrajın dışında kalır; notu sayfa basar.
 */
const YZ_KARE = 'scale-[1.07]'

/** Not ve sayaç kutusuz okunsun diye fotoğrafın altına inen hafif gölge. */
const ALT_GOLGE = 'pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent'

function Rozet({ metin, className }: { metin: string; className: string }) {
  return (
    <span
      className={cn(
        'pointer-events-none absolute z-10 rounded-[2px] bg-bg/95 px-2 py-1 font-body text-[11px] font-semibold uppercase leading-none tracking-[0.08em] text-ink',
        className
      )}
    >
      {metin}
    </span>
  )
}

/** Dokununca fotoğraf ekrana sığan boyunun kaç katına çıkar (kaynak 1200 px). */
const YAKINLIK = 2.2

/**
 * Büyük görünüm (22 Ara 2026) — sayfadaki şeridin tam ekran hâli.
 *
 * KUSUR: "büyütme" telefonda fotoğrafı KÜÇÜLTÜYORDU (390 → 347 px); parmakla
 * geçiş ve yakınlaştırma yoktu, telefonun geri tuşu pencereyi değil ürün
 * sayfasını kapatıyordu. Artık tam genişlik, parmakla geçiş, dokununca 2,2 kat
 * yakınlaşma. Geri tuşu: açılırken geçmişe bir kayıt eklenir (`ac`), geri
 * basınca yalnız o kayıt gider. X, Escape ve boşluğa dokunma da aynı kaydı
 * geri alır; böylece sonraki geri tuşu müşteriyi beklediği yere götürür.
 *
 * Yerel <dialog>: odak tuzağı, arkadaki sayfanın etkisizleşmesi ve kapanışta
 * odağın açan düğmeye dönmesi tarayıcıdan gelir, ek kod gerekmez.
 */
function BuyukGorunum({
  images,
  title,
  malzeme,
  aktif,
  onKare,
  onKapandi,
}: {
  images: string[]
  title: string
  malzeme?: string | null
  aktif: number
  onKare: (i: number) => void
  onKapandi: () => void
}) {
  const pencere = useRef<HTMLDialogElement>(null)
  const serit = useRef<HTMLDivElement>(null)
  const ilkKare = useRef(aktif)
  const yapayZekaMi = useYapayZekaMi()
  const [yakin, setYakin] = useState(false)
  /** Dokunulan nokta (0–1); yakınlaşınca ekranın ortasına gelir. */
  const odak = useRef({ x: 0.5, y: 0.5 })
  const [kapaniyor, setKapaniyor] = useState(false)

  const kapat = useCallback(() => {
    if (window.history.state?.nbFoto) window.history.back()
    else setKapaniyor(true)
  }, [])

  useLayoutEffect(() => {
    const d = pencere.current!
    d.showModal()
    const s = serit.current!
    s.scrollLeft = ilkKare.current * s.clientWidth
    return () => d.close()
  }, [])

  useEffect(() => kaydirmaKilidi(true), [])

  useEffect(() => {
    const geri = () => setKapaniyor(true)
    window.addEventListener('popstate', geri)
    return () => window.removeEventListener('popstate', geri)
  }, [])

  useEffect(() => {
    if (!kapaniyor) return
    const t = setTimeout(onKapandi, 180)
    return () => clearTimeout(t)
  }, [kapaniyor, onKapandi])

  useLayoutEffect(() => {
    const kutu = serit.current?.children[aktif]
    if (!yakin || !kutu) return
    kutu.scrollTo(
      odak.current.x * kutu.scrollWidth - kutu.clientWidth / 2,
      odak.current.y * kutu.scrollHeight - kutu.clientHeight / 2
    )
  }, [yakin, aktif])

  // Oklar kareyi anında değiştirir (kaydırma animasyonu yalnız parmakta).
  const git = (yon: number) => {
    const s = serit.current!
    setYakin(false)
    s.scrollTo({ left: ((aktif + yon + images.length) % images.length) * s.clientWidth })
  }

  const okSinifi =
    'absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-ink/40 text-bg transition-colors hover:text-accent'

  return (
    <dialog
      ref={pencere}
      aria-label="Ürün fotoğrafları"
      onCancel={(e) => {
        e.preventDefault()
        kapat()
      }}
      // Escape'e üst üste basılınca tarayıcı iptali dinlemeyip pencereyi kendisi kapatır.
      onClose={() => {
        if (!pencere.current?.open) kapat()
      }}
      onKeyDown={(e) => {
        // Yakınlaşmışken ok tuşları fotoğrafın içinde gezdirir (tarayıcının kendi davranışı).
        if (yakin || images.length < 2 || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
        e.preventDefault()
        git(e.key === 'ArrowLeft' ? -1 : 1)
      }}
      className={cn(
        'fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-ink p-0 text-bg',
        kapaniyor ? 'lightbox-exit' : 'lightbox-enter'
      )}
    >
      {/* İlk sırada: pencere açılınca odak kapatma düğmesine gelir. */}
      <button
        type="button"
        onClick={kapat}
        className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-10 flex h-11 w-11 items-center justify-center rounded-full bg-ink/40 text-bg transition-colors hover:text-accent"
        aria-label="Kapat"
      >
        <X size={24} />
      </button>

      <div
        ref={serit}
        onScroll={(e) => {
          const s = e.currentTarget
          const i = Math.round(s.scrollLeft / s.clientWidth)
          if (i === aktif || !images[i]) return
          setYakin(false)
          onKare(i)
        }}
        className="flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
        style={{ scrollbarWidth: 'none' }}
      >
        {images.map((img, i) => {
          const buyuk = yakin && i === aktif
          return (
            // Fotoğrafın dışındaki koyu alana dokunmak kapatır.
            <div
              key={i}
              onClick={kapat}
              className={cn('flex h-full w-full shrink-0 snap-center', buyuk ? 'overflow-auto overscroll-contain' : 'overflow-hidden')}
            >
              <button
                type="button"
                tabIndex={i === aktif ? 0 : -1}
                aria-label={buyuk ? 'Uzaklaştır' : 'Yakınlaştır'}
                onClick={(e) => {
                  e.stopPropagation()
                  const k = e.currentTarget.getBoundingClientRect()
                  // Klavyeyle basılınca nokta yoktur (detail 0): ortadan yakınlaşır.
                  odak.current = e.detail
                    ? { x: (e.clientX - k.left) / k.width, y: (e.clientY - k.top) / k.height }
                    : { x: 0.5, y: 0.5 }
                  setYakin(!buyuk)
                }}
                className={cn('relative m-auto block aspect-[2/3] shrink-0 touch-manipulation', buyuk ? 'cursor-zoom-out' : 'cursor-zoom-in')}
                style={{ width: `calc(min(100vw, 66.67svh) * ${buyuk ? YAKINLIK : 1})` }}
              >
                {/* Yalnız açık kare ve komşuları iner. Boyut sayfadaki şeritle aynı
                    seçilir: görülmüş kare önbellekten anında gelir, yakınlaşınca
                    1200 px'lik kaynağa geçer. */}
                {Math.abs(i - aktif) <= 1 && (
                  <ProductImage
                    src={img}
                    alt={kareAdi(title, malzeme, i)}
                    sizes={buyuk ? '(min-width: 640px) 1400px, 220vw' : '(min-width: 640px) 700px, 100vw'}
                    enBoy={1200}
                    bulanik
                    className="object-contain"
                  />
                )}
              </button>
            </div>
          )
        })}
      </div>

      {images.length > 1 && (
        <>
          <button type="button" onClick={() => git(-1)} className={cn(okSinifi, 'left-1 sm:left-4')} aria-label="Önceki">
            <ChevronLeft size={28} />
          </button>
          <button type="button" onClick={() => git(1)} className={cn(okSinifi, 'right-1 sm:right-4')} aria-label="Sonraki">
            <ChevronRight size={28} />
          </button>
        </>
      )}

      {yapayZekaMi(images[aktif]) && (
        <YapayZekaNotu className="absolute left-3 top-[max(1.1rem,env(safe-area-inset-top))] z-10" />
      )}
      <p
        aria-live="polite"
        className="pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] text-center font-body text-[12px] text-bg/80"
      >
        <span className="rounded-full bg-ink/60 px-3 py-1.5 lining-nums tabular-nums">
          {images.length > 1 && `${aktif + 1} / ${images.length} · `}
          {yakin ? 'Uzaklaştırmak için basın' : 'Yakınlaştırmak için basın'}
        </span>
      </p>
    </dialog>
  )
}

/**
 * PDP galerisi v2 ("Sessiz Atölye"): çerçevesiz geniş görünüm + ince thumbnail
 * şeridi (masaüstü); mobilde kaydırmalı şerit + sayaç.
 */
export default function ProductImageGallery({ images, title, malzeme, morphAd, rozet = null, video = null }: ProductImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [buyukAcik, setBuyukAcik] = useState(false)
  const railRef = useRef<HTMLDivElement>(null)
  const yapayZekaMi = useYapayZekaMi()

  const hasImages = images && images.length > 0
  const currentImage = hasImages ? images[activeIndex] : null
  const videoDugmesi = video && <UrunVideosu dosya={video} kapak={images?.[0] ?? null} ad={title} />

  // Geri tuşu pencereyi kapatsın diye geçmişe bir kayıt eklenir. Adres
  // verilmediği için Next kendi durumunu bu kayda da kopyalar; geri gelince
  // sayfa yeniden yüklenmez.
  const ac = () => {
    // iOS 15.0–15.3 <dialog> tanımaz: büyük fotoğraf açılmaz, sayfa ayakta kalır.
    if (!hasImages || typeof window.HTMLDialogElement?.prototype.showModal !== 'function') return
    window.history.pushState({ nbFoto: 1 }, '')
    setBuyukAcik(true)
  }

  // Büyükte başka kareye geçildiyse sayfadaki şerit de o karede kalır.
  const buyukKapandi = useCallback(() => {
    const rail = railRef.current
    rail?.scrollTo({ left: activeIndex * rail.clientWidth, behavior: 'instant' })
    setBuyukAcik(false)
  }, [activeIndex])

  // Mobil şeritte hangi kare ortadaysa sayaç o kareyi gösterir.
  const onRailScroll = () => {
    const rail = railRef.current
    if (!rail) return
    const i = Math.round(rail.scrollLeft / rail.clientWidth)
    if (i !== activeIndex && i >= 0 && i < images.length) setActiveIndex(i)
  }

  return (
    <>
      {/* ── Mobil: kaydırmalı şerit + sayaç ──
          24 Kas 2026 tasarım denetimi: nokta satırı fotoğrafın ALTINDA 24 px
          yer tutuyordu; yerine fotoğrafın içinde "1 / 4" sayacı var. */}
      <div className="relative -mx-4 sm:hidden">
        <div
          ref={railRef}
          onScroll={onRailScroll}
          className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth"
          style={{ scrollbarWidth: 'none' }}
        >
          {(hasImages ? images : [null]).map((img, i) => {
            const kutu = (
              <button
                key={i}
                type="button"
                onClick={ac}
                aria-label="Fotoğrafı büyüt"
                className="relative block aspect-[4/5] w-full shrink-0 snap-center overflow-hidden bg-surface-muted focus-visible:-outline-offset-2"
              >
                <ProductImage
                  src={img}
                  alt={kareAdi(title, malzeme, i)}
                  // Faz 36: telefon şeridi ile masaüstü ana görseli AYNI ANDA
                  // DOM'da (biri CSS'le gizli) ve ikisi de ön yükleniyordu —
                  // telefonda görünmeyen masaüstü görseli de inip asıl görselle
                  // bant genişliği paylaşıyordu. Gizli olduğu genişlikte `sizes`
                  // 1px der: tarayıcı en küçük adayı (birkaç KB) seçer.
                  sizes="(min-width: 640px) 1px, 100vw"
                  enBoy={900}
                  bulanik
                  priority={i === 0}
                  className={cn('object-cover', yapayZekaMi(img) && YZ_KARE)}
                />
                {hasImages && <span aria-hidden className={ALT_GOLGE} />}
                {yapayZekaMi(img) && <YapayZekaNotu sade className="absolute bottom-3.5 left-4" />}
              </button>
            )
            // Faz 12: ilk kare karttan akarak gelir (paylaşılan geçiş).
            return i === 0 && morphAd ? (
              <ViewTransition key={i} name={`urun-${morphAd}`} share="morph" default="none">
                {kutu}
              </ViewTransition>
            ) : (
              kutu
            )
          })}
        </div>
        {rozet && <Rozet metin={rozet} className="left-4 top-3" />}
        {videoDugmesi}
        {hasImages && images.length > 1 && (
          <span
            aria-hidden
            className="pointer-events-none absolute bottom-4 right-4 font-body text-[12px] leading-none [text-shadow:0_0_3px_rgb(0_0_0/.6)] text-white lining-nums tabular-nums"
          >
            {activeIndex + 1} / {images.length}
          </span>
        )}
      </div>

      {/* ── Masaüstü: solda dikey küçük resim şeridi + ana görsel ──
          24 Kas 2026 tasarım denetimi: ana görsel pencereden uzundu (1440×900'de
          785 px), küçük resimler katlamanın altında kalıyordu. Görselin
          genişliği pencere yüksekliğine göre sınırlanır (4:5 korunur, kırpma
          yok); şerit sola alındı, böylece hepsi tek bakışta görünür.
          22 Ara 2026: alçak pencerede (yan çevrilmiş telefon, 280–340 px) bu
          sınır 19–67 px'e düşüyordu; en az 272 px. */}
      <div className="relative hidden sm:block">
        {hasImages && images.length > 1 && (
          <div
            className="absolute inset-y-0 left-0 flex w-16 flex-col gap-2.5 overflow-y-auto"
            style={{ scrollbarWidth: 'none' }}
          >
            {images.map((img, i) => (
              <button
                key={i}
                onClick={() => setActiveIndex(i)}
                aria-label={kareAdi(title, malzeme, i)}
                aria-current={i === activeIndex ? 'true' : undefined}
                className={cn(
                  'relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-[3px] bg-surface-muted transition-opacity duration-300',
                  i === activeIndex ? 'opacity-100 ring-1 ring-inset ring-ink' : 'opacity-60 hover:opacity-100'
                )}
              >
                <Image
                  src={gorselBoyutu(img, 128)}
                  unoptimized={isRemoteMedia(img)}
                  // Küçük resimler boş alt metniyle basılıyordu: ekran
                  // okuyucu ve arama motoru dört görseli de adsız görüyordu.
                  alt={kareAdi(title, malzeme, i)}
                  fill
                  className="object-cover"
                  sizes="64px"
                  quality={IMAGE_QUALITY}
                />
              </button>
            ))}
          </div>
        )}
        <div
          className={cn(
            'relative max-w-[max(17rem,calc((100svh_-_16rem)_*_0.8))]',
            hasImages && images.length > 1 ? 'ml-[76px] w-[calc(100%_-_76px)]' : 'w-full'
          )}
        >
        <ViewTransition name={morphAd ? `urun-${morphAd}` : undefined} share="morph" default="none">
        <button
          type="button"
          onClick={ac}
          aria-label="Fotoğrafı büyüt"
          className="relative block aspect-[4/5] w-full overflow-hidden rounded-[4px] bg-surface-muted cursor-zoom-in group"
        >
          <ProductImage
            src={currentImage}
            alt={kareAdi(title, malzeme, activeIndex)}
            /* 100vw yazılmaz: next/image küçük genişlikleri listeden düşürüyor,
               telefon görünmeyen bu kopyayı da indiriyordu. */
            sizes="(max-width: 639px) 1px, (max-width: 1024px) 1024px, 640px"
            enBoy={1200}
            bulanik
            priority
            className={cn(
              'object-cover transition-transform duration-700',
              yapayZekaMi(currentImage) ? `${YZ_KARE} group-hover:scale-[1.1]` : 'group-hover:scale-[1.03]'
            )}
          />
          {yapayZekaMi(currentImage) && (
            <>
              <span aria-hidden className={ALT_GOLGE} />
              <YapayZekaNotu sade className="absolute bottom-3.5 left-4" />
            </>
          )}
          {rozet && <Rozet metin={rozet} className="left-3 top-3" />}
        </button>
        </ViewTransition>
        {videoDugmesi}
        </div>
      </div>

      {buyukAcik && (
        <BuyukGorunum
          images={images}
          title={title}
          malzeme={malzeme}
          aktif={activeIndex}
          onKare={setActiveIndex}
          onKapandi={buyukKapandi}
        />
      )}
    </>
  )
}
