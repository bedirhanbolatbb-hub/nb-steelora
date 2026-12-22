'use client'

import Link from 'next/link'
import OdemeyeGecYazisi from './OdemeyeGecYazisi'
import { useVitrinYolu } from '@/hooks/useVitrinYolu'
import { useCart } from '@/hooks/useCart'
import { useKlavyeAcik } from '@/hooks/useKlavyeAcik'
import { useSepetPaneli } from '@/hooks/useSepetPaneli'
import { odemeYoluYaz } from '@/lib/analytics/odemeYolu'

/**
 * Çubuğun içi: solda sepet (dokununca çekmece), sağda ödeme. Ürün sayfasındaki
 * yapışkan çubuk da ürün sepetteyken AYNI satırı basar. Tutar yazmaz: indirim
 * sunucuda hesaplanır, çekmecedekiyle çelişen ikinci bir tutar olmasın.
 */
export function SepetCubuguSatiri({ etkin = true }: { etkin?: boolean }) {
  const adet = useCart((s) => s.items.reduce((t, i) => t + i.quantity, 0))
  const panelAc = useSepetPaneli((s) => s.ac)
  return (
    <div className="flex items-center gap-3 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={panelAc}
        tabIndex={etkin ? 0 : -1}
        className="min-h-[48px] min-w-0 flex-1 text-left font-body"
      >
        <span className="block text-[15px] font-medium leading-tight text-ink">Sepetinizde {adet} ürün</span>
        <span className="mt-0.5 block text-[13px] leading-tight text-ink-soft underline underline-offset-4">
          Sepeti görün
        </span>
      </button>
      <Link
        prefetch={false}
        href="/odeme"
        onClick={() => odemeYoluYaz('cubuk')}
        tabIndex={etkin ? 0 : -1}
        className="basis flex min-h-[48px] min-w-[160px] shrink-0 items-center justify-center rounded-[4px] border border-ink bg-ink px-4 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white"
      >
        <OdemeyeGecYazisi kisa />
      </Link>
    </div>
  )
}

/**
 * Bu sayfalarda çubuk yok: ürün sayfasının kendi çubuğu var; sepet, ödeme ve
 * sonrası zaten yolun içinde; giriş, üyelik ve hesapta müşteri başka bir işte.
 */
const GIZLI = /^\/(urun\/|sepet|odeme|siparis|giris|kayit|sifremi|hesabim|kargo-takip|cayma-formu|auth)/

/**
 * Telefonda sepet çubuğu (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: sepet çekmecesini kapatan ya da ertesi gün dönen müşteriye
 * sepetini hatırlatan tek şey köşedeki 18 px'lik rozetti; gezinirken ödemeye
 * dönen kalıcı bir yol yoktu. Üç haftada sepete ürün koyan 11 kişiden hiçbiri
 * ödeme sayfasını açmadı.
 *
 * Yalnız sepet doluyken vardır; çekmece/menü/arama açıkken ve yazarken çekilir
 * (globals.css `.sticky-buy` kuralları: çerez bandı, WhatsApp düğmesi ve alt
 * bilgi payı da oradan).
 */
export default function SepetCubugu() {
  const yol = useVitrinYolu()
  const dolu = useCart((s) => s.items.length > 0)
  const klavye = useKlavyeAcik()
  if (!dolu || GIZLI.test(yol)) return null
  return (
    <div
      className="sticky-buy fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur-sm lg:hidden"
      data-show={klavye ? 'false' : 'true'}
      role="region"
      aria-label="Sepetiniz"
    >
      <SepetCubuguSatiri etkin={!klavye} />
    </div>
  )
}
