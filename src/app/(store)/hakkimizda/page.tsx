import type { Metadata } from 'next'
import JsonLd from '@/components/seo/JsonLd'
import KirintiYolu from '@/components/seo/KirintiYolu'
import { webPageJsonLd, sayfaUstVerisi } from '@/lib/seo'
import Image from 'next/image'
import { FREE_SHIPPING_LABEL, HAZIRLIK_LABEL, TASIMA_LABEL } from '@/lib/shipping'
import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'
import { getSiteContent } from '@/lib/supabase/content'
import { isRemoteMedia, IMAGE_QUALITY } from '@/lib/images'

/** Sayfa açıklaması tek yerde: meta description ile şema aynı cümleyi taşır. */
const HAKKIMIZDA_ACIKLAMA = `NB Steelora, Mersin'den satış yapan tescilli takı markasıdır. 316L paslanmaz çelik ve kaplama takılar, hediye kutusunda gönderim, ${CAYMA_SURESI_GUN} gün iade.`

export const metadata: Metadata = sayfaUstVerisi({
  baslik: 'Hakkımızda',
  aciklama: HAKKIMIZDA_ACIKLAMA,
  yol: '/hakkimizda',
})

/**
 * Hakkımızda — fotoğraf slotlu şablon (Faz 11B).
 *
 * Sayfa tamamen yazıydı: markayı anlatan bir sayfada tek bir fotoğraf yoktu.
 * İki slot açıldı (atölye/kurucu + hediye paketi). Görseller site_content'ten
 * okunur ve PANELDEN yüklenir (Site Metinleri → "Hakkımızda — fotoğraflar").
 *
 * YER TUTUCU BASILMAZ: görsel boşken o bölüm tek sütun olarak, dengeli
 * biçimde durur. Stok fotoğraf ya da "görsel yakında" kutusu konmaz — olmayan
 * şeyin yerini doldurmak, sayfayı eksik göstermekten daha kötü.
 *
 * Kutu metni renk SÖYLEMEZ: kutu pembe + altın yaldız baskılı ama bu bilgi
 * koda gömülmez; fotoğrafı BB yükleyince kendisi anlatır.
 */
export default async function HakkimizdaPage() {
  const icerik = await getSiteContent()
  const atolyeGorseli = (icerik.hakkimizda_gorsel_atolye || '').trim()
  const paketGorseli = (icerik.hakkimizda_gorsel_paket || '').trim()

  return (
    <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-14 lg:py-20">
      <JsonLd
        data={webPageJsonLd({
          tip: 'AboutPage',
          ad: 'Hakkımızda',
          aciklama: HAKKIMIZDA_ACIKLAMA,
          path: '/hakkimizda',
        })}
      />
      <KirintiYolu
        adimlar={[
          { ad: 'Ana Sayfa', path: '/' },
          { ad: 'Hakkımızda', path: '/hakkimizda' },
        ]}
        className="mb-8"
      />
      <header className="max-w-[68ch] border-b border-line pb-8 mb-10">
        <p className="eyebrow">Marka</p>
        <h1 className="font-heading text-[38px] lg:text-[48px] font-medium text-ink leading-tight mt-2">
          Hakkımızda
        </h1>
      </header>

      {/* 22 Ara 2026: burada "her parça bir hikâye anlatır…" diyen kalıp söz vardı.
          Tanınmayan mağazada güveni taşıyan sayfa bu; ne yaptığımız yazıyor. */}
      <p className="font-heading text-[22px] lg:text-[26px] text-ink leading-relaxed mb-10 max-w-[68ch]">
        Seçiyor, tek tek kontrol ediyor, hediye kutusunda gönderiyoruz.
      </p>

      {/* ── Marka + atölye görseli ── */}
      <section className={atolyeGorseli ? 'grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14' : ''}>
        <div className="max-w-[68ch] space-y-6 text-[15px] font-body text-ink-soft leading-relaxed">
          <p>
            NB Steelora®, Mersin&apos;den tüm Türkiye&apos;ye satış yapan tescilli bir takı markasıdır
            (TÜRKPATENT tescil no 2025 163503). 316L paslanmaz çelik ve kaplama takıları kendi
            markamız altında seçip sunuyoruz; gelen her parçayı tek tek kontrol ediyor, hediye
            kutusunda kendimiz paketleyip gönderiyoruz. Satış, kargo, iade ve satış sonrası
            sorumluluğun tamamı bize aittir.
          </p>
          <h2 className="font-heading text-[22px] lg:text-[26px] font-medium text-ink pt-2">
            Nasıl çalışıyoruz
          </h2>
          <p>
            Her ürünün malzemesi kendi sayfasında yazar: 316L paslanmaz çelik, kaplama pirinç
            ya da boncuk. Gelen her parçayı kontrol eder, kusurlu olanı göndermeyiz.
          </p>
          {/* 30 Ara 2026: tek cümle, yalnız bu sayfada (ürün sayfasına ve alt bilgiye konmaz). */}
          <p>
            Trendyol mağazamızın siparişlerini ve stoklarını, yine kendi geliştirdiğimiz{' '}
            <a
              href="https://karpanel.app"
              className="text-accent-deep underline underline-offset-4 hover:text-ink transition-colors"
            >
              KarPanel
            </a>{' '}
            yazılımıyla takip ediyoruz.
          </p>
        </div>

        {atolyeGorseli && (
          <div className="relative aspect-[4/5] overflow-hidden rounded-[4px] bg-surface-muted">
            <Image
              src={atolyeGorseli}
              unoptimized={isRemoteMedia(atolyeGorseli)}
              alt="NB Steelora takıları"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 45vw"
              quality={IMAGE_QUALITY}
            />
          </div>
        )}
      </section>

      {/* ── Neden NB Steelora ── */}
      <h2 className="font-heading text-[22px] lg:text-[26px] font-medium text-ink mt-14 mb-4 pt-8 border-t border-line">
        Neden NB Steelora®?
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-6">
        {/* Faz 11A kapanış: burada "Sertifikalı Ürünler — tüm ürünlerimiz
            orijinallik sertifikası ile gönderilir" yazıyordu. Sertifika
            gönderilmiyor (BB kararı), yani karşılığı olmayan bir vaatti.
            Yerine ürünün gerçekten taşıdığı malzeme bilgisi kondu; "tüm
            ürünler" denmiyor çünkü katalogda kaplama ve boncuk parçalar da
            var — malzeme her ürünün kendi sayfasında yazılı. */}
        <div className="bg-surface-muted/30 p-6">
          <p className="text-[16px] font-heading text-ink mb-2">316L Paslanmaz Çelik</p>
          <p className="text-[14px] text-ink-soft">
            Çelik koleksiyonumuz 316L paslanmaz çeliktir; her ürünün malzemesi kendi
            sayfasında yazar.
          </p>
        </div>
        <div className="bg-surface-muted/30 p-6">
          <p className="text-[16px] font-heading text-ink mb-2">Satıcı Bilgileri Açık</p>
          <p className="text-[14px] text-ink-soft">
            Unvanımız, adresimiz ve ETBİS kaydımız İletişim sayfasında ve her sayfanın altında
            yazar. Ödemeler yalnızca bu unvan adına alınır.
          </p>
        </div>
        <div className="bg-surface-muted/30 p-6">
          <p className="text-[16px] font-heading text-ink mb-2">Ücretsiz Kargo</p>
          <p className="text-[14px] text-ink-soft">
            {FREE_SHIPPING_LABEL}. Siparişiniz {HAZIRLIK_LABEL} içinde kargoya verilir; kargo{' '}
            {TASIMA_LABEL} içinde teslim eder.
          </p>
        </div>
        <div className="bg-surface-muted/30 p-6">
          <p className="text-[16px] font-heading text-ink mb-2">{CAYMA_SURESI_GUN} Gün İade</p>
          <p className="text-[14px] text-ink-soft">
            Teslimden sonraki {CAYMA_SURESI_GUN} gün içinde, sebep göstermeden iade edebilirsiniz. İade kargo
            ücreti bize aittir.
          </p>
        </div>
      </div>

      {/* ── Hediye paketi + görseli ── */}
      <section
        className={`mt-14 pt-8 border-t border-line ${
          paketGorseli ? 'grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-14' : ''
        }`}
      >
        {paketGorseli && (
          <div className="relative aspect-[4/3] overflow-hidden rounded-[4px] bg-surface-muted lg:order-2">
            <Image
              src={paketGorseli}
              unoptimized={isRemoteMedia(paketGorseli)}
              alt="NB Steelora hediye paketi"
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
              quality={IMAGE_QUALITY}
            />
          </div>
        )}
        <div className="max-w-[68ch] lg:order-1">
          <h2 className="font-heading text-[22px] lg:text-[26px] font-medium text-ink">
            Kutusundan çıktığı an
          </h2>
          <p className="mt-4 text-[15px] font-body text-ink-soft leading-relaxed">
            Her sipariş ücretsiz hediye kutusunda özenle paketlenir; ayrıca ücret ya da seçim
            gerekmez. Ödeme adımında bırakacağınız not paketin içine konur.
          </p>
        </div>
      </section>

      {/* ── İletişim ── */}
      <div className="max-w-[68ch] text-[15px] font-body text-ink-soft leading-relaxed">
        <h2 className="font-heading text-[22px] lg:text-[26px] font-medium text-ink mt-14 mb-4 pt-8 border-t border-line">
          İletişim
        </h2>
        <p>
          Sorularınız ve önerileriniz için bize{' '}
          <a href="mailto:info@nbsteelora.com" className="text-accent-deep underline underline-offset-4 hover:text-ink transition-colors">
            info@nbsteelora.com
          </a>{' '}
          adresinden ulaşabilirsiniz.
        </p>
      </div>
    </div>
  )
}
