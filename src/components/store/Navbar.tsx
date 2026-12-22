'use client'

import Link from 'next/link'
import { MARKA_ALT_SATIR_BUYUK } from '@/lib/metin/marka'
import { useSepetPaneli } from '@/hooks/useSepetPaneli'
import { kaydirmaKilidi } from '@/lib/ui/kaydirmaKilidi'
import { useKatmanKlavyesi } from '@/hooks/useKatmanKlavyesi'
import { useLinkStatus } from 'next/link'
import { useState, useEffect, useRef, useCallback } from 'react'
import { useOturumVar } from '@/hooks/useOturumVar'
import { Search, Heart, User, ShoppingBag, Menu, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCart } from '@/hooks/useCart'
import { useWishlist } from '@/hooks/useWishlist'
import CartDrawer from './CartDrawer'
import KatmanBaglantisi from './KatmanBaglantisi'
import SearchModal from './SearchModal'
import DuyuruSeridi from './DuyuruSeridi'
import { MENU_LINKS } from '@/lib/catalog/categories'
import { FREE_SHIPPING_EMPHASIS, FREE_SHIPPING_LABEL } from '@/lib/shipping'
import { WHATSAPP_URL } from '@/lib/contact'
import { useVitrinIndirimi } from './KampanyaContext'
import { seritKampanyaMesaji } from '@/lib/campaigns/kampanyaVitrini'

// Menü tek kaynaktan gelir: src/lib/catalog/categories.ts (7 kategori + Blog)
const navLinks = MENU_LINKS

/**
 * Logo tıklamasının "hiçbir şey olmadı" hissini bitiren geri bildirim (Faz 9B).
 * Anasayfa dinamik olduğu ve loading.js bulunmadığı için geçiş, sunucudan RSC
 * yanıtı gelene dek ekranda görünmez; useLinkStatus o aralıkta işareti verir.
 * Salt görsel: yalnız opacity, reduced-motion'da da güvenli.
 */
function LogoPending() {
  const { pending } = useLinkStatus()
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-0 bg-bg/45 motion-safe:transition-opacity motion-safe:duration-200',
        pending ? 'opacity-100' : 'opacity-0'
      )}
    />
  )
}

interface NavbarProps {
  bannerText?: string | null
  bannerColor?: string | null
  /** İlk sipariş kuponu satırı — yalnız otomatik kampanya YOKKEN dolu gelir. */
  ilkSiparisSeridi?: string | null
  /** Faz 12: mobil menüde koleksiyon bağlantıları (layout verisinden). */
  koleksiyonlar?: { slug: string; name: string }[]
}

/**
 * Header v2 (Faz 8B) — iki katlı klasik düzen.
 * Üst sıra: ortada büyük marka yazısı, sağda ikonlar. Alt sıra: ortalanmış
 * kategori navigasyonu. Aşağı inince iki sıra tek kompakt sıraya yoğuşur
 * (üst sıra kapanır; nav sırasının soluna küçük logo, sağına ikonlar
 * opacity/transform ile girer). Histerezis: 140px'te yoğuşur, 40px'te açılır —
 * eşik çevresinde titremez. prefers-reduced-motion'da geçişler kapalı
 * (motion-safe). Mobil tek sıra: hamburger · logo · arama+sepet.
 */
export default function Navbar({ bannerText, bannerColor, ilkSiparisSeridi, koleksiyonlar = [] }: NavbarProps) {
  // 14 Kas 2026: sayfa önbellekten geldiği için oturum tarayıcıda okunur.
  const isLoggedIn = useOturumVar()
  // Kasım 2026: tüm ürünlerde geçerli koşulsuz indirim yürürlükteyse şeridin
  // ilk mesajı o olur (oran + tarih aralığı). Kaynak, kartlarda üstü çizili
  // fiyatı basan bağlamın ta kendisi — şerit ile fiyat çelişemez.
  const kampanyaMesaji = seritKampanyaMesaji(useVitrinIndirimi())
  const [condensed, setCondensed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  // Faz 11B: mobil üst bant kaydırınca tek satıra iner. Duyuru şeridinin
  // GERÇEK yüksekliği ölçülür (390px'de metin iki satıra sarıyor, sabit sayı
  // yanlış olurdu) ve başlık o kadar yukarı ÖTELENİR.
  //
  // Neden transform: sticky başlığın akıştaki kutusu aynı kalır, dolayısıyla
  // altındaki içerik ZIPLAMAZ (CLS 0). Yükseklik animasyonu ya da şeridi
  // DOM'dan çıkarmak, sayfanın tamamını yukarı çeker — ölçülen sorun buydu.
  const seritRef = useRef<HTMLDivElement>(null)
  const [seritYuksekligi, setSeritYuksekligi] = useState(0)
  // 24 Kas 2026 tasarım denetimi (masaüstü): yoğuşunca büyük marka sırası
  // DOM'dan çıkarılıyordu; yapışkan başlık 157 → 80 px'e iniyor, sayfanın
  // tamamı 76 px yukarı sıçrıyordu. Artık mobildeki yöntemin aynısı: sıra
  // yerinde kalır, kabuk o kadar yukarı ÖTELENİR (yükseklik değişmez, CLS 0).
  const markaRef = useRef<HTMLDivElement>(null)
  const [markaYuksekligi, setMarkaYuksekligi] = useState(0)
  // Denetim (Faz 11B): menü Escape ile kapanmıyordu, odak menüye taşınmıyor
  // ve Tab arkadaki sayfaya kaçıp sayfayı klavyeyle kaydırıyordu.
  const menuRef = useRef<HTMLDivElement>(null)
  // Faz 11A: sepet paneli durumu ORTAK store'a taşındı; ürün sayfası ve
  // kartlar da paneli açabilsin diye (eskiden yalnız Navbar açabiliyordu).
  const cartOpen = useSepetPaneli((s) => s.acik)
  const setCartOpen = (v: boolean) =>
    v ? useSepetPaneli.getState().ac() : useSepetPaneli.getState().kapat()
  const [searchOpen, setSearchOpen] = useState(false)
  // Hidrasyon (8 Kas 2026): s.totalItems() içeride get() ile CANLI sepeti
  // okuyor, zustand'ın ilk çizim için verdiği boş sepeti atlıyordu. Sepetinde
  // ürün olan ziyaretçide rozet ilk çizimde sunucu HTML'inden farklı çıkıyor,
  // React her açılışta sayfanın tamamını tarayıcıda baştan kuruyordu (#418).
  // Adet artık seçicinin verdiği durumdan sayılır: ilk çizim sunucuyla aynı,
  // gerçek adet hemen ardından gelir.
  const totalItems = useCart((s) => s.items.reduce((sum, i) => sum + i.quantity, 0))
  const wishlistCount = useWishlist((s) => s.items.length)

  const menuyuKapat = useCallback(() => setMobileOpen(false), [])
  useKatmanKlavyesi(mobileOpen, menuyuKapat, menuRef)

  useEffect(() => {
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const y = window.scrollY
        setCondensed((c) => (c ? y > 40 : y > 140))
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  // Duyuru şeridi yüksekliği: metin uzunluğu ve ekran genişliğiyle değişir.
  useEffect(() => {
    const el = seritRef.current
    if (!el) return
    const marka = markaRef.current
    const olc = () => {
      setSeritYuksekligi(el.getBoundingClientRect().height)
      // Mobilde bu sıra gizli (yükseklik 0) — tek formül iki ekrana da uyar.
      setMarkaYuksekligi(marka ? marka.getBoundingClientRect().height : 0)
    }
    olc()
    const go = new ResizeObserver(olc)
    go.observe(el)
    if (marka) go.observe(marka)
    return () => go.disconnect()
  }, [])

  // Açık katman işareti — PDP'deki yapışkan çubuk ve WhatsApp düğmesi okur.
  useEffect(() => {
    const open = mobileOpen || cartOpen || searchOpen
    if (open) document.body.dataset.overlay = 'open'
    else delete document.body.dataset.overlay
    // Faz 11B: mobil menü tam ekran kaplıyor; altındaki sayfanın kaymaya
    // devam etmesi menüyü "yarı açık" gösteriyordu. Kilit ortak yardımcıdan
    // geliyor — body'ye tek başına konan kilit bu sitede İŞLEMİYOR
    // (lib/ui/kaydirmaKilidi.ts'teki ölçüme bakınız).
    const birak = kaydirmaKilidi(mobileOpen)
    return () => {
      delete document.body.dataset.overlay
      birak()
    }
  }, [mobileOpen, cartOpen, searchOpen])

  const ikonlar = (
    <div className="flex items-center gap-4">
      {/* Denetim (Faz 11D): dokunma hedefi ikon boyutuydu (18×18). 44×44'e
          tamamlandı; negatif marj görsel yerleşimi korur. */}
      <button className="-m-3 flex h-11 w-11 items-center justify-center text-ink-soft hover:text-accent-deep transition-colors" aria-label="Ara" onClick={() => setSearchOpen(true)}>
        <Search size={18} strokeWidth={1.6} />
      </button>
      <Link prefetch={false} href="/favorilerim" className="hidden sm:block relative text-ink-soft hover:text-accent-deep transition-colors" aria-label="Favoriler">
        <Heart size={18} strokeWidth={1.6} />
        {wishlistCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 w-4.5 h-4.5 min-w-[18px] min-h-[18px] bg-ink text-bg text-[11px] rounded-full flex items-center justify-center font-body font-medium">
            {wishlistCount}
          </span>
        )}
      </Link>
      <Link prefetch={false} href={isLoggedIn ? '/hesabim' : '/giris'} className="hidden sm:block text-ink-soft hover:text-accent-deep transition-colors" aria-label="Hesap">
        <User size={18} strokeWidth={1.6} />
      </Link>
      {/* Faz 36: rozet 44px'lik dokunma kutusuna göre konumlanıyordu; kutu
          -m-3 ile ikonun 12px dışına taştığı için rozet 375px ekranda sağ
          kenardan kesiliyordu. Artık ikonun kendisine tutunuyor. */}
      <button className="-m-3 flex h-11 w-11 items-center justify-center text-ink-soft hover:text-accent-deep transition-colors" aria-label={totalItems > 0 ? `Sepet, ${totalItems} ürün` : 'Sepet'} onClick={() => setCartOpen(true)}>
        <span className="relative">
          <ShoppingBag size={18} strokeWidth={1.6} />
          {totalItems > 0 && (
            <span
              key={totalItems}
              aria-hidden
              className="animate-cart-pulse absolute -top-2 -right-2.5 min-w-[18px] min-h-[18px] px-1 bg-ink text-bg text-[11px] rounded-full flex items-center justify-center font-body font-medium"
            >
              {totalItems}
            </span>
          )}
        </span>
      </button>
    </div>
  )

  return (
    // ÖTELEME <header>'ın KENDİSİNE UYGULANMAZ. Denetimde ölçüldü: transform'lu
    // bir ata, içindeki `position: fixed` ögelerin kapsayıcı bloğu olur —
    // sepet paneli 390×844 yerine başlığın kutusuna (390×102) hapsoluyor,
    // kapatma düğmesi ekran dışında kalıyor ve panelin ortasına dokunmak
    // arkadaki sayfayı açıyordu. Öteleme içerideki kabuğa taşındı; paneller
    // ve tam ekran menü başlığın doğrudan çocuğu olarak transform'suz kalıyor.
    //
    // pointer-events: başlık kutusu 103px yer kaplamayı sürdürüyor ama üst
    // 46px'i yoğuşunca boş kalıyor; orada tıklamaları yutmasın diye başlık
    // geçirgen, kabuk ve paneller tıklanabilir.
    <header className="pointer-events-none sticky top-0 z-50 w-full">
      <div
        className="pointer-events-auto border-b border-line bg-bg motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,0.61,0.36,1)]"
        style={
          condensed && seritYuksekligi > 0 && !mobileOpen
            ? { transform: `translateY(-${Math.round(seritYuksekligi + markaYuksekligi)}px)` }
            : undefined
        }
      >
      {/* Duyuru şeridi */}
      <div ref={seritRef} className="text-center py-2 px-4" style={{ backgroundColor: bannerColor || '#2A1E1E' }}>
        {/* Öncelik: panelden tanımlı banner kampanyası > ilk sipariş kuponu
            duyurusu > varsayılan satır. Kupon duyurusu YALNIZ otomatik bir
            vitrin kampanyası yokken dolu gelir (bkz. ilkSiparisKuponu.ts) —
            "sepette %30" ile "kodla %10" yan yana çıkmaz. Kargo vaadi tek
            kaynaktan (lib/shipping.ts) gelmeye devam ediyor.
            Faz 36: mobilde mesajlar tek satırda sırayla (DuyuruSeridi). */}
        <DuyuruSeridi
          metin={
            bannerText ||
            (kampanyaMesaji
              ? `${kampanyaMesaji} • ${FREE_SHIPPING_EMPHASIS}`
              : ilkSiparisSeridi
              ? `${FREE_SHIPPING_LABEL} • ${ilkSiparisSeridi}`
              /* "Premium Çelik Takılar" idi (5 Eyl 2026): katalogda kaplama
                 pirinç ürünler de var, her sayfanın tepesinde tüm ürünlere
                 "çelik" demek yanlış beyan. Yerine her ürün için DOĞRU olan
                 iki vaat yazıyor. */
              : `${FREE_SHIPPING_EMPHASIS} • Hediye kutusunda gönderilir`)
          }
          /* Kasım 2026: varsayılan koyu zeminde koyu altın yazı 2,9:1
             kontrastla okunmuyordu (ölçüldü) — şerit kampanyayı ve ücretsiz
             kargoyu taşıyor, görünmesi gerekiyor. Açık altın ~9:1. Panelden
             özel zemin rengi seçilmişse dokunulmaz. */
          className={bannerColor ? undefined : 'text-[#E9D3A3]'}
        />
      </div>

      {/* ── Mobil tek sıra ── */}
      <div className="lg:hidden max-w-[1400px] mx-auto px-4">
        <div className="grid min-h-14 grid-cols-[1fr_auto_1fr] items-center">
          {/* Dokunma hedefi 30×30'du (ölçüldü) — 44'e tamamlandı, negatif
              margin ile görsel hizalama bozulmuyor. */}
          <button
            className="-ml-2.5 flex h-11 w-11 items-center justify-center justify-self-start text-ink"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Menü"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={22} strokeWidth={1.6} /> : <Menu size={22} strokeWidth={1.6} />}
          </button>
          {/* Tıklama alanı yazının kutusundan geniş: py/px ile 44px'e tamamlanır
              (negatif margin görsel yerleşimi bozmaz). */}
          <Link
            prefetch={false}
            href="/"
            aria-label="NB Steelora, ana sayfa"
            className="relative justify-self-center text-center flex flex-col justify-center min-h-[44px] px-4 -mx-4 py-1"
          >
            <span className="font-heading text-[19px] font-light tracking-[0.16em] text-ink block leading-none">
              NB STEELORA
            </span>
            <span className="mt-[3px] block whitespace-nowrap font-body text-[8.5px] tracking-[0.2em] text-accent-deep">
              {MARKA_ALT_SATIR_BUYUK}
            </span>
            <LogoPending />
          </Link>
          <div className="justify-self-end">{ikonlar}</div>
        </div>
      </div>

      {/* ── Masaüstü üst sıra: ortada büyük marka — yoğuşunca kapanır ── */}
      <div ref={markaRef} className="hidden lg:block" inert={condensed} aria-hidden={condensed}>
        <div className="max-w-[1400px] mx-auto px-8 grid grid-cols-3 items-center h-[76px]">
          <div />
          <Link
            prefetch={false}
            href="/"
            aria-label="NB Steelora, ana sayfa"
            className="relative justify-self-center text-center px-6 -mx-6 py-3 -my-1 motion-safe:transition-opacity motion-safe:duration-300"
          >
            <span className="font-heading text-[27px] font-light tracking-[0.2em] text-ink block leading-none">
              NB STEELORA
            </span>
            <span className="mt-1.5 block whitespace-nowrap font-body text-[10px] tracking-[0.34em] text-accent-deep">
              {MARKA_ALT_SATIR_BUYUK}
            </span>
            <LogoPending />
          </Link>
          <div className="justify-self-end">{ikonlar}</div>
        </div>
      </div>

      {/* ── Masaüstü nav sırası — yoğuşunca kompakt tek sıra olur ── */}
      <nav
        className={cn(
          'hidden lg:block border-t border-line/60',
          condensed && 'border-t-0'
        )}
        aria-label="Kategoriler"
      >
        <div className="max-w-[1400px] mx-auto px-8 grid grid-cols-[1fr_auto_1fr] items-center h-12">
          {/* Küçük logo — yalnız kompakt hâlde görünür.
              Faz 9B: tıklama alanı yazı kutusuyla sınırlıydı (137×24) ve satırın
              tam soluna kaçtığı için ıskalanıyordu; artık dikeyde satırın tamamını
              (44px+) ve sağa doğru bir miktar boşluğu kapsıyor. */}
          <Link
            prefetch={false}
            href="/"
            aria-hidden={!condensed}
            aria-label="NB Steelora, ana sayfa"
            tabIndex={condensed ? 0 : -1}
            className={cn(
              'relative justify-self-start self-stretch flex items-center pr-8 pl-1 -ml-1',
              'font-heading text-[16px] font-light tracking-[0.16em] text-ink whitespace-nowrap',
              'motion-safe:transition-all motion-safe:duration-300',
              condensed ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2 pointer-events-none'
            )}
          >
            NB STEELORA
            <LogoPending />
          </Link>

          <div className="flex items-center justify-center gap-7">
            {navLinks.map((link) => (
              <Link
                prefetch={false}
                key={link.href}
                href={link.href}
                className="nav-cizgi text-[13px] uppercase tracking-[0.1em] font-body text-ink hover:text-accent-deep pb-0.5 transition-colors whitespace-nowrap"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* İkonlar — yalnız kompakt hâlde bu sırada görünür */}
          {/* Denetim: aria-hidden + opacity-0 idi ama içindeki 4 düğme Tab
              sırasında kalıyordu — klavye 4 basış boyunca görünmez ögelerde
              geziyordu. inert odağı da kapatır. */}
          <div
            aria-hidden={!condensed}
            inert={!condensed}
            className={cn(
              'justify-self-end',
              'motion-safe:transition-all motion-safe:duration-300',
              condensed ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2 pointer-events-none'
            )}
          >
            {ikonlar}
          </div>
        </div>
      </nav>

      </div>
      {/* ↑ öteleyen kabuk burada biter; aşağıdaki katmanlar transform'un
          DIŞINDA kalır, böylece ekranın tamamını kaplayabilirler. */}

      {/* ── Mobil menü — TAM EKRAN (Faz 11B) ──
          Eskiden başlığın altına açılan bir şeritti: altındaki sayfa görünmeye
          devam ediyor, menü yarı açık bir çekmece gibi duruyordu. Artık
          ekranın tamamını kaplıyor ve arka plan kaydırması kilitli. */}
      {mobileOpen && (
        <div
          ref={menuRef}
          className="pointer-events-auto fixed inset-0 z-50 flex flex-col bg-bg lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menü"
        >
          {/* Kendi başlık satırı: kapatma düğmesi hep aynı yerde */}
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
            <span className="font-heading text-[17px] font-light tracking-[0.16em] text-ink">
              NB STEELORA
            </span>
            <button
              onClick={menuyuKapat}
              aria-label="Menüyü kapat"
              className="-mr-2 flex h-11 w-11 items-center justify-center text-ink"
            >
              <X size={22} strokeWidth={1.6} />
            </button>
          </div>

          {/* Faz 12: menünün yarısı boştu — yalnız 8 satır. Üste iki ana giriş
              (Tüm Ürünler, Yeni Gelenler), altta koleksiyonlar eklendi; blog
              koleksiyonların ardına alındı. Görsel yok: menü hızlı açılmalı. */}
          <nav className="flex-1 overflow-y-auto px-5 py-5" aria-label="Menü">
            {/* 22 Ara 2026: sepeti dolu ziyaretçinin menüde sepete dönen yolu yoktu. */}
            {totalItems > 0 && (
              <KatmanBaglantisi
                kapat={menuyuKapat}
                href="/sepet"
                className="flex min-h-[52px] items-center justify-between border-b border-line font-heading text-[19px] lining-nums text-ink transition-colors hover:text-accent-deep"
              >
                Sepetiniz ({totalItems}) <span aria-hidden className="font-body text-[12px] text-muted">→</span>
              </KatmanBaglantisi>
            )}
            <KatmanBaglantisi
              kapat={menuyuKapat}
              href="/urunler"
              className="flex min-h-[52px] items-center justify-between border-b border-line font-heading text-[19px] text-ink transition-colors hover:text-accent-deep"
            >
              Tüm Ürünler <span aria-hidden className="font-body text-[12px] text-muted">→</span>
            </KatmanBaglantisi>
            <KatmanBaglantisi
              kapat={menuyuKapat}
              href="/urunler?siralama=yeni"
              className="flex min-h-[52px] items-center justify-between border-b border-line font-heading text-[19px] text-ink transition-colors hover:text-accent-deep"
            >
              Yeni Gelenler <span aria-hidden className="font-body text-[12px] text-muted">→</span>
            </KatmanBaglantisi>

            <p className="eyebrow mt-6 mb-1">Kategoriler</p>
            {navLinks
              .filter((l) => l.href !== '/blog')
              .map((link) => (
                <KatmanBaglantisi
                  kapat={menuyuKapat}
                  key={link.href}
                  href={link.href}
                  className="flex min-h-[48px] items-center border-b border-line/60 font-body text-[16px] font-medium text-ink transition-colors hover:text-accent-deep"
                >
                  {link.label}
                </KatmanBaglantisi>
              ))}

            {koleksiyonlar.length > 0 && (
              <>
                <p className="eyebrow mt-6 mb-1">Koleksiyonlar</p>
                {koleksiyonlar.map((k) => (
                  <KatmanBaglantisi
                    kapat={menuyuKapat}
                    key={k.slug}
                    href={`/koleksiyon/${k.slug}`}
                    className="flex min-h-[48px] items-center border-b border-line/60 font-body text-[16px] text-ink transition-colors hover:text-accent-deep"
                  >
                    {k.name}
                  </KatmanBaglantisi>
                ))}
              </>
            )}

            {/* 24 Kas 2026 tasarım denetimi: menüde yardım yolu yoktu — kargo,
                iade, takip ve iletişim yalnız sayfanın en altındaydı; müşteri
                panelinde "nereden sorarım" en sık takılan yerdi. */}
            <p className="eyebrow mt-6 mb-1">Yardım</p>
            {[
              { href: '/kargo-takip', ad: 'Kargo Takip' },
              { href: '/kargo-ve-iade', ad: 'Kargo, İade ve Değişim' },
              { href: '/sss', ad: 'Sık Sorulan Sorular' },
              { href: '/blog', ad: 'Takı Rehberi' },
              { href: '/iletisim', ad: 'İletişim' },
            ].map((y) => (
              <KatmanBaglantisi
                kapat={menuyuKapat}
                key={y.href}
                href={y.href}
                className="flex min-h-[48px] items-center border-b border-line/60 font-body text-[16px] text-ink transition-colors hover:text-accent-deep"
              >
                {y.ad}
              </KatmanBaglantisi>
            ))}
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[48px] items-center border-b border-line/60 font-body text-[16px] text-ink transition-colors hover:text-accent-deep"
            >
              WhatsApp&apos;tan yazın
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-6 border-t border-line px-5 py-4">
            <KatmanBaglantisi
              kapat={menuyuKapat}
              href="/favorilerim"
              className="flex min-h-[44px] items-center gap-2 font-body text-[14px] text-ink transition-colors hover:text-accent-deep"
            >
              <Heart size={18} strokeWidth={1.6} /> Favorilerim
            </KatmanBaglantisi>
            <KatmanBaglantisi
              kapat={menuyuKapat}
              href={isLoggedIn ? '/hesabim' : '/giris'}
              className="flex min-h-[44px] items-center gap-2 font-body text-[14px] text-ink transition-colors hover:text-accent-deep"
            >
              <User size={18} strokeWidth={1.6} /> {isLoggedIn ? 'Hesabım' : 'Giriş yap'}
            </KatmanBaglantisi>
          </div>
        </div>
      )}

      <div className="pointer-events-auto">
        <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
        <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      </div>
    </header>
  )
}
