'use client'

import { useState } from 'react'
import { formatPrice } from '@/lib/utils'
import { SUREN_ZIYARET, type HuniSatiri, type KisiHunisi } from '@/lib/analytics/kisiHunisi'
import { PCard } from '../_components/ui'
import UrunBaglantisi from '../_components/UrunBaglantisi'
import { gunSaat, sayi } from './bicim'

const KIRILIMLAR = [
  ['giris', 'Giriş sayfası'],
  ['kaynak', 'Kaynak'],
  ['cihaz', 'Cihaz'],
] as const

/** [alan, geniş ekran başlığı, telefon başlığı] */
const ADIMLAR: [Exclude<keyof HuniSatiri, 'ad'>, string, string][] = [
  ['ziyaretci', 'Ziyaretçi', 'Kişi'],
  ['urunGoren', 'Ürüne baktı', 'Ürün'],
  ['sepeteEkleyen', 'Sepete ekledi', 'Sepet'],
  ['odemeAcan', 'Ödemeyi açtı', 'Ödeme'],
  ['siparisVeren', 'Sipariş verdi', 'Sipariş'],
]

const SEPET_SATIRI = 15

/** Kişi bazlı iki kart (22 Ara 2026) — hesabı lib/analytics/kisiHunisi. */
export default function HuniKartlari({
  huni,
  adlar,
}: {
  huni: KisiHunisi
  adlar: Record<string, { ad: string; slug: string; gorsel?: string | null }>
}) {
  const [kirilim, setKirilim] = useState<(typeof KIRILIMLAR)[number][0]>('giris')
  const satirlar = huni[kirilim]
  const sepetler = huni.yarimSepetler
  const birakilan = sepetler.reduce((t, s) => t + s.tutar, 0)

  return (
    <>
      <PCard title="Nereden geldi, nereye kadar ilerledi">
        <div className="flex flex-wrap items-center gap-1.5 pb-3">
          {KIRILIMLAR.map(([anahtar, ad]) => (
            <button
              key={anahtar}
              type="button"
              onClick={() => setKirilim(anahtar)}
              aria-pressed={kirilim === anahtar}
              className={`min-h-[32px] rounded-[4px] border px-3 text-[12px] transition-colors ${
                kirilim === anahtar
                  ? 'border-[var(--p-ink)] bg-[var(--p-ink)] text-white'
                  : 'border-[var(--p-line)] bg-[var(--p-surface)] text-[var(--p-ink-soft)] hover:border-[var(--p-ink)]'
              }`}
            >
              {ad}
            </button>
          ))}
        </div>
        {satirlar.length === 0 ? (
          <p className="py-6 text-center text-[12px] text-[var(--p-muted)]">Bu dönemde veri yok.</p>
        ) : (
          <table className="w-full table-fixed text-[12px]">
            <thead>
              <tr className="border-b border-[var(--p-line)] text-[11px] text-[var(--p-muted)]">
                <th scope="col" className="w-[34%] py-2 pr-2 text-left font-normal">
                  {KIRILIMLAR.find(([k]) => k === kirilim)?.[1]}
                </th>
                {ADIMLAR.map(([alan, uzun, kisa]) => (
                  <th key={alan} scope="col" className="py-2 pl-2 text-right font-normal">
                    <span className="hidden sm:inline">{uzun}</span>
                    <span className="sm:hidden">{kisa}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...satirlar, ...(huni.toplam ? [huni.toplam] : [])].map((s) => (
                <tr
                  key={s.ad}
                  className={`border-b border-[var(--p-line)] last:border-0 ${s === huni.toplam ? '[&>*]:font-medium' : '[&>*]:font-normal'}`}
                >
                  <th scope="row" className="py-2 pr-2 text-left text-[var(--p-ink)] [overflow-wrap:anywhere]">
                    {s.ad}
                  </th>
                  {ADIMLAR.map(([alan]) => (
                    <td
                      key={alan}
                      className={`py-2 pl-2 text-right tabular-nums ${s[alan] === 0 ? 'text-[var(--p-muted)]' : ''}`}
                    >
                      {sayi(s[alan])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="border-t border-[var(--p-line)] pt-3 text-[11px] leading-relaxed text-[var(--p-muted)]">
          Kişi sayılır: aynı kişi bir adımı kaç kez yaparsa yapsın bir. Sipariş, teşekkür sayfasına ulaşan kişidir;
          ödemesi beklenen havale siparişi de buradadır.
          {satirlar.some((s) => s.ad === SUREN_ZIYARET) &&
            ` “${SUREN_ZIYARET}”: önceki günden ya da başka bir ağdan süren, ilk kaynağı görünmeyen ziyaret.`}
        </p>
      </PCard>

      <PCard title="Yarım kalan sepetler">
        <p className="text-[12px] leading-relaxed text-[var(--p-ink-soft)]">
          {sepetler.length === 0
            ? 'Bu dönemde yarım kalan sepet yok.'
            : `${sayi(sepetler.length)} kişi yaklaşık ${formatPrice(birakilan)} tutarında ürünü sepette bıraktı. Tutar indirimsiz fiyatladır; son 30 dakikada hareketi olanlar listeye girmez.`}
        </p>
        <ul className="mt-1 divide-y divide-[var(--p-line)] text-[12px]">
          {sepetler.slice(0, SEPET_SATIRI).map((s) => (
            <li key={`${s.zaman}${s.tutar}`} className="space-y-1.5 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[var(--p-muted)]">
                  {gunSaat(s.zaman)} · {s.kaynak} · {s.cihaz}
                </span>
                <span className="shrink-0 tabular-nums text-[var(--p-ink)]">{formatPrice(s.tutar)}</span>
              </div>
              {s.urunler.map((u) => (
                <div key={u.id} className="flex min-w-0 items-center gap-2">
                  <UrunBaglantisi
                    ad={adlar[u.id]?.ad ?? u.id.slice(0, 8)}
                    slug={adlar[u.id]?.slug}
                    gorsel={adlar[u.id]?.gorsel}
                  />
                  {u.adet > 1 && <span className="shrink-0 tabular-nums text-[var(--p-muted)]">× {u.adet}</span>}
                </div>
              ))}
              <p className="text-[11px] text-[var(--p-muted)]">
                Giriş: {s.giris} · Son adım: {s.sonAdim}
              </p>
            </li>
          ))}
        </ul>
        {sepetler.length > SEPET_SATIRI && (
          <p className="border-t border-[var(--p-line)] pt-3 text-[11px] text-[var(--p-muted)]">
            Son {SEPET_SATIRI} sepet listelenir; {sayi(sepetler.length - SEPET_SATIRI)} sepet daha var.
          </p>
        )}
      </PCard>
    </>
  )
}
