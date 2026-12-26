import Link from 'next/link'
import { urunUstSayfalari } from '@/lib/catalog/categories'

/** Uzun ölçü cümlesi ("ölçü yaklaşık 3,7 cm boyunda, 2 cm eninde") satırı doldurur; "Ürün bilgileri"nde yazar. */
const PARCA_AZAMI = 26

const kucukBaslat = (m: string) => m.charAt(0).toLocaleLowerCase('tr-TR') + m.slice(1)

/**
 * Adın altındaki tek sakin satır: "Altın rengi · kaplama pirinç · çivisi …"
 * (27 Ara 2026). Eskiden kategori ve malzeme adın üstünde büyük harfli ayrı bir
 * satırdı, renk hem adda hem altında yazıyordu. Malzeme hep görünür kalır ve aynı
 * malzemedeki ürünlerin listesini açar.
 */
export default function AltSatir({
  urun,
  renk,
  kunye,
  malzeme,
}: {
  urun: Parameters<typeof urunUstSayfalari>[0]
  /** Başlıktan ayrılan metal rengi. */
  renk: string | null
  kunye: string
  malzeme: string | null
}) {
  const yol = urunUstSayfalari(urun).malzeme?.path
  const kunyeParcalari = kunye.split(' · ').filter((x, i) => x && (i === 0 || x.length <= PARCA_AZAMI))
  // Künye rengi zaten yazıyorsa ("Altın rengi, zirkon taş detaylı") başlıktan gelen yinelenmez.
  const renkVar = !!renk && kunyeParcalari[0]?.toLocaleLowerCase('tr-TR').startsWith(renk.toLocaleLowerCase('tr-TR'))
  const parcalar = renk && !renkVar ? [renk, ...kunyeParcalari] : kunyeParcalari
  if (!parcalar.length && !malzeme) return null
  const yazi = parcalar.map((x, i) => (i ? kucukBaslat(x) : x)).join(' · ')
  const malzemeYazisi = malzeme && (yazi ? kucukBaslat(malzeme) : malzeme)

  return (
    <p className="mt-2 font-body text-[14px] leading-[1.45] text-ink-soft lg:mt-3 lg:text-[15px]">
      {yazi}
      {malzemeYazisi && (
        <>
          {yazi && ' · '}
          {yol ? (
            <Link prefetch={false} href={yol} className="-my-3 inline-block py-3 transition-colors hover:text-ink">
              {malzemeYazisi}
            </Link>
          ) : (
            malzemeYazisi
          )}
        </>
      )}
    </p>
  )
}
