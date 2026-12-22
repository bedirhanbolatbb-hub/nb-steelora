'use client'

import Link from 'next/link'
import OdemeyeGecYazisi from './OdemeyeGecYazisi'
import { useSepetPaneli } from '@/hooks/useSepetPaneli'
import { useCart } from '@/hooks/useCart'
import { odemeYoluYaz } from '@/lib/analytics/odemeYolu'
import type { Product } from '@/types'

interface AddToCartButtonProps {
  product: Product
  disabled: boolean
}

/* Çerçeve, renkleri kendisi değiştiren koyu modda düğmeyi zeminden ayırır. */
const DUGME =
  'basis flex min-h-[52px] items-center justify-center rounded-[4px] border border-ink hover:border-accent-deep font-body text-[13px] font-semibold uppercase tracking-[0.1em]'

/**
 * Ürün sayfasının satın alma düğmesi.
 *
 * 22 Ara 2026: ürün zaten sepetteyken düğme yine "Sepete Ekle" diyordu; çekmeceyi
 * kapatan müşteri ödemeye giden yolu bulamıyor, ikinci basış adedi sessizce
 * artırıyordu. Artık aynı satır ikiye bölünür: "Sepetinizde" (çekmeceyi açar) ve
 * "Ödemeye geç". Yükseklik değişmez, sayfa kaymaz. İlk düğme aynı öge kalır ki
 * klavye odağı yerini korusun.
 */
export default function AddToCartButton({ product, disabled }: AddToCartButtonProps) {
  const addItem = useCart((s) => s.addItem)
  const sepette = useCart((s) => s.items.some((i) => i.product.id === product.id)) && !disabled
  const panelAc = useSepetPaneli((s) => s.ac)

  const bas = () => {
    if (!sepette) addItem(product, 1, 'pdp')
    // Faz 11A: ekledikten sonra sepet paneli açılır — ödemeye giden yol
    // müşterinin kendi çabasına bırakılmasın.
    panelAc()
  }

  return (
    <div className="flex w-full gap-2">
      <button
        type="button"
        onClick={bas}
        disabled={disabled}
        className={`${DUGME} flex-1 ${
          sepette
            ? 'px-2 text-ink hover:text-accent-deep'
            : 'bg-ink px-6 text-white hover:bg-accent-deep hover:text-white disabled:cursor-not-allowed disabled:opacity-40'
        }`}
      >
        {disabled ? 'Stok Tükendi' : sepette ? 'Sepetinizde' : 'Sepete Ekle'}
      </button>
      {sepette && (
        <Link
          prefetch={false}
          href="/odeme"
          onClick={() => odemeYoluYaz('urun')}
          className={`${DUGME} flex-1 bg-ink px-2 text-white hover:bg-accent-deep hover:text-white`}
        >
          <OdemeyeGecYazisi kisa />
        </Link>
      )}
    </div>
  )
}
