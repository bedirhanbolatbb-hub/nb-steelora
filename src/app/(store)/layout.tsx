import Navbar from '@/components/store/Navbar'
import Footer from '@/components/store/Footer'
import FloatingWhatsApp from '@/components/store/FloatingWhatsApp'
import HosGeldinKarti from '@/components/store/HosGeldinKarti'
import SepetCubugu from '@/components/store/SepetCubugu'
import RevealController from '@/components/motion/RevealController'
import ConsentGate from '@/components/store/ConsentGate'
import TarayiciDogrula from '@/components/store/TarayiciDogrula'
import SayfaGoruntuleme from '@/components/store/SayfaGoruntuleme'
import { getLayoutData } from '@/lib/layoutData'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import { KampanyaSaglayici } from '@/components/store/KampanyaContext'
import { UyelikTesvikSaglayici } from '@/components/store/UyelikTesvikContext'
import { uyelikTesvikiGetir } from '@/lib/campaigns/uyelikTesvikiOku'
import { GorselSaglayici } from '@/components/store/GorselContext'
import { yzGorselleri } from '@/lib/besleme/gorselListeleri'
import { gorselKimligi, odakPaketle } from '@/lib/gorsel/vitrinOdagi'
import { SaticiPuaniSaglayici } from '@/components/store/SaticiPuaniContext'
import { saticiPuaniOku } from '@/lib/metin/saticiPuani'
import type { Metadata } from 'next'

/**
 * Site sahipliği etiketleri: Pinterest (21 Ara 2026) ve Yandex (22 Ara 2026).
 * Kodlar panelden girilir (Site Metinleri → Sosyal hesaplar); yeni yayın
 * gerektirmez. Boşsa ya da biçimi tutmuyorsa etiket basılmaz. Veri vitrinin
 * ortak önbelleğinden gelir (getLayoutData) — ek sorgu yok.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { content } = await getLayoutData()
  const kod = (anahtar: string) => {
    const deger = (content[anahtar] || '').trim()
    return /^[a-z0-9]{8,64}$/i.test(deger) ? deger : null
  }
  const pinterest = kod('pinterest_dogrulama')
  const yandex = kod('yandex_dogrulama')
  return {
    other: {
      ...(pinterest ? { 'p:domain_verify': pinterest } : {}),
      ...(yandex ? { 'yandex-verification': yandex } : {}),
    },
  }
}

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Ortak vitrin verisi (banner + kupon + footer koleksiyon/sosyal) süreç içi
  // önbellekten gelir (Faz 9A) — istek yolunda kişiye özel tek iş auth kalır.
  const [veri, vitrinIndirimi, uyelikTesviki] = await Promise.all([
    getLayoutData(),
    vitrinIndirimiGetir(),
    uyelikTesvikiGetir(),
  ])

  // 14 Kas 2026: vitrin önbellekten verilir (ücretsiz plandaki sunucu süresi).
  // Bu yüzden burada istek başı hiçbir şey okunmaz: sayfa görüntüleme
  // tarayıcıdan ölçülür (SayfaGoruntuleme), hesap simgesinin hedefi tarayıcıda
  // oturum çerezine bakılarak seçilir (hooks/useOturumVar).

  return (
    // Faz 11A: sağlayıcı yalnız <main>'i sarıyordu; Navbar onun DIŞINDAydı.
    // Sepet paneli ve arama kutusu Navbar'ın içinde olduğu için ikisi de
    // kampanyayı hiç göremiyor, satırda liste fiyatını basıyordu — ürün
    // sayfası ₺314,93 derken panel ₺449,90 diyordu. Kabuğun tamamı sarıldı.
    <KampanyaSaglayici indirim={vitrinIndirimi}>
      <UyelikTesvikSaglayici tesvik={uyelikTesviki}>
      {/* Fotoğraf bilgisi: takıya yakınlaştırma ve yapay zekâ notu. */}
      <GorselSaglayici
        odaklar={odakPaketle(veri.content)}
        yapayZeka={[...yzGorselleri(veri.content.yz_gorselleri)].map(gorselKimligi).filter(Boolean).join(',')}
      >
      {/* 8 Kas 2026: Trendyol satıcı puanı — sepet paneli, /sepet ve ödeme
          buradan okur (lib/metin/saticiPuani; panel: Site Metinleri). */}
      <SaticiPuaniSaglayici veri={saticiPuaniOku(veri.content)}>
      {/* Klavye kullanan ziyaretçi her sayfada 13 durak geçmesin. */}
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-[4px] focus:bg-ink focus:px-4 focus:py-3 focus:font-body focus:text-[14px] focus:text-white"
      >
        İçeriğe geç
      </a>
      {/* Bant ekranın altında sabit; belgede başta durur ki klavyeyle ilk ona gelinsin. */}
      <ConsentGate />
      <Navbar
        bannerText={veri.bannerText}
        bannerColor={veri.bannerColor}
        ilkSiparisSeridi={veri.ilkSiparis?.serit ?? null}
        koleksiyonlar={veri.collections.map((c) => ({ slug: c.slug, name: c.name }))}
      />
      <main id="icerik" tabIndex={-1} className="flex-1 focus:shadow-none focus:outline-none">
        {children}
      </main>
      <Footer collections={veri.collections} content={veri.content} />
      <SepetCubugu />
      <FloatingWhatsApp />
      {/* 18 Ara 2026: üyelere özel indirim varken misafire bir kez, köşede. */}
      <HosGeldinKarti />
      <RevealController />
      <TarayiciDogrula />
      <SayfaGoruntuleme />
      </SaticiPuaniSaglayici>
      </GorselSaglayici>
      </UyelikTesvikSaglayici>
    </KampanyaSaglayici>
  )
}
