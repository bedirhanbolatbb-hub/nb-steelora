'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useCallback, useEffect, useId, useOptimistic, useRef, useState, useTransition } from 'react'
import { Check, ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react'
import ProductCardV2 from './ProductCardV2'
import { useKatmanKlavyesi } from '@/hooks/useKatmanKlavyesi'
import { MALZEME_SUZGECI } from '@/lib/catalog/material'
import { RENK_SUZGECI } from '@/lib/catalog/renk'
import type { ListeParametreleri, SuzgecSecenegi, listeKur } from '@/lib/catalog/listing'
import { kaydirmaKilidi } from '@/lib/ui/kaydirmaKilidi'
import type { Product } from '@/types'

const SIRALAMA_SECENEKLERI = [
  { value: '', label: 'Önerilen' },
  { value: 'yeni', label: 'En yeni' },
  { value: 'fiyat-artan', label: 'Fiyat: düşükten yükseğe' },
  { value: 'fiyat-azalan', label: 'Fiyat: yüksekten düşüğe' },
]

/** Hepsini kaldıran seçim; sıralama müşterinin kalır. */
const TEMIZ: ListeParametreleri = { kategori: '', tip: '', malzeme: '', renk: '', min_fiyat: '', max_fiyat: '' }

/**
 * Süzgeçsiz sayfa önbellekten, süzgeçli sayfa istek anında gelir (next.config.ts):
 * iki ayrı sayfa dosyası olduğu için ilk seçimde bu bileşen yeniden kurulur.
 * Seçim sırasında açık pencere ve basılan seçenek yeni kuruluma buradan geçer,
 * okununca silinir (geri tuşuyla dönülen sayfada pencere açılmasın).
 */
let aktarilan: { pencere: boolean; secenek: string | null } | null = null

interface ProductsClientProps {
  /** Sayfanın sorgusuz adresi. Tarayıcıdan okunmaz: sunucuda çevrilmiş adres (/onbellek/…) görünürdü. */
  yol: string
  /** Kartlar, süzgeç seçenekleri ve sayılar (lib/catalog/listing). */
  liste: ReturnType<typeof listeKur>
  /** Adresteki süzgeçler; kategori sayfasında kategori yolun parçasıdır, burada yoktur. */
  parametreler: ListeParametreleri
  title?: string
  /** Kategori tanıtım cümlesi (site_content'ten; boşsa basılmaz) */
  tanitim?: string
  /**
   * Başlık altındaki kısa site içi bağlantılar (21 Ara 2026): üst kategoriden
   * malzeme sayfasına, malzeme sayfasından üst kategoriye ve rehbere.
   * Gerçek <a> — arama motoru izler.
   */
  baglantilar?: { href: string; label: string }[]
  /**
   * Listenin üstüne basılacak sunucu içeriği — kırıntı yolu için.
   * Sunucuda üretilir çünkü JsonLd headers() okuyor; buraya prop olarak gelir.
   */
  ustSerit?: React.ReactNode
}

/**
 * Sayfa numaraları — 24 Kas 2026 tasarım denetimi.
 * Eskiden bütün numaralar basılıyordu: 12 sayfa telefonda iki satır tutuyor,
 * önceki/sonraki yoktu. Artık ilk, son ve bulunulan sayfanın komşuları;
 * aradaki boşluk "…". Her sayfa önceki/sonraki ile zincirleme taranabilir
 * kalır (bağlantılar gerçek <a>).
 */
function sayfaListesi(toplam: number, su: number): (number | 'bosluk')[] {
  if (toplam <= 5) return Array.from({ length: toplam }, (_, i) => i + 1)
  const sirali = [...new Set([1, su - 1, su, su + 1, toplam])]
    .filter((n) => n >= 1 && n <= toplam)
    .sort((a, b) => a - b)
  const liste: (number | 'bosluk')[] = []
  sirali.forEach((n, i) => {
    if (i > 0 && n - sirali[i - 1] > 1) liste.push('bosluk')
    liste.push(n)
  })
  return liste
}

/** Süzgeç satırı — seçili hâl sitenin her yerinde aynı: mürekkep + onay imi. */
function Secenek({
  kimlik,
  secili,
  onClick,
  adet,
  children,
}: {
  kimlik: string
  secili: boolean
  onClick: () => void
  adet?: number
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-secenek={kimlik}
      aria-pressed={secili}
      className={`flex min-h-[44px] w-full items-center justify-between gap-3 text-left font-body text-[15px] transition-colors lg:min-h-[36px] lg:text-[14px] ${
        secili ? 'font-medium text-ink' : 'text-ink-soft hover:text-ink'
      }`}
    >
      <span>
        {children}
        {adet !== undefined && <span className="text-[13px] font-normal text-muted"> ({adet})</span>}
      </span>
      {secili && <Check size={16} strokeWidth={1.75} className="shrink-0 text-ink" aria-hidden />}
    </button>
  )
}

/** Süzgecin bir bölümü: "Tümü" + seçenekler, yanında kalan kart sayısı. */
function Bolum<S extends SuzgecSecenegi>({
  baslik,
  secenekler,
  secili,
  sec,
}: {
  baslik: string
  secenekler: S[]
  secili: string
  sec: (secenek: S | null) => void
}) {
  const baslikId = useId()
  if (secenekler.length === 0) return null
  return (
    <div role="group" aria-labelledby={baslikId}>
      <p id={baslikId} className="mb-1 font-body text-[12px] font-semibold uppercase tracking-[0.1em] text-ink">
        {baslik}
      </p>
      <Secenek kimlik={`${baslik}:`} secili={!secili} onClick={() => sec(null)}>
        Tümü
      </Secenek>
      {secenekler.map((s) => (
        <Secenek
          key={s.value}
          kimlik={`${baslik}:${s.value}`}
          secili={secili === s.value}
          adet={s.adet}
          onClick={() => sec(s)}
        >
          {s.label}
        </Secenek>
      ))}
    </div>
  )
}

export default function ProductsClient({
  yol,
  liste,
  parametreler,
  title = 'Tüm Ürünler',
  tanitim,
  baglantilar,
  ustSerit,
}: ProductsClientProps) {
  const router = useRouter()
  const { total, totalPages, sayfa: currentPage } = liste
  const cards = liste.cards as unknown as { product: Product; optionCount: number }[]

  const [filtersOpen, setFiltersOpen] = useState(() => aktarilan?.pencere ?? false)
  const [acikGeldi, setAcikGeldi] = useState(filtersOpen)
  const suzgecRef = useRef<HTMLDivElement>(null)
  const kokRef = useRef<HTMLDivElement>(null)
  // Basılan seçenek odaktan okunmaz: Safari dokunulan düğmeye odak vermez.
  const basilan = useRef<string | null>(null)
  const suzgeciKapat = useCallback(() => {
    // Yanıt gelmeden kapatıldıysa pencere yeni kurulumda yeniden açılmasın.
    if (aktarilan) aktarilan.pencere = false
    setFiltersOpen(false)
    setAcikGeldi(false)
  }, [])
  // Süzgeç sayfası açıkken arkadaki liste kaymaz; Escape ve geri tuşu kapatır,
  // odak pencerede kalır (menü, arama ve sepetle aynı kanca).
  useEffect(() => kaydirmaKilidi(filtersOpen), [filtersOpen])
  useKatmanKlavyesi(filtersOpen, suzgeciKapat, suzgecRef, { ilkOdak: !acikGeldi, gecmis: !acikGeldi })
  useEffect(() => {
    const secenek = aktarilan?.secenek
    aktarilan = null
    if (!secenek || document.activeElement !== document.body) return
    const kap = suzgecRef.current ?? kokRef.current
    const el = [...(kap?.querySelectorAll<HTMLElement>('[data-secenek]') ?? [])].find(
      (oge) => oge.dataset.secenek === secenek && oge.offsetParent !== null
    )
    el?.focus({ preventScroll: true })
    // Yeni kurulan pencere ve çip sırası baştan başlar; seçim görünür yere gelir.
    // Masaüstü sütunu sayfayla birlikte kaydığı için orada sayfa yerinde bırakılır.
    if (el && !el.closest('aside')) el.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [parametreler])

  // 22 Ara 2026: seçim yanıt gelene kadar (yavaş ağda 1–2 sn) işaretlenmiyor,
  // müşteri bastığını anlamıyordu. Artık hemen işaretlenir, liste soluklaşır;
  // ard arda yapılan seçimler de birbirini ezmez.
  const [secili, seciliYap] = useOptimistic(parametreler)
  const [bekliyor, gecis] = useTransition()

  /** Seçimlerin adresi; boş değer yazılmaz. */
  const adres = (p: ListeParametreleri) => {
    const sorgu = new URLSearchParams(Object.entries(p).filter(([, deger]) => deger)).toString()
    return sorgu ? `${yol}?${sorgu}` : yol
  }

  const updateParams = (degisen: ListeParametreleri) => {
    const yeni = { ...secili, ...degisen, sayfa: '' }
    aktarilan = { pencere: filtersOpen, secenek: basilan.current }
    // Pencerenin geçmiş kaydı artık seçimin kaydıdır: işareti kalırsa yanıt
    // gelmeden kapatılan pencere geri gidip seçimi iptal ediyordu (22 Ara 2026).
    if (filtersOpen) window.history.replaceState({ ...window.history.state, nbKatman: null }, '')
    gecis(() => {
      seciliYap(yeni)
      // Süzgeç sayfası açılırken geçmişe bir kayıt eklenir; içindeki seçimler
      // onun yerine geçer. Geri tuşu bütün seçimi tek adımda geri alır.
      if (filtersOpen) router.replace(adres(yeni))
      else router.push(adres(yeni))
    })
  }

  const fiyatSecimi = secili.min_fiyat || secili.max_fiyat ? `${secili.min_fiyat ?? ''}-${secili.max_fiyat ?? ''}` : ''
  const fiyatEtiketi =
    secili.min_fiyat && secili.max_fiyat
      ? `₺${secili.min_fiyat}–${secili.max_fiyat}`
      : secili.min_fiyat
      ? `₺${secili.min_fiyat} ve üzeri`
      : `₺${secili.max_fiyat} altı`

  // Listenin üstündeki aktif süzgeçler; her biri tek tek kaldırılabilir. Adres
  // elle yazılıp bilinmeyen bir değer verdiyse liste süzülmez, çipi de olmaz.
  const adaylar: { label?: string; kaldir: ListeParametreleri }[] = [
    { label: secili.kategori, kaldir: { kategori: '' } },
    { label: liste.cipler.find((c) => c.value === secili.tip)?.label, kaldir: { tip: '' } },
    { label: MALZEME_SUZGECI.find((m) => m.value === secili.malzeme)?.label, kaldir: { malzeme: '' } },
    { label: RENK_SUZGECI.find((r) => r.value === secili.renk)?.label, kaldir: { renk: '' } },
    { label: fiyatSecimi && fiyatEtiketi, kaldir: { min_fiyat: '', max_fiyat: '' } },
  ]
  const activeChips = adaylar.filter((c) => c.label)
  // Ayırt edici seçeneği olmayan listede (halhal, göbek piercing) süzgeç boş açılıyordu.
  const suzgecVar = [liste.kategoriler, liste.malzemeler, liste.renkler, liste.fiyatlar].some((l) => l.length > 0)

  // Aynı filtre bloğu hem masaüstü kenar çubuğunda hem mobil sayfada kullanılır.
  const filterPanel = (
    <div className="space-y-6">
      <Bolum
        baslik="Kategori"
        secenekler={liste.kategoriler}
        secili={secili.kategori ?? ''}
        sec={(s) => updateParams({ kategori: s?.value ?? '' })}
      />
      <Bolum
        baslik="Malzeme"
        secenekler={liste.malzemeler}
        secili={secili.malzeme ?? ''}
        sec={(s) => updateParams({ malzeme: s?.value ?? '' })}
      />
      {/* Trendyol'un renk bilgisinden; "Altın rengi" malzeme değil renktir. */}
      <Bolum
        baslik="Renk"
        secenekler={liste.renkler}
        secili={secili.renk ?? ''}
        sec={(s) => updateParams({ renk: s?.value ?? '' })}
      />
      <Bolum
        baslik="Fiyat"
        secenekler={liste.fiyatlar}
        secili={fiyatSecimi}
        sec={(s) => updateParams({ min_fiyat: s?.min ?? '', max_fiyat: s?.max ?? '' })}
      />
    </div>
  )

  const sayfaAdresi = (n: number) => adres({ ...parametreler, sayfa: n > 1 ? String(n) : '' })
  const SAYFA_KUTUSU =
    'flex h-11 min-w-10 items-center justify-center rounded-[4px] px-2 font-body text-[14px] transition-colors sm:min-w-[44px]'

  return (
    // Faz 36: mobilde ilk ürün satırı ekranın %40'ından sonra başlıyordu
    // (375×812: 48px üst boşluk + 38px başlık + tanıtım + kontroller). Liste
    // sayfasının işi ürün göstermek — mobil başlık sıkılaştırıldı, masaüstü
    // aynı kaldı.
    <div
      ref={kokRef}
      onClickCapture={(e) => {
        basilan.current = (e.target as Element).closest<HTMLElement>('[data-secenek]')?.dataset.secenek ?? null
      }}
      className="max-w-[1400px] mx-auto px-4 lg:px-8 pt-4 pb-12 sm:pt-10 lg:py-14"
    >
      {/* Kırıntı yolu sunucuda üretilip buraya geçirilir: JsonLd bir SUNUCU
          bileşeni (headers() ile nonce okuyor), istemci bileşeninin içinde
          çağrılamaz — ama prop olarak taşınabilir (Faz 11F son). */}
      {ustSerit}

      {/* Sayfa başı — 24 Kas 2026: başlık, tek cümle tanıtım; sayı ve sıralama
          bir alt satırda. Büyük harfli 11 px sayaç ve çift çizgi kalktı. */}
      <div className="mb-4 sm:mb-6">
        <h1 className="font-heading text-[28px] sm:text-[36px] lg:text-[44px] font-medium text-ink leading-tight">
          {title}
        </h1>
        {tanitim && (
          <p className="mt-2 max-w-2xl font-body text-[14px] leading-relaxed text-ink-soft line-clamp-2 sm:line-clamp-none">
            {tanitim}
          </p>
        )}
        {baglantilar && baglantilar.length > 0 && (
          // Telefonda tek satır, yana kayar: altı bağlantı üç satır tutup ilk
          // ürünü aşağı itiyordu (22 Ara 2026).
          <ul
            className="-mx-4 mt-2 flex gap-x-4 gap-y-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}
          >
            {baglantilar.map((b) => (
              <li key={b.href} className="shrink-0 whitespace-nowrap">
                <Link
                  prefetch={false}
                  href={b.href}
                  className="font-body text-[13px] text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
                >
                  {b.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-y border-line py-2.5 sm:mb-6">
        <p className="order-3 w-full font-body text-[13px] text-muted sm:order-1 sm:w-auto" aria-live="polite">
          {bekliyor ? 'Güncelleniyor' : `${total} ürün`}
        </p>

        {/* Mobilde Filtrele ve Sıralama yan yana eşit iki düğme (44px). */}
        <div
          className={`order-1 grid w-full gap-2 sm:order-2 sm:flex sm:w-auto sm:items-center sm:gap-3 ${
            suzgecVar ? 'grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {/* Mobil filtre girişi — masaüstünde kenar çubuğu zaten görünür */}
          {suzgecVar && (
            <button
              onClick={() => setFiltersOpen(true)}
              className="lg:hidden flex h-11 items-center justify-center gap-2 rounded-[4px] border border-line-strong bg-white px-4 font-body text-[14px] font-medium text-ink transition-colors hover:border-ink"
            >
              <SlidersHorizontal size={16} strokeWidth={1.6} aria-hidden />
              Filtrele{activeChips.length > 0 ? ` (${activeChips.length})` : ''}
            </button>
          )}

          {/* 16 px: iOS, 16 px'ten küçük alanlara dokununca sayfayı yakınlaştırır. */}
          <select
            aria-label="Sıralama"
            value={secili.siralama ?? ''}
            onChange={(e) => updateParams({ siralama: e.target.value })}
            className="h-11 w-full rounded-[4px] border border-line-strong bg-white px-3 font-body text-[16px] text-ink transition-colors focus:border-ink focus:outline-none sm:w-auto sm:text-[14px]"
          >
            {SIRALAMA_SECENEKLERI.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Aktif filtreler — listenin üstünde, mobilde de görünür */}
      {activeChips.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.label}
              onClick={() => updateParams(chip.kaldir)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[4px] border border-ink bg-surface-muted px-3 font-body text-[13px] text-ink transition-colors hover:bg-surface"
              aria-label={`${chip.label} filtresini kaldır`}
            >
              {chip.label}
              <X size={14} className="text-ink-soft" aria-hidden />
            </button>
          ))}
          <button
            onClick={() => updateParams(TEMIZ)}
            className="ml-1 flex min-h-[36px] items-center font-body text-[13px] text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
          >
            Temizle
          </button>
        </div>
      )}

      {/* Daraltma çipleri — biçim ve tema (lib/catalog/categories). Telefonda
          tek satır, yana kayar: ürünler aşağı itilmez. */}
      {(liste.cipler.length > 1 || secili.tip) && (
        <div
          className="-mx-4 mb-6 overflow-x-auto px-4 sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: 'none' }}
        >
          <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
            {[{ value: '', label: 'Tümü', adet: 0 }, ...liste.cipler].map((cip) => {
              const secildi = (secili.tip ?? '') === cip.value
              return (
                <button
                  key={cip.value}
                  onClick={() => updateParams({ tip: secildi ? '' : cip.value })}
                  data-secenek={`Tip:${cip.value}`}
                  aria-pressed={secildi}
                  className={`min-h-[44px] whitespace-nowrap rounded-[4px] border px-4 font-body text-[14px] transition-colors ${
                    secildi
                      ? 'border-ink bg-surface-muted font-medium text-ink'
                      : 'border-line-strong text-ink-soft hover:border-ink hover:text-ink'
                  }`}
                >
                  {cip.label}
                  {cip.adet > 0 && <span className="text-[13px] font-normal text-muted"> {cip.adet}</span>}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Mobil süzgeç sayfası — masaüstü kenar çubuğuyla aynı filtreler.
          24 Kas 2026: başlık ve "ürünü göster" düğmesi sabit, yalnız ortası
          kayar (eskiden içerik 13 px taşıyor, düğme kaydırınca kayboluyordu). */}
      {filtersOpen && (
        <div ref={suzgecRef} className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Filtrele">
          <div className="absolute inset-0 bg-ink/50" onClick={suzgeciKapat} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-[10px] bg-bg">
            <div className="flex shrink-0 items-center justify-between border-b border-line py-1.5 pl-5 pr-2">
              <span className="font-body text-[16px] font-medium text-ink">Filtrele</span>
              <button
                onClick={suzgeciKapat}
                className="flex h-11 w-11 items-center justify-center text-ink-soft transition-colors hover:text-ink"
                aria-label="Kapat"
              >
                <X size={22} strokeWidth={1.6} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{filterPanel}</div>
            <div className="shrink-0 border-t border-line px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button
                onClick={suzgeciKapat}
                className="basis flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-ink font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
              >
                {bekliyor ? 'Güncelleniyor' : `${total} ürünü göster`}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-10">
        {/* Sidebar (masaüstü) */}
        {suzgecVar && <aside className="w-52 shrink-0 hidden lg:block">{filterPanel}</aside>}

        {/* Product Grid.
            min-w-0 şart: flex çocuğunun varsayılan min-width:auto'su, içindeki
            en geniş satırın (sayfa numaraları) altına inmesini engelliyordu ve
            ızgara dar ekranda 568px'te sabitlenip viewport dışına taşıyordu. */}
        <div className={`flex-1 min-w-0 transition-opacity ${bekliyor ? 'opacity-60' : ''}`} aria-busy={bekliyor}>
          {cards.length === 0 ? (
            <div className="rounded-[4px] border border-line bg-surface px-6 py-16 text-center">
              <h2 className="font-heading text-[22px] font-medium text-ink">
                Bu seçimlerle eşleşen ürün bulamadık
              </h2>
              <p className="mt-2 font-body text-[14px] text-ink-soft">
                Filtreleri kaldırıp tüm ürünlere göz atabilirsiniz.
              </p>
              <button
                onClick={() => updateParams(TEMIZ)}
                className="basis mt-6 inline-flex min-h-[48px] items-center justify-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
              >
                Filtreleri temizle
              </button>
            </div>
          ) : (
            <>
              {/* Kart adları H3: araya başlık girmezse H1'den H3'e atlanıyordu. */}
              <h2 className="sr-only">Ürünler</h2>
              <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
                {cards.map(({ product, optionCount }, i) => (
                  <div
                    key={product.id}
                    data-reveal
                    style={{ '--reveal-delay': `${(i % 4) * 40}ms` } as React.CSSProperties}
                  >
                    <ProductCardV2
                      product={product}
                      priority={i < 4}
                      optionCount={optionCount}
                    />
                  </div>
                ))}
              </div>

              {/* Sayfalama — Faz 11A: numaralar gerçek <Link> (arama motoru
                  2. sayfadan sonrasını da tarar); önden ısıtma kapalı.
                  24 Kas 2026: önceki/sonraki eklendi, numaralar pencereli;
                  telefonda bulunulan sayfanın komşuları gizlenir, tek satır. */}
              {totalPages > 1 && (
                <nav aria-label="Sayfalar" className="mt-12 flex items-center justify-center gap-1">
                  {currentPage > 1 ? (
                    <Link
                      href={sayfaAdresi(currentPage - 1)}
                      scroll
                      prefetch={false}
                      rel="prev"
                      aria-label="Önceki sayfa"
                      className={`${SAYFA_KUTUSU} text-ink hover:bg-surface-muted`}
                    >
                      <ChevronLeft size={18} strokeWidth={1.6} aria-hidden />
                    </Link>
                  ) : (
                    <span aria-hidden className={`${SAYFA_KUTUSU} text-line-strong`}>
                      <ChevronLeft size={18} strokeWidth={1.6} />
                    </span>
                  )}
                  {sayfaListesi(totalPages, currentPage).map((n, i) =>
                    n === 'bosluk' ? (
                      <span key={`b${i}`} aria-hidden className="flex h-11 w-6 items-center justify-center font-body text-[14px] text-muted">
                        …
                      </span>
                    ) : (
                      <Link
                        key={n}
                        href={sayfaAdresi(n)}
                        scroll
                        prefetch={false}
                        aria-current={n === currentPage ? 'page' : undefined}
                        aria-label={`${n}. sayfa`}
                        className={`${SAYFA_KUTUSU} ${
                          n === currentPage
                            ? 'bg-ink font-medium text-white'
                            : 'text-ink hover:bg-surface-muted'
                        } ${
                          // Telefonda komşular gizli: "‹ 1 … 5 … 12 ›" tek satıra sığar.
                          // Beş sayfaya kadar hepsi yazar ("1 3 4 5" sayfa kayıp sanılıyordu).
                          totalPages > 5 && Math.abs(n - currentPage) === 1 && n !== 1 && n !== totalPages ? 'hidden sm:flex' : ''
                        }`}
                      >
                        {n}
                      </Link>
                    )
                  )}
                  {currentPage < totalPages ? (
                    <Link
                      href={sayfaAdresi(currentPage + 1)}
                      scroll
                      prefetch={false}
                      rel="next"
                      aria-label="Sonraki sayfa"
                      className={`${SAYFA_KUTUSU} text-ink hover:bg-surface-muted`}
                    >
                      <ChevronRight size={18} strokeWidth={1.6} aria-hidden />
                    </Link>
                  ) : (
                    <span aria-hidden className={`${SAYFA_KUTUSU} text-line-strong`}>
                      <ChevronRight size={18} strokeWidth={1.6} />
                    </span>
                  )}
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
