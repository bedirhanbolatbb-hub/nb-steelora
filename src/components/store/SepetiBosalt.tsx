'use client'

import { useEffect } from 'react'
import { useCart } from '@/hooks/useCart'

/** Sepeti boşaltılmış son siparişin numarası (yalnız bu tarayıcıda). */
const ANAHTAR = 'nb-bosaltilan'

/**
 * Kartla ödeme onaylandıktan sonra sepeti boşaltır (12 Kasım 2026).
 *
 * Kart akışında sepet ödeme ekranında BOŞALTILMAZ: ödeme yarıda kalırsa
 * (banka onayı reddedildi, müşteri vazgeçti) müşteri aynı sepetle yeniden
 * dener. Bu bileşen yalnız sunucunun ödendiğini doğruladığı siparişin
 * teşekkür sayfasında çizilir (bkz. siparis-tamamlandi).
 *
 * Her sipariş için BİR KEZ (22 Ara 2026): telefon açık kalan sekmeyi kendi
 * yeniden yüklüyor; eski teşekkür sayfası müşterinin yeni sepetini siliyordu.
 */
export default function SepetiBosalt({ siparisNo }: { siparisNo: string }) {
  const clearCart = useCart((d) => d.clearCart)
  useEffect(() => {
    try {
      if (localStorage.getItem(ANAHTAR) === siparisNo) return
      localStorage.setItem(ANAHTAR, siparisNo)
    } catch {
      /* depolama kapalıysa sepet de kalıcı değildir; boşaltmak zararsız */
    }
    clearCart()
  }, [clearCart, siparisNo])
  return null
}
