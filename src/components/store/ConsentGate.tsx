'use client'

import { useEffect, useState, type ComponentType } from 'react'
import { useVitrinYolu } from '@/hooks/useVitrinYolu'
import { CONSENT_COOKIE, CONSENT_VERSION } from '@/lib/analytics/rizaSurumu'


/**
 * Rıza bandının yükleme kapısı (Faz 12 cilası).
 *
 * Bandın kodu ilk yük paketinden çıkarıldı: bu kapı yalnız çerezi okur ve
 * gerçekten gösterilecekse bandı ayrı bir parça olarak indirir. Rıza kararını
 * vermiş ziyaretçi bandın kodunu HİÇ indirmez; kararsız ziyaretçide de ilk
 * boyamadan sonra gelir.
 *
 * `next/dynamic` yerine düz `import()` kullanılır — dynamic'in kendi çalışma
 * zamanı, kazandırdığından fazlasını geri ekliyordu (ölçüldü: +3,5 KB).
 *
 * 22 Ara 2026: bant sepet ve ödeme sayfasında kendiliğinden durmaz. Telefonda
 * toplam çubuğuyla birlikte ekranın üçte birini kapatıp formu örtüyordu. Karar
 * verilmemiş ziyaretçide zaten hiçbir ek ölçüm başlamaz; bant diğer sayfalarda
 * olduğu gibi geri gelir, alt bilgideki bağlantı burada da açar. Bant sökülmez,
 * gizlenir: sökülüp yeniden takılınca kararını vermiş ziyaretçiye ayarlar
 * paneli kendiliğinden açılıyordu.
 */
export default function ConsentGate() {
  const [Banner, setBanner] = useState<ComponentType | null>(null)
  const [elleAcildi, setElleAcildi] = useState(false)
  const odemede = /^\/(odeme|sepet|siparis-tamamlandi)/.test(useVitrinYolu())

  useEffect(() => {
    const yukle = () => {
      import('./ConsentBanner')
        .then((m) => setBanner(() => m.default))
        .catch(() => {})
    }

    // Ham çerez okuması — parseConsent'i (ve metinleri) buraya taşımıyoruz ki
    // kapı olabildiğince küçük kalsın; sürüm eşleşmesi yeterli bir sinyal.
    const ham = document.cookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${CONSENT_COOKIE}=`))

    const kararVerilmis = Boolean(
      ham && decodeURIComponent(ham).includes(`"version":"${CONSENT_VERSION}"`)
    )
    // Kararsız ziyaretçide bandı boşta indir: ilk boyamayı bloklamaz.
    if (!kararVerilmis) {
      if ('requestIdleCallback' in window) {
        ;(window as any).requestIdleCallback(yukle, { timeout: 2000 })
      } else {
        setTimeout(yukle, 400)
      }
    }

    // Footer'daki «Çerez tercihleri» bağlantısı bandı sonradan da açabilir.
    const ac = () => {
      setElleAcildi(true)
      yukle()
    }
    window.addEventListener('nb:consent-ac', ac)
    return () => window.removeEventListener('nb:consent-ac', ac)
  }, [])

  if (!Banner) return null
  return (
    <div hidden={odemede && !elleAcildi}>
      <Banner />
    </div>
  )
}
