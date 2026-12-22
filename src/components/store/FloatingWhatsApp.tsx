'use client'

import { useEffect, useState } from 'react'
import { useVitrinYolu } from '@/hooks/useVitrinYolu'
import { WHATSAPP_URL } from '@/lib/contact'

/**
 * Faz 11B — ölçülen üç kusur:
 *  1) Mobilde 56px balon kart fiyatlarının ve ürün sayfasındaki akordeon
 *     oklarının üstüne biniyordu. Mobilde 48px'e indi (dokunma hedefi yine
 *     ≥44px) ve fiyatlarla kesişimi ölçümle sıfırlandı.
 *
 *     ÜRÜN SAYFASINDA MOBİLDE HİÇ BASILMIYOR: küçültmek yetmedi — akordeon
 *     satırları tam genişlikte ve okları tam sağda; balon nereye konursa
 *     konsun bir satırın dokunma alanını çalıyordu. Ölçüm: "Malzeme & Bakım"
 *     okunun merkezine dokunmak akordeonu açmıyor, WhatsApp'ı açıyordu.
 *     Ürün sayfasının satın alma sütununda zaten "Sorunuz mu var?
 *     WhatsApp'tan yazın" düğmesi var, yani kanal kapanmıyor. Masaüstünde
 *     yer sorunu yok, balon orada duruyor.
 *  2) Yapışkan satın alma çubuğu görünürken çubuğun ÜSTÜNE konumlanır —
 *     bu zaten globals.css'te vardı, ölçü çubuk yüksekliğine göre düzeltildi.
 *     Hem çubuk hem çerez bandı ötelemesi artık TRANSFORM ile: `bottom`
 *     değiştirmek düzen kaymasıydı (ölçüldü: CLS 0.0070'in tamamı bu
 *     düğmeydi, çerez bandı açılınca 766 → 627'ye sıçrıyordu).
 *  3) Ödeme sayfasında hiç görünmez: ödeme akışının ortasında sohbete
 *     çağırmak dikkat dağıtıyor. 22 Ara 2026: sipariş sonu ve kargo takip
 *     sayfalarında da görünmez; çerez bandı açıkken "Açıklama kopyala"
 *     düğmesinin üstüne biniyor, kopyalamak isteyen WhatsApp'a gidiyordu.
 *     O sayfalarda WhatsApp metin bağlantısı olarak durur.
 *
 * Faz 12: balon WhatsApp yeşilindeydi — fildişi/altın paletin içinde tek
 * yabancı renkti ve her ekranda göze o giriyordu. Marka mürekkebine alındı,
 * simge beyaz (WhatsApp tek renk kullanıma izin verir). Hover'daki büyüme
 * kaldırıldı; imza hareket dili yalnız basışta küçülme.
 */
export default function FloatingWhatsApp() {
  const yol = useVitrinYolu()
  // 24 Kas 2026 tasarım denetimi: balon telefonda okunan satırların sonuna
  // biniyordu (ana sayfa, yardım sayfaları). Aşağı kayarken — yani okurken —
  // çekilir, yukarı kayınca geri gelir. 22 Ara 2026: sayfanın başında da
  // çekilidir; ana sayfanın ilk ekranında iade güvencesinin üstüne biniyordu.
  // Yalnız transform + opacity (globals.css); geniş ekranda yok sayılır.
  const [cekildi, setCekildi] = useState(true)
  useEffect(() => {
    let son = window.scrollY
    let kare = 0
    const olc = () => {
      kare = 0
      const y = window.scrollY
      if (Math.abs(y - son) < 8) return
      setCekildi(y <= 240 || y > son)
      son = y
    }
    const dinle = () => {
      if (!kare) kare = requestAnimationFrame(olc)
    }
    window.addEventListener('scroll', dinle, { passive: true })
    return () => {
      window.removeEventListener('scroll', dinle)
      if (kare) cancelAnimationFrame(kare)
    }
  }, [])
  // Sınıfla gizlenir, `return null` ile değil: ortak 404 belgesi ilk gelen adresle
  // önbelleğe girer; HTML adrese göre değişirse öbür adreslerde React #418 verir.
  const hicGosterme = /^\/(odeme|siparis-tamamlandi|kargo-takip)/.test(yol)
  // 24 Kas 2026 tasarım denetimi: telefonda balon liste sayfalarında sağ
  // sütundaki kartların "sepete ekle" düğmesinin, fiyatların ve iletişim
  // formunun ilk alanının üstüne biniyordu. Ürün sayfasındaki kural bu
  // sayfalara da genişledi; kanal kapanmıyor — menüde "WhatsApp'tan yazın"
  // satırı, ürün sayfasında düğme, alt bilgide bağlantı var. Masaüstü aynı.
  // 22 Ara 2026: üyelik sayfaları da; balon "Giriş yap" düğmesini ve şifre
  // alanını örtüyordu.
  const telefondaGizli =
    /^\/(urun\/|urunler|kategori\/|koleksiyon\/|arama|favorilerim|sepet|iletisim|giris|kayit|sifremi-unuttum|hesabim)/.test(yol)

  return (
    // whatsapp-fab: yapışkan satın alma çubuğu göründüğünde buton yukarı kayar
    // (globals.css) — yoksa çubuğun Sepete Ekle düğmesini örtüyor.
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      data-cekildi={cekildi ? 'true' : undefined}
      className={`whatsapp-fab fixed bottom-5 right-4 z-40 h-12 w-12 items-center justify-center rounded-full bg-ink text-bg shadow-lg transition-colors hover:bg-accent-deep hover:shadow-xl sm:bottom-6 sm:right-6 sm:h-14 sm:w-14 ${
        hicGosterme ? 'hidden' : telefondaGizli ? 'hidden sm:flex' : 'flex'
      }`}
      aria-label="WhatsApp ile iletişim"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current sm:h-7 sm:w-7">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    </a>
  )
}
