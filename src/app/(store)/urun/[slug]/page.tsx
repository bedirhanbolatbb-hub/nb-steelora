import type { Metadata } from 'next'
import { CAYMA_SURESI_GUN, URUN_TOLERANS_KISA } from '@/lib/legal/sozlesme'
import Image from 'next/image'
import Link from 'next/link'
import { CalendarDays, ChevronLeft, RotateCcw, ShieldCheck, Truck } from 'lucide-react'
import { createPublicClient } from '@/lib/supabase/public'
import { createServiceClient } from '@/lib/supabase/service'
import { notFound, permanentRedirect } from 'next/navigation'
import { formatPrice } from '@/lib/utils'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import {
  FREE_SHIPPING_LABEL,
  GONDERIM_BOLGESI,
  HAZIRLIK_LABEL,
  TESLIM_CUMLESI,
  tahminiTeslimEtiketi,
} from '@/lib/shipping'
import { odemeGuvenceSatiri } from '@/lib/metin/guven'
import { kartOdemesiAcikMi } from '@/lib/tosla/client'
import { saticiPuaniOku } from '@/lib/metin/saticiPuani'
import { SaticiPuaniKarti } from '@/components/store/SaticiPuani'
import { cleanDescription, iddiaTemizle, hasContent } from '@/lib/catalog/description'
import { materialCare, materialLabel, materialNote } from '@/lib/catalog/material'
import { sssUrun } from '@/lib/legal/sss'
import { urunOlcusu } from '@/lib/catalog/olculer'
import { markaKategorisi, markaKategoriYolu } from '@/lib/catalog/categories'
import { getSiteContent } from '@/lib/supabase/content'
import WishlistButton from '@/components/store/WishlistButton'
import { resolveBadge } from '@/lib/catalog/badge'
import ProductImageGallery from '@/components/store/ProductImageGallery'
import ProductVariants from '@/components/store/ProductVariants'
import { getGroupCanonicalSlug, getVariantGroup } from '@/lib/catalog/variantGroup'
import { halefSlugBul } from '@/lib/catalog/halefUrun'
import ProductAccordion from '@/components/store/ProductAccordion'
import AddToCartButton from '@/components/store/AddToCartButton'
import StickyBuyBar, { BUY_BLOCK_ID } from '@/components/store/StickyBuyBar'
import JsonLd from '@/components/seo/JsonLd'
import { breadcrumbJsonLd, plainText, productJsonLd, sayfaUstVerisi } from '@/lib/seo'
import RelatedProducts from '@/components/store/RelatedProducts'
import ReviewList from '@/components/store/ReviewList'
import RecentlyViewedTracker from '@/components/store/RecentlyViewedTracker'
import RecentlyViewed from '@/components/store/RecentlyViewed'
import { WHATSAPP_URL } from '@/lib/contact'
import UrunFiyati from '@/components/store/UrunFiyati'
import TahminiTeslim from '@/components/store/TahminiTeslim'

// Aciliyet ve rozet mantığı lib/catalog/badge.ts'te: "Son 1 adet" yalnız gerçekten
// son adette basılır; katalogda stok 1-5 arası ürün çoğunlukta olduğu için eşik
// 1'in üstüne çıkarılırsa sinyal gürültüye döner.



/**
 * SEO başlığı ve açıklaması UZUN Trendyol adından üretilir; sayfadaki H1
 * görünen (kısa/override) addır. Böylece kısa ad kampanyası arama görünürlüğünü
 * değiştirmez.
 */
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const supabase = createPublicClient()
  const [{ data }, { data: priceRow }] = await Promise.all([
    supabase
      .from('products_display')
      .select(
        'slug, trendyol_title, display_title, display_images, trendyol_category, display_price, gender, trendyol_stock, created_at'
      )
      .eq('slug', slug)
      .maybeSingle(),
    createServiceClient().from('products').select('override_price').eq('slug', slug).maybeSingle(),
  ])

  if (!data) return {}

  // Kardeş varyantlar aynı başlığı, aynı açıklamayı ve aynı fiyatı taşıyor;
  // canonical grubun kapağını gösterir (Faz 18). Sayfalar erişilebilir kalır.
  const canonicalSlug = await getGroupCanonicalSlug(data)

  // Faz 11F: açıklamadaki fiyat sayfa gövdesiyle AYNI hesaptan gelir. Önceden
  // ham display_price basılıyordu; ne özel fiyat (override_price) ne de vitrin
  // kampanyası hesaba katıldığı için katalogda %30 kampanya açıkken arama
  // sonucunda 479,90 ₺ görünüp sayfada 335,93 ₺ yazıyordu.
  const vitrinIndirimi = await vitrinIndirimiGetir()
  const listeFiyati = Number(priceRow?.override_price ?? data.display_price) || 0
  const odenecekFiyat =
    vitrinIndirimi?.fiyatGoster && vitrinIndirimi.oran
      ? Math.round(listeFiyati * (1 - vitrinIndirimi.oran / 100) * 100) / 100
      : listeFiyati

  const seoTitle = data.trendyol_title || data.display_title
  const description = `${seoTitle} — ${data.trendyol_category ?? 'NB Steelora'}. ${formatPrice(
    odenecekFiyat
  )}. ${FREE_SHIPPING_LABEL}, ${CAYMA_SURESI_GUN} gün içinde iade.`

  return sayfaUstVerisi({
    baslik: seoTitle,
    aciklama: description,
    yol: `/urun/${canonicalSlug}`,
    gorsel: data.display_images?.[0] ?? null,
  })
}

export default async function UrunDetayPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const supabase = createPublicClient()
  const service = createServiceClient()

  const [{ data: product }, { data: priceRow }] = await Promise.all([
    supabase.from('products_display').select('*').eq('slug', slug).single(),
    service.from('products').select('override_price').eq('slug', slug).single(),
  ])

  if (!product) {
    // Ürün pasife alınmışsa birebir karşılığı var mı? Varsa eski adres
    // kalıcı olarak (308) oraya taşınır — yoksa 404'te kalır (Faz 18).
    const halef = await halefSlugBul(slug)
    if (halef && halef !== slug) permanentRedirect(`/urun/${halef}`)
    notFound()
  }

  // Ürün görüntüleme sunucuda ölçülür (Faz 12) — engelleyicilerden etkilenmez.

  // products_display view'u override_price içermeyebilir — direkt products
  // tablosundan al. (Sütun adı 'custom_price' sanılıyordu; gerçek ad
  // override_price — yanlış ad sorguyu patlatıp özel fiyatı sessizce yok
  // sayıyordu, panel ürün sayfası da 404 veriyordu.)
  /**
   * İSTEMCİYE GİDEN NESNEDEN ham pazaryeri açıklaması ÇIKARILIR (5 Eyl 2026).
   *
   * Ürün nesnesi sepet/yapışkan çubuk gibi istemci bileşenlerine geçiyor ve
   * Next onu sayfa kaynağına serileştiriyordu. Ekranda görünmese de tedarikçinin
   * "özel tasarımıyla hazırlanmış" cümlesi sayfa kaynağında duruyordu; açıklama
   * zaten sunucuda temizlenmiş hâliyle basılıyor, ham metnin istemcide hiçbir
   * işi yok.
   */
  const mergedProduct = {
    ...product,
    trendyol_description: null,
    override_description: null,
    override_price: priceRow?.override_price ?? product.override_price ?? null,
  }

  const material = materialLabel(product.material_type)
  const malzemeNotu = materialNote(product.material_type)
  // 24 Kas 2026 tasarım denetimi: telefonda kırıntı satırı yerine tek geri
  // bağlantısı; ödeme sözü ve sorular ürünün kendi malzemesine göre.
  const kategoriYolu = markaKategoriYolu(product.trendyol_category)
  const kartAcik = kartOdemesiAcikMi()

  const olcu = urunOlcusu(product)
  // Faz 11D: hediye kutusu görseli panelden (Hakkımızda ile aynı tek kaynak).
  const icerik = await getSiteContent()
  const hediyeGorseli = (icerik.hakkimizda_gorsel_paket || '').trim() || '/hediye-paketi.jpg'
  // 8 Kas 2026: Trendyol satıcı puanı (panel: Site Metinleri). Boş/eski/düşükse null.
  const saticiPuani = saticiPuaniOku(icerik)
  const stock = Number(product.trendyol_stock) || 0
  // Vitrin kampanyası (kart ile aynı kaynak).
  const vitrinIndirimi = await vitrinIndirimiGetir()
  const listeFiyati = Number(mergedProduct.override_price ?? product.display_price) || 0
  const kampanyaliFiyat =
    vitrinIndirimi?.fiyatGoster && vitrinIndirimi.oran
      ? Math.round(listeFiyati * (1 - vitrinIndirimi.oran / 100) * 100) / 100
      : null
  const badge = resolveBadge(product)

  // Grup üyeleri bir kez çekilir: etiketliyse satın alma kolonunda çip,
  // değilse galerinin altında küçük resim şeridi olarak basılır.
  const { members: variantMembers, useLabels } = await getVariantGroup(product)

  // Faz 11F denetimi: yapısal veri BULUNDUĞU sayfayı anlatır. Adres canonical'ı
  // izlerken sku/name/image/breadcrumb sayfanın kendisini gösteriyordu — aynı
  // sayfadaki iki blok farklı adres bildiriyor, kimlik (sku NBK200) adresiyle
  // (…/NBK201) çelişiyordu. Birleştirmeyi rel=canonical zaten yapıyor.

  // Elle yazılmış açıklama varsa ham hâli gösterilir; pazaryeri metni temizlenir.
  const hasOverrideDescription = Boolean(product.override_description)
  const cleaned = hasOverrideDescription
    ? { paragraphs: [], bullets: [] }
    : cleanDescription(product.trendyol_description)

  // Yapısal veri: açıklama sanitize edilmiş metinden üretilir (pazaryeri
  // kalıpları temizlenmiş hâli), puan yalnız gerçek onaylı yorum varsa basılır.
  const seoDescription = hasOverrideDescription
    ? iddiaTemizle(plainText(product.override_description))
    : plainText([...cleaned.paragraphs, ...cleaned.bullets].join(' '))

  return (
    // Telefonda üst boşluk yok: fotoğraf başlığın hemen altında başlar, fiyat ve
    // düğme ilk ekrana sığar (24 Kas 2026 tasarım denetimi; önce y≈830–960'taydı).
    <div className="max-w-[1400px] mx-auto px-4 lg:px-8 pb-8 sm:pt-8 lg:py-12">
      <JsonLd
        data={productJsonLd({
          slug: product.slug,
          title: product.display_title,
          description: seoDescription,
          images: (product.display_images as string[] | null) ?? [],
          // Ekranda 314,93 yazarken yapısal veride 449,90 duruyordu; Merchant
          // Center'ın "fiyat uyuşmazlığı" ret sebebi tam olarak budur.
          // Basılan fiyat müşterinin GERÇEKTEN ödediği fiyattır.
          price: kampanyaliFiyat ?? listeFiyati,
          // Sayfada üstü çizili ne yazıyorsa yapısal veride de o basılır.
          // Kampanya kapalıyken özel fiyatlı üründe display_price üstü çizili
          // görünüyor ama ListPrice hiç basılmıyordu (Faz 11F denetimi).
          listPrice: kampanyaliFiyat
            ? listeFiyati
            : mergedProduct.override_price && mergedProduct.override_price < product.display_price
              ? product.display_price
              : null,
          stock,
          barcode: product.trendyol_barcode ?? null,
          category: product.trendyol_category ?? null,
          material,
          rating: product.avg_rating ?? null,
          reviewCount: product.review_count ?? null,
          // Faz 11F: fiyatın gerçekten o hâle geldiği an — kampanyalıysa
          // kampanyanın başlangıcı, değilse son senkron (fiyat orada
          // doğrulandı), o da yoksa ürünün eklendiği tarih.
          priceValidFrom: kampanyaliFiyat
            ? (vitrinIndirimi?.baslangic ?? product.last_synced_at ?? product.created_at ?? null)
            : (product.last_synced_at ?? product.created_at ?? null),
          // İndirimli fiyat kampanya bitince geçersizdir.
          campaignEndsAt: kampanyaliFiyat ? (vitrinIndirimi?.bitis ?? null) : null,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Ana Sayfa', path: '/' },
          { name: 'Ürünler', path: '/urunler' },
          { name: product.display_title, path: `/urun/${slug}` },
        ])}
      />

      {/* Görünür breadcrumb — JSON-LD BreadcrumbList ile eşlenik. Telefonda
          basılmaz: 72 px'lik satır fotoğrafı aşağı itiyordu; yerine başlığın
          üstündeki "‹ Kategori" bağlantısı var. */}
      <nav aria-label="breadcrumb" className="mb-6 hidden sm:flex flex-wrap items-center gap-1.5 text-[12px] font-body text-muted">
        <Link prefetch={false} href="/" className="inline-block py-2.5 -my-2.5 hover:text-ink transition-colors">Ana Sayfa</Link>
        <span aria-hidden>/</span>
        <Link prefetch={false} href="/urunler" className="inline-block py-2.5 -my-2.5 hover:text-ink transition-colors">Ürünler</Link>
        <span aria-hidden>/</span>
        <span className="text-ink truncate max-w-[320px]">{product.display_title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-10 lg:gap-20">
        {/* Görsel galerisi — geniş ekranda yazı sütunu kayarken yerinde kalır
            (yalnız CSS); eskiden uzun sağ sütunun yanında ~580 px boşluk vardı. */}
        <div className="lg:sticky lg:top-20 lg:self-start">
          <ProductImageGallery
            images={product.display_images || []}
            title={product.display_title}
            morphAd={String(product.id)}
          />
        </div>

        {/* Ürün bilgisi */}
        <div>
          {/* Kategori · malzeme — ince eyebrow hissiyatında (tek kanonik yer) */}
          <p className="font-body text-[12px] font-semibold uppercase tracking-[0.14em] text-accent-deep">
            {kategoriYolu ? (
              <Link
                prefetch={false}
                href={kategoriYolu.href}
                className="-my-3 inline-flex items-center py-3 transition-colors hover:text-ink"
              >
                <ChevronLeft size={14} strokeWidth={1.75} aria-hidden className="-ml-1 mr-0.5 sm:hidden" />
                {kategoriYolu.title}
              </Link>
            ) : (
              markaKategorisi(product.trendyol_category)
            )}
            {material && <span> · {material}</span>}
          </p>

          <h1 className="mt-2 font-heading text-[26px] sm:text-[34px] lg:text-[40px] font-medium text-ink leading-[1.16] lg:leading-[1.12]">
            {product.display_title}
          </h1>

          {/* Seçenekler (Faz 11A): hem bedenli hem görselle ayrışan gruplar artık
              SATIN ALMA SÜTUNUNDA, fiyatın üstünde. Görselle ayrışanlar eskiden
              galerinin altında, kararın verildiği yerin dışında kalıyordu —
              müşteri diğer rengi göremeden fiyata bakıyordu. */}
          <ProductVariants
            members={variantMembers}
            currentId={product.id}
            variant={useLabels ? 'chips' : 'thumbnails'}
            yuzuk={kategoriYolu?.title === 'Yüzük'}
          />

          {/* Fiyat — tarayıcıda çizilir (14 Kas 2026): sayfa önbellekten geldiği için
              kampanyanın bitişi sepetle aynı kaynaktan (KampanyaSaglayici) izlenir. */}
          <UrunFiyati
            listeFiyati={listeFiyati}
            ustCiziliFiyat={
              mergedProduct.override_price && mergedProduct.override_price < product.display_price
                ? Number(product.display_price)
                : null
            }
          />

          {/* Tek rozet: Son 1 adet > elle girilen badge > Yeni */}
          {stock > 0 ? (
            badge && (
              <p className="mt-3">
                <span className="bg-surface border border-accent-line text-accent-deep text-[11px] px-2.5 py-1 font-body font-medium uppercase tracking-[0.12em] rounded-[2px]">
                  {badge.label}
                </span>
              </p>
            )
          ) : (
            <div className="mt-4 border border-line bg-surface-muted text-ink text-[14px] font-body px-4 py-3 text-center">
              Tükendi — Bu ürün şu anda mevcut değil
            </div>
          )}

          {/* Sepete ekle — yapışkan çubuk bu bloğun görünürlüğünü izler */}
          <div className="mt-5 lg:mt-7 flex items-stretch gap-3" id={BUY_BLOCK_ID}>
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

          {/* Söz listesi (24 Kas 2026 tasarım denetimi): teslim, iade, hediye ve
              ödeme TEK listede, satır başına tek söz. Eskiden 10 px'lik dört
              parçalı şerit, ayrı teslim satırı ve ayrı hediye kutusu vardı;
              ödemenin nasıl alındığı ise ürün sayfasında hiç yazmıyordu.
              Metinler tek kaynaklardan: lib/shipping (kargo, süre, tarih),
              lib/legal/sozlesme (cayma süresi), lib/metin/guven (ödeme).
              Havale indirimi burada YAZMAZ — sepette ve ödeme adımında görünür. */}
          <ul className="mt-5 divide-y divide-line border-y border-line font-body">
            <li className="flex items-start gap-3 py-3">
              <Truck size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-accent-deep" aria-hidden />
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink">{FREE_SHIPPING_LABEL}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-muted">Alt sınır yok. {GONDERIM_BOLGESI}.</p>
              </div>
            </li>
            {stock > 0 && (
              <li className="flex items-start gap-3 py-3">
                <CalendarDays size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-accent-deep" aria-hidden />
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-ink">
                    Tahmini teslim: <TahminiTeslim ilk={tahminiTeslimEtiketi()} />
                  </p>
                  <p className="mt-0.5 text-[13px] leading-snug text-muted">
                    Siparişiniz {HAZIRLIK_LABEL} içinde kargoya verilir.
                  </p>
                </div>
              </li>
            )}
            <li className="flex items-start gap-3 py-3">
              <RotateCcw size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-accent-deep" aria-hidden />
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink">{CAYMA_SURESI_GUN} gün içinde iade</p>
                <p className="mt-0.5 text-[13px] leading-snug text-muted">
                  Sebep göstermeniz gerekmez; iade kargo ücreti bize aittir.
                </p>
              </div>
            </li>
            {/* Hediye satırı — görsel panelden (Faz 11D), boşsa eski dosya */}
            <li className="flex items-start gap-3 py-3">
              <span className="relative mt-0.5 h-10 w-10 shrink-0 overflow-hidden rounded-[3px] bg-surface-muted">
                <Image
                  src={hediyeGorseli}
                  unoptimized
                  alt="NB Steelora hediye kutusu"
                  fill
                  className="object-cover"
                  sizes="40px"
                />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink">Hediye kutusu ve hediye notu</p>
                <p className="mt-0.5 text-[13px] leading-snug text-muted">
                  Her siparişte ücretsiz. Notunuzu ödeme adımında yazarsınız.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3 py-3">
              <ShieldCheck size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-accent-deep" aria-hidden />
              <div className="min-w-0">
                <p className="text-[14px] font-medium text-ink">Güvenli ödeme</p>
                <p className="mt-0.5 text-[13px] leading-snug text-muted">{odemeGuvenceSatiri(kartAcik)}</p>
              </div>
            </li>
          </ul>

          {/* Trendyol satıcı puanı — karar düğmesinin altındaki güven katmanı.
              Yalnız herkese açık, tarihli veri; JSON-LD'ye girmez. */}
          {saticiPuani && <SaticiPuaniKarti veri={saticiPuani} className="mt-5" />}

          {/* WhatsApp — telefonda yüzen düğme bu sayfada basılmıyor; kanal burası. */}
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-[4px] border border-line-strong px-6 font-body text-[14px] font-medium text-ink transition-colors hover:border-ink"
          >
            Sorunuz mu var? WhatsApp&apos;tan yazın
          </a>

          {/* Bilgi sekmeleri */}
          <ProductAccordion
            sections={[
              {
                title: 'Ürün açıklaması',
                content: hasOverrideDescription ? (
                  <div dangerouslySetInnerHTML={{ __html: iddiaTemizle(product.override_description) }} />
                ) : hasContent(cleaned) ? (
                  <div className="space-y-3">
                    {cleaned.paragraphs.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                    {cleaned.bullets.length > 0 && (
                      <ul className="space-y-1.5 pt-1">
                        {cleaned.bullets.map((bullet) => (
                          <li key={bullet} className="flex items-start gap-2">
                            <span className="text-accent-line leading-none mt-1">•</span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : (
                  <p className="text-muted">Bu ürün için açıklama bulunmuyor.</p>
                ),
              },
              {
                title: 'Malzeme ve bakım',
                content: (
                  <div className="space-y-2">
                    {material && (
                      <p>
                        <span className="text-ink font-medium">Malzeme:</span> {material}
                        {malzemeNotu && <> — {malzemeNotu}</>}
                      </p>
                    )}
                    {/* Ölçüler (Faz 11A): YALNIZ ürünün kendi yayın metninde
                        açık bir ölçü varsa basılır. Trendyol'da uzunluk/ağırlık
                        özniteliği yok (513 üründe ölçüldü) — olmayan ölçü
                        uydurulmaz, satır hiç basılmaz. */}
                    {olcu && (
                      <p>
                        <span className="text-ink font-medium">Ölçüler:</span> {olcu}
                      </p>
                    )}
                    <p>{materialCare(product.material_type)}</p>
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
                        Kargo ve İade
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
                    {sssUrun(product.material_type, kartAcik).map((s) => (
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
        </div>
      </div>

      {/* Yorumlar */}
      <ReviewList productId={product.id} />

      {/* İlgili Ürünler */}
      <RelatedProducts
        productId={product.id}
        category={product.trendyol_category || ''}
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
