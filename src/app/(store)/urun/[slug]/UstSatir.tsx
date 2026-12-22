import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { markaKategorisi, urunUstSayfalari } from '@/lib/catalog/categories'

/**
 * Başlığın üstündeki satır: "‹ Kolye · 316L çelik" — kategori ve malzemenin tek
 * kanonik yeri. Telefonda kırıntı satırı yerine tek geri bağlantısı budur
 * (24 Kas 2026 tasarım denetimi). Malzeme yazısı aynı malzemedeki ürünlerin
 * listesini açar (22 Ara 2026).
 */
export default function UstSatir({
  urun,
  malzeme,
}: {
  urun: Parameters<typeof urunUstSayfalari>[0]
  /** Malzemenin adı; satışta olmayan üründe null. */
  malzeme: string | null
}) {
  const ust = urunUstSayfalari(urun)
  const bag = '-my-3 inline-flex items-center py-3 transition-colors hover:text-ink'
  return (
    // flex: bağlantı ile malzeme aynı hizada; satır içi kutu 3 px yukarı kayıyordu (22 Ara 2026).
    <p className="flex flex-wrap items-center font-body text-[12px] font-semibold uppercase tracking-[0.14em] text-accent-deep">
      {ust.kategori ? (
        <Link prefetch={false} href={ust.kategori.path} className={bag}>
          <ChevronLeft size={14} strokeWidth={1.75} aria-hidden className="-ml-1 mr-0.5 sm:hidden" />
          {ust.kategori.ad}
        </Link>
      ) : (
        markaKategorisi(urun.trendyol_category)
      )}
      {malzeme && (
        <>
          <span aria-hidden className="whitespace-pre">
            {' · '}
          </span>
          {ust.malzeme ? (
            <Link prefetch={false} href={ust.malzeme.path} className={bag}>
              {malzeme}
            </Link>
          ) : (
            malzeme
          )}
        </>
      )}
    </p>
  )
}
