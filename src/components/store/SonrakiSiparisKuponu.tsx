'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * Teslim edilen siparişten doğan kişisel kupon (22 Ara 2026) — Hesabım ve kargo
 * takip sonucunda. Kod e-postayla yalnız ticari ileti onayı verene gidiyor;
 * diğer müşteriler onu burada görür (lib/kuponlar/ikinciSiparis).
 */
export default function SonrakiSiparisKuponu({
  kod,
  deger,
  minSepet,
  sonGun,
  className,
}: {
  kod: string
  deger: string
  minSepet: string | null
  sonGun: string | null
  className?: string
}) {
  const [kopyalandi, setKopyalandi] = useState(false)
  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(kod)
      setKopyalandi(true)
      setTimeout(() => setKopyalandi(false), 1800)
    } catch {
      /* pano izni yoksa kod zaten seçilebilir metin */
    }
  }
  const kosullar = [
    'Bir kez, bu siparişteki e-posta adresiyle kullanılır',
    minSepet && `${minSepet} ve üzeri sepetlerde geçerlidir`,
    sonGun && `${sonGun} tarihine kadar geçerlidir`,
  ].filter(Boolean)

  return (
    <div className={cn('border border-line bg-surface px-4 py-4', className)}>
      <p className="font-body text-[13px] text-ink-soft">Bir sonraki siparişiniz için {deger} indirim</p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <p className="price select-all text-[20px] text-ink">{kod}</p>
        <button
          type="button"
          onClick={kopyala}
          className="min-h-[44px] font-body text-[14px] text-accent-deep underline underline-offset-4 hover:text-ink"
        >
          {kopyalandi ? 'Kopyalandı' : 'Kodu kopyala'}
        </button>
      </div>
      <p className="mt-1 font-body text-[12px] leading-relaxed text-muted">{kosullar.join(' · ')}.</p>
    </div>
  )
}
