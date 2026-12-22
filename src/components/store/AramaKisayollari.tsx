'use client'

import Link from 'next/link'
import KatmanBaglantisi from '@/components/store/KatmanBaglantisi'

const KISAYOLLAR = [
  { href: '/koleksiyon/charm-bileklikler', ad: 'Charm bileklik' },
  { href: '/kategori/celik-kolye', ad: 'Çelik kolye' },
  { href: '/arama?q=harf%20kolye', ad: 'Harf kolye' },
  { href: '/kategori/setler', ad: 'Hediye setleri' },
  { href: '/kategori/halhal', ad: 'Halhal' },
  { href: '/kategori/erkek', ad: 'Erkek' },
]

/**
 * Müşterinin eli boş kaldığı yerlerde gösterilen yollar: boş arama penceresi,
 * sonuçsuz arama, boş sepet ve boş ödeme sayfası. Pencerede `kapat` verilir:
 * bağlantı katmandan sayfaya geçer.
 */
export default function AramaKisayollari({ kapat }: { kapat?: () => void }) {
  const sinif =
    'inline-flex min-h-[44px] items-center rounded-[4px] border border-line-strong px-4 font-body text-[14px] text-ink transition-colors hover:border-ink'
  return (
    <div>
      <p className="font-body text-[12px] font-semibold uppercase tracking-[0.1em] text-ink">Kısayollar</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {KISAYOLLAR.map((k) =>
          kapat ? (
            <KatmanBaglantisi key={k.href} href={k.href} kapat={kapat} className={sinif}>
              {k.ad}
            </KatmanBaglantisi>
          ) : (
            <Link key={k.href} href={k.href} prefetch={false} className={sinif}>
              {k.ad}
            </Link>
          )
        )}
      </div>
    </div>
  )
}
