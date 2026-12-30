import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { cache } from 'react'
import { BadgeCheck, Gift, RotateCcw, ShieldCheck, Truck } from 'lucide-react'
import { createPublicClient } from '@/lib/supabase/public'
import { createServiceClient } from '@/lib/supabase/service'
import { notFound, permanentRedirect } from 'next/navigation'
import { formatPrice } from '@/lib/utils'
import { CAYMA_SURESI_GUN, KUSURLU_URUN_KISA, URUN_TOLERANS_KISA } from '@/lib/legal/sozlesme'
import { RENK_GARANTISI_ANAHTARI, RENK_GARANTISI_SATIRI, RENK_GARANTISI_YOLU, renkGarantisiKodlari, renkGarantisindeMi } from '@/lib/legal/renkGarantisi'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import { vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import {
  FREE_SHIPPING_LABEL,
  FREE_SHIPPING_SHORT,
  GONDERIM_BOLGESI,
  TESLIM_CUMLESI,
  tahminiTeslimEtiketi,
} from '@/lib/shipping'
import { odemeGuvenceKisa } from '@/lib/metin/guven'
import { kartOdemesiAcikMi } from '@/lib/tosla/client'
import { saticiPuaniOku } from '@/lib/metin/saticiPuani'
import { SaticiPuaniKarti } from '@/components/store/SaticiPuani'
import { aciklamaBloklari, iddiaTemizle, ilgiliSiz } from '@/lib/catalog/description'
import { materialLabel, materialNote, materialShort } from '@/lib/catalog/material'
import { bakimBolumu, urunKunyesi, yuzukOlcusu } from '@/lib/catalog/urunBilgisi'
import { ONERI_KOLONLARI, satistaOlanlar, urunOnerileri } from '@/lib/catalog/oneriVerisi'
import type { OneriUrunu } from '@/lib/catalog/oneri'
import { sssUrun } from '@/lib/legal/sss'
import { adiBekliyorMu, harfi, renkDegeri } from '@/lib/besleme/kalemler'
import { gercekFotograflar, urunKareleri, urunVideosu, yzGorselleri } from '@/lib/besleme/gorselListeleri'
import { aramaAdresi } from '@/lib/gorsel/aramaAdresi'
import { markaKategoriYolu, urunUstSayfalari } from '@/lib/catalog/categories'
import { urunOlcusu } from '@/lib/catalog/olculer'
import { sayfaAciklamasi, sayfaBasligi } from '@/lib/catalog/sayfaBasligi'
import { getSiteContent } from '@/lib/supabase/content'
import { urunYorumlari } from '@/lib/yorum/yorumlar'
import WishlistButton from '@/components/store/WishlistButton'
import { resolveBadge } from '@/lib/catalog/badge'
import ProductImageGallery from '@/components/store/ProductImageGallery'
import ProductVariants from '@/components/store/ProductVariants'
import { getVariantGroup, grupDizini } from '@/lib/catalog/variantGroup'
import ProductAccordion from '@/components/store/ProductAccordion'
import { ParcaToplami, SetParcalari, SetteVar } from '@/components/store/SetBilgisi'
import AddToCartButton from '@/components/store/AddToCartButton'
import StickyBuyBar, { BUY_BLOCK_ID } from '@/components/store/StickyBuyBar'
import JsonLd from '@/components/seo/JsonLd'
import KirintiYolu from '@/components/seo/KirintiYolu'
import { adSatiri, adVeRenk } from '@/lib/catalog/variants'
import { ORG_NAME, SITE_URL, plainText, productJsonLd, sayfaUstVerisi } from '@/lib/seo'
import RelatedProducts from '@/components/store/RelatedProducts'
import ReviewList from '@/components/store/ReviewList'
import RecentlyViewedTracker from '@/components/store/RecentlyViewedTracker'
import RecentlyViewed from '@/components/store/RecentlyViewed'
import { YANIT_SAATLERI, whatsappUrl } from '@/lib/contact'
import UrunFiyati, { TrendyolKarsiligi, UyelikTeklifi } from '@/components/store/UrunFiyati'
import TahminiTeslim from '@/components/store/TahminiTeslim'
import SatistaDegil from './SatistaDegil'
import AltSatir from './AltSatir'
import SaticiBilgisi from './SaticiBilgisi'

// Aciliyet ve rozet mantığı lib/catalog/badge.ts'te: "Son 1 adet" yalnız gerçekten
// son adette basılır; katalogda stok 1-5 arası ürün çoğunlukta olduğu için eşik
// 1'in üstüne çıkarılırsa sinyal gürültüye döner.

/**
 * Ürün sayfası önbellekten verilir (14 Kas 2026, ücretsiz plandaki sunucu
 * süresi): ilk ziyarette üretilir, en fazla 24 saat saklanır (15 Kas; önce 1
 * saatti — botlar 227 ürünü saat başı yeniden ürettiriyordu). Sayfayı
 * değiştiren her olay önbelleği hemen tazeler (lib/cache/vitrin): panel
 * kaydı, Trendyol senkronu, sipariş/iptal/iadede stok değişimi
 * (lib/trendyol/stockUpdate) ve kampanya başlangıç/bitişleri için gece
 * yarısı tazelemesi (/api/cron/vitrin-tazele). Fiyat bloğu ve tahmini teslim
 * tarayıcıda güncellenir; ödemede fiyat her zaman sunucuda hesaplanır.
 */
// 7 Ara 2026: 24 saatten 7 güne. Sayfayı değiştiren her olay (senkronda
// değişen ürün, panel kaydı, sipariş stoğu, kampanya başlangıç/bitişi) önbelleği
// zaten hemen tazeliyor; süre yalnız hiçbir şey değişmeyen sayfanın tarayıcılar
// yüzünden her gün yeniden üretilmesini belirliyordu.
export const revalidate = 604800

export async function generateStaticParams() {
  return []
}

/** `products` satırı: önerilerin okuduğu alanlar + satıştan kalkan ürünün sayfası için ad ve görsel kaynağı. */
type UrunKaydi = OneriUrunu & {
  trendyol_images: string[] | null
  override_images: string[] | null
  trendyol_description: string | null
  override_description: string | null
  review_count: number | null
}

/**
 * Ürünün vitrin kaydı (yalnız satıştaysa dolu) ve `products` satırı. Üst veri
 * ile sayfa aynı okumayı paylaşır.
 *
 * Okuma HATASI "ürün yok" sayılmaz (22 Ara 2026): veritabanına bir an
 * ulaşılamadığında sayfa 404 basıyor, o 404 yedi gün önbellekte kalıyordu. Hata
 * fırlatılınca Next son sağlam sayfayı sunar ve sonraki ziyarette yeniden dener.
 */
const urunuOku = cache(async (slug: string) => {
  const [vitrin, kayit] = await Promise.all([
    createPublicClient().from('products_display').select('*').eq('slug', slug).maybeSingle(),
    createServiceClient()
      .from('products')
      .select(
        `${ONERI_KOLONLARI}, trendyol_images, override_images, trendyol_description, override_description, review_count`
      )
      .eq('slug', slug)
      .maybeSingle(),
  ])
  const hata = vitrin.error ?? kayit.error
  if (hata) throw new Error(`Ürün okunamadı (${slug}): ${hata.message}`)
  return { product: vitrin.data, kayit: kayit.data as unknown as UrunKaydi | null }
})

const gorunenAd = (k: UrunKaydi) => k.override_title ?? k.trendyol_title ?? ''
const ilkGorsel = (k: UrunKaydi) => k.override_images?.[0] ?? k.trendyol_images?.[0] ?? null

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const { product: data, kayit } = await urunuOku(slug)

  if (!data) {
    if (!kayit) return {}
    // Satıştan kalkmış ürün: sayfa açılır ama dizine girmez.
    return {
      ...sayfaUstVerisi({
        baslik: gorunenAd(kayit),
        aciklama: `${gorunenAd(kayit)} şu an satışta değil. Satıştaki benzer ürünler bu sayfada.`,
        yol: `/urun/${slug}`,
        gorsel: ilkGorsel(kayit),
      }),
      robots: { index: false, follow: true },
    }
  }

  // Aynı renk ve harfteki kardeşler grubun kapağını, farklı olan kendini gösterir
  // (lib/catalog/dizinHedefi). Sayfalar erişilebilir kalır.
  const hedefSlug = await grupDizini(data)

  // Faz 11F: açıklamadaki fiyat sayfa gövdesiyle AYNI hesaptan gelir. Önceden
  // ham display_price basılıyordu; ne özel fiyat (override_price) ne de vitrin
  // kampanyası hesaba katıldığı için katalogda %30 kampanya açıkken arama
  // sonucunda 479,90 ₺ görünüp sayfada 335,93 ₺ yazıyordu.
  const listeFiyati = Number(kayit?.override_price ?? data.display_price) || 0
  const fiyat = vitrinFiyati(listeFiyati, await vitrinIndirimiGetir())

  // Google başlığı H1'den ayrıdır (lib/catalog/sayfaBasligi): kelimeler ürün
  // beslemesiyle aynı yerden gelir, 60 karaktere göre dizilir.
  const girdi = {
    gorunenAd: adiBekliyorMu(data) ? null : data.display_title,
    trendyolAdi: data.trendyol_title,
    malzeme: data.material_type,
    cinsiyet: data.gender,
    renk: kayit?.trendyol_color,
    olcu: urunOlcusu({ trendyol_title: data.trendyol_title, trendyol_description: data.trendyol_description }),
    beden: yuzukOlcusu(kayit ?? data),
    harf: harfi(data),
  }

  // Paylaşımda takının büyük göründüğü kare; yoksa ilk gerçek fotoğraf.
  const listeler = await getSiteContent()
  return sayfaUstVerisi({
    tamBaslik: sayfaBasligi(girdi),
    aciklama: sayfaAciklamasi(girdi, formatPrice(fiyat.gosterilen)),
    yol: `/urun/${hedefSlug}`,
    gorsel:
      urunKareleri(listeler.besleme_gorselleri, data.trendyol_barcode)[0] ??
      gercekFotograflar(data.display_images, yzGorselleri(listeler.yz_gorselleri))[0] ??
      null,
  })
}

export default async function UrunDetayPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const { product, kayit } = await urunuOku(slug)

  if (!product || !kayit) {
    if (!kayit) notFound()
    // Satıştan kalkmış ürün (22 Ara 2026): aynı seçenek yeni barkodla satıştaysa
    // eski adres kalıcı olarak (308) oraya gider; değilse "satışta değil" sayfası.
    const [{ halefSlug, ayniModel, benzerler }, yorumlar] = await Promise.all([
      satistaOlanlar(kayit),
      urunYorumlari(kayit.id, kayit.review_count),
    ])
    if (halefSlug && halefSlug !== slug) permanentRedirect(`/urun/${halefSlug}`)
    return (
      <SatistaDegil
        id={kayit.id}
        ad={gorunenAd(kayit)}
        gorsel={ilkGorsel(kayit)}
        kategori={kayit.trendyol_category}
        cinsiyet={kayit.gender}
        olcu={yuzukOlcusu(kayit)}
        ayniModel={ayniModel}
        benzerler={benzerler}
        yorumlar={yorumlar}
      />
    )
  }

  // Ürün görüntüleme sunucuda ölçülür (Faz 12) — engelleyicilerden etkilenmez.

  // Yüzüğün numarası: satışta tek ölçüsü kalan modelde etiket silinmiş olur,
  // numara ürünün kendi metninden okunur (S5-16).
  const olcu = yuzukOlcusu(kayit)

  /**
   * İSTEMCİYE GİDEN NESNEDEN ham pazaryeri açıklaması ÇIKARILIR (5 Eyl 2026).
   *
   * Ürün nesnesi sepet/yapışkan çubuk gibi istemci bileşenlerine geçiyor ve
   * Next onu sayfa kaynağına serileştiriyordu. Ekranda görünmese de tedarikçinin
   * "özel tasarımıyla hazırlanmış" cümlesi sayfa kaynağında duruyordu; açıklama
   * zaten sunucuda temizlenmiş hâliyle basılıyor, ham metnin istemcide hiçbir
   * işi yok. Panel notu da ("Yalnız panelde görünür"), pazaryeri fiyatı da
   * istemciye gitmez.
   */
  const mergedProduct = {
    ...product,
    trendyol_description: null,
    override_description: null,
    trendyol_price: 0,
    note: null,
    override_price: kayit.override_price ?? product.override_price ?? null,
    variant_label: product.variant_label ?? olcu,
  }

  const material = materialLabel(product.material_type)
  const kategoriYolu = markaKategoriYolu(product.trendyol_category)
  const kartAcik = kartOdemesiAcikMi()

  const [icerik, vitrinIndirimi, { members: variantMembers, useLabels }, { birlikte, renkEsi, aile, set }, yorumlar] =
    await Promise.all([
      getSiteContent(),
      vitrinIndirimiGetir(),
      // Grup üyeleri: etiketliyse çip, değilse küçük resim şeridi.
      getVariantGroup(product),
      urunOnerileri(kayit),
      urunYorumlari(product.id, kayit.review_count),
    ])
  // 8 Kas 2026: Trendyol satıcı puanı (panel: Site Metinleri). Boş/eski/düşükse null.
  const saticiPuani = saticiPuaniOku(icerik)
  const renkGarantisi = renkGarantisindeMi(product, renkGarantisiKodlari(icerik[RENK_GARANTISI_ANAHTARI]))
  const stock = Number(product.trendyol_stock) || 0
  // Yakın çekim kareler: ürün beslemesinin ilk fotoğrafları (panel: Site Metinleri → Görsel listeleri).
  const kareler = urunKareleri(icerik.besleme_gorselleri, product.trendyol_barcode).map(aramaAdresi)
  const cokKare = kareler.length > 1
  // Ürünün kısa videosu (panel: aynı bölüm).
  const video = urunVideosu(icerik.urun_videolari, product.trendyol_barcode)
  // Vitrin kampanyası (kart ile aynı kaynak).
  const listeFiyati = Number(mergedProduct.override_price ?? product.display_price) || 0
  const fiyat = vitrinFiyati(listeFiyati, vitrinIndirimi)
  const badge = stock > 0 ? resolveBadge(product) : null

  // Faz 11F denetimi: yapısal veri BULUNDUĞU sayfayı anlatır. Adres canonical'ı
  // izlerken sku/name/image/breadcrumb sayfanın kendisini gösteriyordu — aynı
  // sayfadaki iki blok farklı adres bildiriyor, kimlik (sku NBK200) adresiyle
  // (…/NBK201) çelişiyordu. Birleştirmeyi rel=canonical zaten yapıyor.

  // Pazaryeri metni bölümlerine ayrılır (22 Ara 2026): giriş cümleleri, set
  // içeriği, bilgi satırları ve bakım maddeleri ayrı ayrı basılır. Panelde elle
  // yazılmış açıklama yalnız GİRİŞİN yerine geçer; tablo ve bakım ondan bağımsız.
  const bloklar = aciklamaBloklari(product.trendyol_description)
  const kunye = urunKunyesi(bloklar, kayit)
  const bakim = bakimBolumu(bloklar.bakim, product.material_type, kunye.renk)
  const elleAciklama = product.override_description ? iddiaTemizle(product.override_description) : null
  const tablo: [string, string][] = [
    ...kunye.tablo,
    ...(product.trendyol_barcode
      ? ([['Ürün kodu', product.trendyol_barcode.trim().toUpperCase()]] as [string, string][])
      : []),
    // Uzaktan satışta ürünü ve satıcısını tanıtan bilgiler ilanda yazar (22 Ara 2026).
    ['Marka', ORG_NAME],
  ]
  const { ad: baslik, renk: baslikRengi } = adVeRenk(product.display_title)

  // Yapısal veri sayfada YAZANDAN üretilir: aynı giriş, aynı tablo. Puan yalnız
  // gerçek onaylı yorum varsa basılır.
  const seoDescription = plainText(
    [
      ...(elleAciklama ? [ilgiliSiz(elleAciklama)] : bloklar.giris),
      ...bloklar.icerik,
      ...kunye.tablo.map(([ad, deger]) => `${ad}: ${deger}.`),
      ...kunye.ek,
    ].join(' ')
  )

  return (
    // Telefonda üst boşluk yok: fotoğraf başlığın hemen altında başlar, fiyat ve
    // düğme ilk ekrana sığar (24 Kas 2026 tasarım denetimi; önce y≈830–960'taydı).
    <div className="max-w-[1400px] mx-auto px-4 lg:px-8 pb-8 sm:pt-8 lg:py-12">
      <JsonLd
        data={productJsonLd({
          slug: product.slug,
          title: product.display_title,
          description: seoDescription,
          // Beslemeyle aynı sıra: yakın çekim önde, yapay zekâ karesi yok.
          images: [
            ...kareler,
            ...gercekFotograflar(product.display_images, yzGorselleri(icerik.yz_gorselleri)),
          ],
          // Ekranda 314,93 yazarken yapısal veride 449,90 duruyordu; Merchant
          // Center'ın "fiyat uyuşmazlığı" ret sebebi tam olarak budur.
          // Basılan fiyat müşterinin GERÇEKTEN ödediği fiyattır.
          price: fiyat.gosterilen,
          // Sayfada üstü çizili ne yazıyorsa yapısal veride de o basılır.
          // Kampanya kapalıyken özel fiyatlı üründe display_price üstü çizili
          // görünüyor ama ListPrice hiç basılmıyordu (Faz 11F denetimi).
          listPrice: fiyat.indirimliMi
            ? listeFiyati
            : mergedProduct.override_price && mergedProduct.override_price < product.display_price
              ? product.display_price
              : null,
          stock,
          barcode: product.trendyol_barcode ?? null,
          // Pazaryeri kategorisi ("Bijuteri Kolye") malzemeyle çelişebiliyor.
          category: kategoriYolu?.title ?? null,
          material,
          color: renkDegeri(kayit),
          size: olcu ?? (bloklar.icerik.length === 0 ? urunOlcusu(kayit) : null),
          pattern: harfi(product) ? `${harfi(product)} harfi` : null,
          aile,
          rating: product.avg_rating ?? null,
          reviewCount: product.review_count ?? null,
          // Faz 11F: fiyatın gerçekten o hâle geldiği an — kampanyalıysa
          // kampanyanın başlangıcı, değilse son senkron (fiyat orada
          // doğrulandı), o da yoksa ürünün eklendiği tarih.
          priceValidFrom: fiyat.indirimliMi
            ? (vitrinIndirimi?.baslangic ?? product.last_synced_at ?? product.created_at ?? null)
            : (product.last_synced_at ?? product.created_at ?? null),
          // İndirimli fiyat kampanya bitince geçersizdir.
          campaignEndsAt: fiyat.indirimliMi ? (vitrinIndirimi?.bitis ?? null) : null,
        })}
      />
      {/* Telefonda görünmez: 72 px'lik satır fotoğrafı aşağı itiyordu; yerine
          başlığın üstündeki "‹ Kategori" bağlantısı var. Şema her iki hâlde de basılır. */}
      <KirintiYolu
        className="mb-6 hidden sm:flex"
        adimlar={[
          { ad: 'Ana Sayfa', path: '/' },
          ...urunUstSayfalari(product).yol,
          { ad: product.display_title, path: `/urun/${slug}` },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-10 lg:gap-20">
        {/* Görsel galerisi — geniş ekranda yazı sütunu kayarken yerinde kalır
            (yalnız CSS); eskiden uzun sağ sütunun yanında ~580 px boşluk vardı. */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          <ProductImageGallery
            images={product.display_images || []}
            title={product.display_title}
            malzeme={material}
            morphAd={String(product.id)}
            // Tek rozet: Son 1 adet > elle girilen badge > Yeni. Kartlarda olduğu
            // gibi fotoğrafın üstünde; fiyatla düğmenin arasında 36 px yer tutuyordu.
            // 27 Ara 2026: "Çok Satan" ve "Yeni" yalnız kartlarda; burada yalnız gerçek stok bilgisi.
            rozet={badge?.tone === 'urgent' ? badge.label : null}
            video={video?.dosya ?? null}
          />
        </div>

        {/* Ürün bilgisi — sıra (22 Ara 2026 denetimi): ürün, tek satır künye, fiyat,
            seçenek, düğme, üç kısa söz, ürünün bilgileri; mağaza bilgisi en sonda.
            Eskiden düğme ile ürün bilgisi arasında 700 px mağaza bilgisi vardı. */}
        <div>
          {/* Set adları 70–90 harf: telefonda bir kademe küçük, üç satırda düğme ekrandan çıkıyordu. */}
          <h1
            className={`mt-3 font-heading font-medium text-ink leading-[1.16] sm:mt-0 sm:text-[34px] lg:text-[40px] lg:leading-[1.12] ${
              baslik.length > 60 ? 'text-[22px]' : 'text-[26px]'
            }`}
          >
            {adSatiri(baslik)}
            {baslikRengi && <span className="sr-only"> ({baslikRengi})</span>}
          </h1>

          {/* Müşterinin ilk sorduğu bilgi: renk, malzeme, boy, "ayarlanabilir mi", "çivisi gümüş mü". */}
          <AltSatir
            urun={product}
            renk={baslikRengi}
            kunye={kunye.satir}
            malzeme={materialShort(product.material_type, product.trendyol_category)}
          />

          {/* Fiyat — tarayıcıda çizilir (14 Kas 2026): sayfa önbellekten geldiği için
              kampanyanın bitişi sepetle aynı kaynaktan (KampanyaSaglayici) izlenir. */}
          <UrunFiyati
            urun={{
              id: product.id,
              slug: product.slug,
              display_title: product.display_title,
              gender: product.gender,
              trendyol_category: product.trendyol_category,
              trendyol_stock: product.trendyol_stock,
            }}
            listeFiyati={listeFiyati}
            ustCiziliFiyat={
              mergedProduct.override_price && mergedProduct.override_price < product.display_price
                ? Number(product.display_price)
                : null
            }
            renkEsi={renkEsi}
            renk={kunye.renk}
          />
          {set && !set.seti && <ParcaToplami parcalar={set.parcalar} setFiyati={listeFiyati} />}

          <ProductVariants
            members={variantMembers}
            currentId={product.id}
            variant={useLabels ? 'chips' : 'thumbnails'}
            yuzuk={kategoriYolu?.title === 'Yüzük'}
            tekOlcu={variantMembers.length < 2 ? olcu : null}
          />

          {stock === 0 && (
            <div className="mt-4 border border-line bg-surface-muted text-ink text-[14px] font-body px-4 py-3 text-center">
              Tükendi — Bu ürün şu anda mevcut değil
            </div>
          )}

          {/* Sepete ekle — yapışkan çubuk bu bloğun görünürlüğünü izler */}
          <div className="mt-4 lg:mt-7 flex items-stretch gap-3" id={BUY_BLOCK_ID}>
            <div className="flex-1">
              <AddToCartButton
                product={mergedProduct}
                disabled={stock === 0}
              />
            </div>
            {/* Favori (Faz 11A): almaya hazır olmayan müşterinin ürünü
                kaybetmeden bırakabileceği tek yer. Kalp zaten kartlarda vardı,
                kararın verildiği sayfada yoktu. */}
            <WishlistButton productId={product.id} gorunum="kutu" />
          </div>
          {stock > 0 && <UyelikTeklifi slug={product.slug} listeFiyati={listeFiyati} />}

          {/* Üç kısa söz + ödeme (22 Ara 2026): beş satırlık 420 px'lik listenin
              yerine. Ayrıntılar aşağıda, "Kargo ve iade" ile "Sık sorulanlar"da.
              Metinler tek kaynaklardan: lib/shipping (kargo, tarih), lib/legal
              (cayma süresi), lib/metin/guven (ödeme). Havale indirimi burada
              YAZMAZ — sepette ve ödeme adımında görünür. */}
          <ul className="mt-4 space-y-2 font-body text-[14px] leading-[1.45] text-ink">
            <li className="flex items-start gap-2.5">
              <Truck size={17} strokeWidth={1.5} className="mt-px shrink-0 text-accent-deep" aria-hidden />
              <span>
                {FREE_SHIPPING_SHORT}
                {stock > 0 && (
                  <>
                    {' · '}
                    <span className="inline-block">
                      tahmini teslim <TahminiTeslim ilk={tahminiTeslimEtiketi()} />
                    </span>
                  </>
                )}
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <RotateCcw size={17} strokeWidth={1.5} className="mt-px shrink-0 text-accent-deep" aria-hidden />
              <span>
                {CAYMA_SURESI_GUN} gün içinde iade, iade kargosu bizden
                <span className="block text-[13px] text-ink-soft">{KUSURLU_URUN_KISA}</span>
              </span>
            </li>
            {renkGarantisi && (
              <li className="flex items-start gap-2.5">
                <BadgeCheck size={17} strokeWidth={1.5} className="mt-px shrink-0 text-accent-deep" aria-hidden />
                <span>
                  {RENK_GARANTISI_SATIRI} ·{' '}
                  <Link prefetch={false} href={RENK_GARANTISI_YOLU} className="-my-3 inline-block py-3 underline underline-offset-2">
                    koşullar
                  </Link>
                </span>
              </li>
            )}
            <li className="flex items-start gap-2.5">
              <Gift size={17} strokeWidth={1.5} className="mt-px shrink-0 text-accent-deep" aria-hidden />
              <span>Ücretsiz hediye kutusu ve hediye notu</span>
            </li>
            <li className="flex items-start gap-2.5 text-[12px] text-muted">
              <ShieldCheck size={17} strokeWidth={1.5} className="shrink-0 text-accent-deep" aria-hidden />
              <span>{odemeGuvenceKisa(kartAcik)} · fiyatlara KDV dahildir</span>
            </li>
          </ul>

          {/* Hediye seti: set sayfasında parçaları, parça sayfasında seti (lib/catalog/setler). */}
          {set && (set.seti ? <SetteVar set={set.seti} parcalar={set.parcalar} /> : <SetParcalari parcalar={set.parcalar} />)}

          {/* Bilgi bölümleri */}
          <ProductAccordion
            sections={[
              {
                title: 'Ürün bilgileri',
                content: (
                  <div className="space-y-4">
                    {/* Yalnız verisi olan satır basılır; olmayan ölçü uydurulmaz. */}
                    <dl className="divide-y divide-line/70 border-y border-line/70">
                      {material && (
                        <div className="flex gap-4 py-2">
                          <dt className="w-[7.5rem] shrink-0 text-muted">Malzeme</dt>
                          <dd className="min-w-0 text-ink">
                            {material}
                            {materialNote(product.material_type, kunye.gumusCivi) && (
                              <span className="block text-[13px] text-ink-soft">
                                {materialNote(product.material_type, kunye.gumusCivi)}
                              </span>
                            )}
                          </dd>
                        </div>
                      )}
                      {tablo.map(([ad, deger]) => (
                        <div key={ad} className="flex gap-4 py-2">
                          <dt className="w-[7.5rem] shrink-0 text-muted">{ad}</dt>
                          <dd className="min-w-0 text-ink">{deger}</dd>
                        </div>
                      ))}
                      <SaticiBilgisi
                        unvan={icerik.veri_sorumlusu_unvan}
                        adres={icerik.veri_sorumlusu_adres}
                        eposta={icerik.veri_sorumlusu_eposta}
                      />
                    </dl>
                    {bloklar.icerik.length > 0 && (
                      <div>
                        <p className="font-medium text-ink">Set içeriği</p>
                        <Maddeler maddeler={bloklar.icerik} />
                      </div>
                    )}
                    {kunye.ek.length > 0 && <Maddeler maddeler={kunye.ek} />}
                  </div>
                ),
              },
              ...(elleAciklama || bloklar.giris.length > 0
                ? [
                    {
                      title: 'Ürün açıklaması',
                      // Ürüne özel yazılmış anlatım açık gelir (31 Ara 2026): 397 üründe
                      // artık ürünü, ölçüsünü ve kardeşlerini anlatıyor; kapalıyken okunmuyordu.
                      acik: Boolean(elleAciklama),
                      content: (
                        <div className={cokKare ? 'space-y-4' : 'gap-6 sm:flex'}>
                          {/* Kare fotoğraf 512–1500 px; bu boyda her telefonda net. */}
                          {kareler.length > 0 && (
                            <figure
                              className={
                                cokKare ? 'max-w-[420px]' : 'mb-4 w-full max-w-[260px] shrink-0 sm:mb-0 sm:w-[200px]'
                              }
                            >
                              <div className={cokKare ? 'grid grid-cols-2 gap-2' : undefined}>
                                {kareler.map((adres, i) => (
                                  <Image
                                    key={adres}
                                    src={adres.replace(SITE_URL, '')}
                                    alt={[
                                      product.display_title,
                                      renkDegeri(kayit)?.split('/').join(', '),
                                      i === 0 ? 'yakından' : 'yakından, başka açı',
                                    ]
                                      .filter(Boolean)
                                      .join(', ')}
                                    width={640}
                                    height={640}
                                    unoptimized
                                    className="aspect-square w-full rounded-[4px] bg-surface-muted object-cover"
                                  />
                                ))}
                              </div>
                              <figcaption className="mt-1.5 text-[12px] text-muted">Yakından</figcaption>
                            </figure>
                          )}
                          {elleAciklama ? (
                            <div className="min-w-0" dangerouslySetInnerHTML={{ __html: elleAciklama }} />
                          ) : (
                            <div className="min-w-0 space-y-3">
                              {bloklar.giris.map((paragraf) => (
                                <p key={paragraf}>{paragraf}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      ),
                    },
                  ]
                : []),
              {
                title: 'Kullanım ve bakım',
                content: (
                  <div className="space-y-3">
                    {bakim.metin && <p>{bakim.metin}</p>}
                    {bakim.maddeler.length > 0 && <Maddeler maddeler={bakim.maddeler} />}
                    {/* Üretim toleransı (Faz 20): beklenti yönetir, sorumluluk
                        kaldırmaz — ikinci cümle ayıplı mal haklarını açıkça
                        saklı tutuyor, aksi hâlde haksız şart olurdu. Metin
                        lib/legal/sozlesme.ts'te, ön bilgilendirme formuyla
                        aynı kaynaktan. */}
                    <p className="text-muted">{URUN_TOLERANS_KISA}</p>
                  </div>
                ),
              },
              {
                title: 'Kargo ve iade',
                content: (
                  <div className="space-y-2">
                    <p>{FREE_SHIPPING_LABEL} — alt sınır yoktur. {GONDERIM_BOLGESI}.</p>
                    <p>
                      {TESLIM_CUMLESI}
                    </p>
                    <p>
                      Teslimattan itibaren {CAYMA_SURESI_GUN} gün içinde, sebep göstermeden
                      iade edebilirsiniz; <strong>iade kargo ücreti bize aittir</strong>.
                      Ayrıntılar için{' '}
                      <Link prefetch={false} href="/kargo-ve-iade" className="text-accent-deep underline underline-offset-2">
                        Kargo, İade ve Değişim
                      </Link>{' '}
                      sayfasına bakabilirsiniz.
                    </p>
                  </div>
                ),
              },
              {
                /* Sık sorulanlar (Faz 11A): satın almadan önce en çok sorulanlar
                   — kararma, su/parfüm teması, hediye paketi, iade ve ödeme.
                   24 Kas 2026: sorular ÜRÜNÜN KENDİ MALZEMESİNE göre seçilir
                   (lib/legal/sss `sssUrun`); kaplama pirinç üründe ilk soru
                   artık çelikle başlamıyor. Metin tekrarı yok, tek kaynak. */
                title: 'Sık sorulanlar',
                content: (
                  <div className="space-y-4">
                    {sssUrun(
                      product.material_type,
                      kartAcik,
                      { altinRengi: kunye.renk === 'altin', gumusCivi: kunye.gumusCivi, renkGarantisi },
                      saticiPuani
                    ).map((s) => (
                      <div key={s.soru}>
                        <p className="text-ink font-medium">{s.soru}</p>
                        <p className="mt-1">{s.cevap}</p>
                      </div>
                    ))}
                    <p>
                      Tüm sorular için{' '}
                      <Link prefetch={false} href="/sss" className="text-accent-deep underline underline-offset-2">
                        Sık Sorulan Sorular
                      </Link>{' '}
                      sayfasına bakabilirsiniz.
                    </p>
                  </div>
                ),
              },
            ]}
          />

          {/* Trendyol satıcı puanı. Yalnız herkese açık, tarihli veri; JSON-LD'ye
              girmez. Altındaki cümle üyelik teklifi yürürlükteyken basılır. */}
          {saticiPuani && (
            <div className="mt-6">
              <SaticiPuaniKarti veri={saticiPuani} />
              <TrendyolKarsiligi slug={product.slug} />
            </div>
          )}

          {/* WhatsApp — telefonda yüzen düğme bu sayfada basılmıyor; kanal burası.
              Mesaj hangi ürünün sorulduğunu taşır (22 Ara 2026). */}
          <a
            href={whatsappUrl(
              `Merhaba, ${product.display_title}${product.trendyol_barcode ? ` (${product.trendyol_barcode})` : ''} hakkında bir sorum var: ${SITE_URL}/urun/${product.slug}`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-[4px] border border-line-strong px-6 font-body text-[14px] font-medium text-ink transition-colors hover:border-ink"
          >
            Bu ürünü WhatsApp&apos;tan sorun
          </a>
          <p className="mt-1.5 text-center font-body text-[12px] text-muted">{YANIT_SAATLERI}</p>
        </div>
      </div>

      {/* Yorumlar */}
      <ReviewList productId={product.id} yorumlar={yorumlar} />

      <RelatedProducts
        // Set başka setle birlikte takılmaz; set sayfasında öteki setler önerilir.
        baslik={kategoriYolu?.title === 'Setler' ? 'Diğer hediye setleri' : 'Birlikte takılabilecekler'}
        urunler={birlikte}
        kategori={product.trendyol_category}
        cinsiyet={product.gender}
      />

      {/* Son Görüntülenenler */}
      <RecentlyViewedTracker slug={slug} productId={product.id} />
      <RecentlyViewed currentSlug={slug} />

      {/* Dar ekranda yapışkan satın alma çubuğu (sm altı) */}
      <StickyBuyBar
        product={mergedProduct}
        title={product.display_title}
        price={mergedProduct.override_price ?? product.display_price}
        outOfStock={stock === 0}
        hasSizes={useLabels && variantMembers.length > 1}
      />
    </div>
  )
}

function Maddeler({ maddeler }: { maddeler: string[] }) {
  return (
    <ul className="space-y-1.5">
      {maddeler.map((madde) => (
        <li key={madde} className="flex items-start gap-2">
          <span aria-hidden className="mt-1 leading-none text-accent-line">
            •
          </span>
          <span>{madde}</span>
        </li>
      ))}
    </ul>
  )
}
