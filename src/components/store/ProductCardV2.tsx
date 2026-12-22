'use client'

import Image from 'next/image'
import { ArrowRight, Check, ShoppingBag, Star } from 'lucide-react'
import { useOturumVar } from '@/hooks/useOturumVar'
import { useSepetPaneli } from '@/hooks/useSepetPaneli'
import { kisaTarihAraligi } from '@/lib/campaigns/kampanyaVitrini'
import { urunKampanyasi, uyeFiyati, vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ViewTransition, useState } from 'react'
import { formatPrice } from '@/lib/utils'
import { resolveBadge } from '@/lib/catalog/badge'
import { materialShort } from '@/lib/catalog/material'
import { secenekGerekir } from '@/lib/catalog/secenek'
import { adSatiri, kartAdi } from '@/lib/catalog/variants'
import { odakGenisligi } from '@/lib/gorsel/vitrinOdagi'
import EskiFiyat from './EskiFiyat'
import ProductImage from './ProductImage'
import YapayZekaNotu from './YapayZekaNotu'
import { IMAGE_QUALITY, isRemoteMedia, trendyolCdnMi, trendyolYukleyici } from '@/lib/images'
import { useCart } from '@/hooks/useCart'
import type { Product } from '@/types'
import { useVitrinIndirimi } from '@/components/store/KampanyaContext'
import { useOdakBul, useYapayZekaMi } from '@/components/store/GorselContext'

/**
 * Ürün kartı v2 (Faz 8B, "Sessiz Atölye").
 *
 * 4:5 dikey oran + object-cover: 20 örnekle yapılan kırpım testinde tüm
 * kaynaklar 2:3 dikey ve ürün merkezde — kırpım kompozisyonu bozmuyor,
 * saten zemin kadrajı dolduruyor. Kartta yıldız/puan YOK (PDP'de kalır);
 * tek rozet mevcut öncelik kuralıyla (Son 1 adet > elle rozet > Yeni).
 * Şimdilik yalnız anasayfada — liste/PDP sonraki dalgada geçer.
 */
interface ProductCardV2Props {
  product: Product
  priority?: boolean
  /** Verilmezse ürünün kendi `option_count` bilgisi kullanılır. */
  optionCount?: number
  /**
   * Faz 12: paylaşılan geçiş adı. Aynı ürün bir sayfada iki kez basılıyorsa
   * (ana sayfada Öne Çıkanlar + Yeni Gelenler) ad çakışır ve tarayıcı geçişi
   * iptal eder; ikinci yüzey `morph={false}` verir.
   */
  morph?: boolean
}

const ADDED_FEEDBACK_MS = 1200

export default function ProductCardV2({
  product,
  priority = false,
  optionCount = product.option_count ?? 0,
  morph = true,
}: ProductCardV2Props) {
  const images = (product.display_images as string[] | null) ?? []
  const primaryImage = images[0] ?? (product as any).trendyol_images?.[0] ?? null
  // Kaynağında ölü (403/404) hover görseli, üzerine gelindiğinde ana görselin
  // yerine boş kutu bırakıyordu — yüklenemeyen hover görseli devre dışı kalır
  // ve kart tek görselle çalışmayı sürdürür (Faz 9B).
  const [hoverFailed, setHoverFailed] = useState(false)
  // Faz 12 (Lighthouse mobil ölçümü): hover görseli kart ekrana girer girmez
  // iniyordu — telefonda hover yok, o indirme tamamen boşa; ana sayfada
  // 8 kart × ~100-210 KB. Artık yalnız imleç karta İLK geldiğinde bağlanır.
  const [hoverHazir, setHoverHazir] = useState(false)
  const [hoverIndi, setHoverIndi] = useState(false)
  const hoverImage = hoverFailed || !hoverHazir ? null : images[1] ?? null
  const hoverVar = !hoverFailed && Boolean(images[1])
  // ─── KART GÖRÜNÜNCE DEĞİL, İMLEÇ/PARMAK GELİNCE ISITILIR (12 Kas 2026) ───
  // Next, görünür alana giren her bağlantının sayfasını arka planda ister.
  // Vitrin her istekte sunucuda kurulduğu için bu, kimsenin açmadığı ürün
  // sayfaları için tam sayfa kurulumu demekti (lib/analytics/server.ts:
  // "6 dakikada 68 ürün sayfası"). Site 12 Kas'ta Vercel'in ücretsiz aylık
  // sunucu süresine taşındı (ayda 4 saat); ızgaradaki her kart birkaç yüz
  // ms yiyordu. Hız korunuyor: imleç ya da parmak karta değdiği an sayfa
  // ısıtılır — tıklamadan önce.
  const router = useRouter()
  const urunAdresi = `/urun/${product.slug}`
  const onPointerEnter = () => {
    router.prefetch(urunAdresi)
    if (hoverHazir || !hoverVar) return
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return
    setHoverHazir(true)
  }

  // Fotoğraf takıya yakınlaştırılır (lib/gorsel/vitrinOdagi; panelden kapatılabilir).
  const odak = useOdakBul()(primaryImage)
  const yapayZekaMi = useYapayZekaMi()
  const g = odakGenisligi(odak)
  const boyutlar = `(max-width: 640px) ${Math.round(50 * g)}vw, (max-width: 1024px) ${Math.round(33 * g)}vw, ${Math.round(340 * g)}px`
  const ad = kartAdi(product.display_title, optionCount)

  const addItem = useCart((s) => s.addItem)
  const [added, setAdded] = useState(false)
  const outOfStock = product.trendyol_stock === 0
  // 24 Kas 2026 tasarım denetimi: "Son 1 adet" rozeti seçenekli kartta
  // basılmaz — rozet yalnız kapak seçeneğin stoğunu anlatıyordu, "+8 seçenek"
  // ile yan yana çelişkili ve baskı gibi okunuyordu (üstelik iki rozet dar
  // kartta üst üste biniyordu). Ürün sayfasında seçili seçenek için görünür.
  const hamRozet = resolveBadge(product as any)
  const badge = optionCount > 0 && hamRozet?.tone === 'urgent' ? null : hamRozet
  const malzeme = materialShort((product as any).material_type, product.trendyol_category)
  // Aktif otomatik kampanya varsa kartta üstü çizili fiyat + oran rozeti
  // gösterilir; tutar yine sepette tek motordan hesaplanır (Faz 15).
  const vitrinKampanyasi = useVitrinIndirimi()
  const panelAc = useSepetPaneli((s) => s.ac)
  const listeFiyati = Number((product as any).override_price ?? product.display_price) || 0
  const kampanya = urunKampanyasi(vitrinKampanyasi, product, listeFiyati)
  // Koşullu kampanyada (min sepet, kategori kapsamı, X al Y öde…) kartta
  // indirimli fiyat GÖSTERİLMEZ: müşteri tek ürün alırken o fiyata ulaşamaz.
  // Yerine koşulu anlatan küçük bir rozet basılır (Faz 17).
  // Faz 11A: hesap tek kaynaktan (lib/campaigns/vitrinFiyat.ts). Aynı formül
  // burada ve ürün sayfasında ayrı ayrı yazılıydı, kalan yüzeylerde hiç yoktu.
  const fiyat = vitrinFiyati(listeFiyati, kampanya)
  const kampanyaliFiyat = fiyat.indirimliMi ? fiyat.gosterilen : null
  // 22 Ara 2026: satır "%25" diyordu, müşterinin cebinden çıkacak tutarı
  // söylemiyordu. Üyenin kendisine "üyelere" denmez; indirimi sepette uygulanır.
  const uyeTutari = uyeFiyati(listeFiyati, kampanya)
  const teklifTarihi = kisaTarihAraligi(kampanya?.baslangic ?? null, kampanya?.bitis ?? null)
  const oturum = useOturumVar()
  // Koşullu teklif: tutar tek satırda; 360 px telefonda kart 158 px, satır 163 px
  // olduğu için harf aralığı orada 0,24 px daralır.
  const teklif =
    uyeTutari == null
      ? fiyat.rozet
      : oturum
        ? null
        : `${kampanya!.uyeTeklifi!.ilkSiparis ? 'Üyelere ilk siparişte' : 'Üyelere'} ${formatPrice(uyeTutari)}`

  // 22 Ara 2026: 286 kartın 46'sı seçenekli. Düğme sormadan kapaktaki seçeneği
  // ekliyordu: yüzükte 7 numara, harf kolyede S. Böyle kartta ürün sayfasının
  // seçenek bölümünü açar.
  const secenekli = optionCount > 0 || secenekGerekir(product as Product & { variant_label?: string | null })

  const handleQuickAdd = () => {
    if (outOfStock || added) return
    if (secenekli) {
      router.push(`${urunAdresi}#beden-secimi`)
      return
    }
    addItem(product, 1, 'kart')
    setAdded(true)
    // Faz 11A: karttan eklemede de sepet paneli açılır.
    panelAc()
    setTimeout(() => setAdded(false), ADDED_FEEDBACK_MS)
  }

  const eylem = outOfStock ? 'Tükendi' : secenekli ? 'Seçenekleri görün' : added ? 'Sepete eklendi' : 'Sepete ekle'
  // Aynı sayfada onlarca "Sepete ekle" var; hangi ürün olduğu düğmenin adında (22 Ara 2026).
  const dugmeAdi = `${eylem}: ${ad}`

  return (
    /*
     * 22 Ara 2026: kartın tamamı bağlantıydı, düğmeler bağlantının İÇİNDEYDİ
     * (geçersiz HTML; bağlantının adı "Mektup Tüy Kolye Sepete ekle Mektup…"
     * okunuyordu). Bağlantı artık yalnız ad; `after:` katmanı onu bütün karta yayar.
     */
    <div className="group relative flex h-full flex-col" onPointerEnter={onPointerEnter}>
      {/* Faz 12: paylaşılan öğe geçişi — kart görseli ürün sayfasındaki
          galeriye AKARAK büyür (aynı `name`, ProductImageGallery). Tarayıcı
          desteklemiyorsa ya da hareket azaltma açıksa normal geçiş. */}
      <ViewTransition name={morph ? `urun-${product.id}` : undefined} share="morph" default="none">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[4px] bg-surface-muted">
        {primaryImage && (
          <ProductImage
            src={primaryImage}
            alt={ad}
            // Faz 12: boyutu next/image `sizes`'tan seçer (ProductImage → trendyolYukleyici).
            sizes={boyutlar}
            enBoy={680}
            // Önizleme CSS zemini olduğu için tembel inmez: 99 kartlık seçki
            // açılışta 99 küçük görsel istiyordu. Yalnız ilk ekrandaki kartlarda.
            bulanik={priority}
            odak={odak}
            priority={priority}
            className={`object-cover transition-all duration-700 ${
              hoverImage && hoverIndi ? 'group-hover:opacity-0' : 'group-hover:scale-[1.04]'
            }`}
          />
        )}

        {hoverImage && (
          <Image
            src={hoverImage}
            loader={trendyolCdnMi(hoverImage) ? trendyolYukleyici : undefined}
            unoptimized={trendyolCdnMi(hoverImage) ? false : isRemoteMedia(hoverImage)}
            alt=""
            aria-hidden
            fill
            sizes="(max-width: 640px) 50vw, 340px"
            quality={IMAGE_QUALITY}
            className={`object-cover transition-opacity duration-700 ${hoverIndi ? 'opacity-0 group-hover:opacity-100' : 'opacity-0'}`}
            onLoad={() => setHoverIndi(true)}
            onError={() => setHoverFailed(true)}
          />
        )}
        {yapayZekaMi(primaryImage) ? (
          <YapayZekaNotu className="absolute bottom-2 left-2 right-12" />
        ) : (
          hoverImage &&
          hoverIndi &&
          yapayZekaMi(hoverImage) && (
            <YapayZekaNotu className="absolute bottom-12 left-2 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          )
        )}

        {/* Tek rozet — mevcut öncelik kuralı. Seçenek sayısı görselin üstünden
            adın altına alındı (24 Kas 2026): fotoğrafta tek etiket kalır. */}
        {badge && !outOfStock && (
          <span className="absolute left-2 top-2 rounded-[2px] bg-bg/95 px-2 py-1 font-body text-[11px] font-semibold uppercase leading-none tracking-[0.08em] text-ink">
            {badge.label}
          </span>
        )}

        {outOfStock && (
          <span className="absolute left-2 top-2 rounded-[2px] bg-ink px-2 py-1 font-body text-[11px] font-semibold uppercase leading-none tracking-[0.08em] text-bg">
            Tükendi
          </span>
        )}

        {/* ── Hızlı ekleme ──
            Faz 11B: mobilde kartın altında KALICI siyah bant vardı; sekiz
            kartlık ızgarada sekiz siyah çubuk, ürünün kendisinden çok yer
            kaplıyordu. Bant kaldırıldı ama SATIŞ KANALI DURUYOR: ilk gerçek
            müşteri dört eklemenin üçünü kart üzerinden yaptı.

            Dokunmatik ekran: köşede küçük çanta düğmesi (44×44 dokunma hedefi,
            görsel daire 36 px). İmleçli geniş ekran: üzerine gelince alttan
            çıkan bant. 22 Ara 2026: tablette bant görünmüyor ama basılıyordu;
            fotoğrafın altına dokunan müşteri farkında olmadan sepete ekliyordu. */}
        {!outOfStock && (
          <>
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={dugmeAdi}
              className="absolute bottom-1 right-1 z-[1] flex h-11 w-11 items-center justify-center sm:[@media(hover:hover)]:hidden"
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition-colors ${
                  added ? 'bg-accent-deep text-white' : 'bg-bg/95 text-ink'
                }`}
              >
                {secenekli ? (
                  <ArrowRight size={16} strokeWidth={1.6} aria-hidden />
                ) : added ? (
                  <Check size={16} strokeWidth={2} aria-hidden />
                ) : (
                  <ShoppingBag size={16} strokeWidth={1.6} aria-hidden />
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={dugmeAdi}
              className="absolute inset-x-0 bottom-0 z-[1] hidden bg-ink/90 py-3 text-center font-body text-[12px] font-semibold uppercase tracking-[0.1em] text-bg opacity-0 backdrop-blur-[2px] transition-opacity duration-300 focus-visible:opacity-100 group-hover:opacity-100 sm:[@media(hover:hover)]:block"
            >
              {eylem}
            </button>
          </>
        )}
      </div>
      </ViewTransition>

      {/* 24 Kas 2026 tasarım denetimi — kartın yazı bloğu:
          · sola yaslı (ızgarada adlar ve fiyatlar tek hizada okunur),
          · ad Inter 14/500, en çok iki satır,
          · malzeme + seçenek sayısı tek ince satırda,
          · fiyat mürekkep 16/600; altın yalnız indirim rozetinin zemininde.
          22 Ara 2026: ada ayrılan sabit iki satır tek satırlık adda 25 px boşluk
          bırakıyordu; artık fiyat kartın altına yaslanır, satırlar yine hizalı. */}
      <div className="flex flex-1 flex-col pb-1 pt-3">
        <h3 className="line-clamp-2 font-body text-[14px] font-medium leading-[1.4] text-ink transition-colors group-hover:text-accent-deep">
          <Link
            href={urunAdresi}
            prefetch={false}
            className="after:absolute after:inset-0 after:rounded-[4px] focus-visible:shadow-none focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ink"
          >
            {adSatiri(ad)}
          </Link>
        </h3>

        {(malzeme || optionCount > 0) && (
          <p className="mt-1 truncate font-body text-[12px] text-muted">
            {[malzeme, optionCount > 0 ? `${optionCount + 1} seçenek` : null].filter(Boolean).join(' · ')}
          </p>
        )}

        {/* Sosyal kanıt (Faz 11D): yalnız ONAYLI yorumu olan üründe yıldız +
            sayı; yorum yoksa hiçbir şey basılmaz — sahte doluluk yok. */}
        {Number((product as any).review_count) > 0 && (
          <p className="mt-1 flex items-center gap-1 font-body text-[12px] text-ink-soft">
            <Star size={12} className="fill-accent-deep text-accent-deep" aria-hidden />
            <span className="tabular-nums">{Number((product as any).avg_rating ?? 0).toFixed(1).replace('.', ',')}</span>
            <span className="text-muted">({Number((product as any).review_count)})</span>
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-1.5">
          {kampanyaliFiyat != null ? (
            <>
              <span className="price text-[16px] text-ink">{formatPrice(kampanyaliFiyat)}</span>
              <EskiFiyat tutar={listeFiyati} className="price text-[12px] font-normal text-muted" />
              <span className="rounded-[2px] bg-accent-soft px-1.5 py-0.5 font-body text-[11px] font-semibold leading-none text-ink">
                %{kampanya!.oran}
              </span>
              {teklifTarihi && <span className="w-full font-body text-[11px] text-muted">{teklifTarihi}</span>}
            </>
          ) : (
            <>
              <span className="price text-[16px] text-ink">{formatPrice(listeFiyati)}</span>
              {(product as any).override_price &&
                (product as any).override_price < product.display_price && (
                  <EskiFiyat tutar={Number(product.display_price)} className="price text-[13px] font-normal text-muted" />
                )}
            </>
          )}
        </div>
        {/* İndirim yazan her satırda başlangıç ve bitiş tarihi de yazar (kisaTarihAraligi). */}
        {teklif && (
          <p className="mt-1 font-body text-[12px] text-accent-deep max-[374px]:tracking-[-0.02em]">
            {teklif}
            {teklifTarihi && <span className="block text-[11px] tracking-normal text-muted">{teklifTarihi}</span>}
          </p>
        )}
      </div>
    </div>
  )
}
