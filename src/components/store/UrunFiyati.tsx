'use client'

import Image from 'next/image'
import Link from 'next/link'
import { formatPrice } from '@/lib/utils'
import { kampanyaEtiketi } from '@/lib/campaignLabel'
import { urunKampanyasi, uyeFiyati, uyelikKaydi, vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import type { RenkEsi } from '@/lib/catalog/oneriVerisi'
import type { RenkGrubu } from '@/lib/catalog/renk'
import { IMAGE_QUALITY, gorselBoyutu, isRemoteMedia } from '@/lib/images'
import { kisaTarihAraligi, tarihAraligi } from '@/lib/campaigns/kampanyaVitrini'
import { useOturumVar } from '@/hooks/useOturumVar'
import EskiFiyat from './EskiFiyat'
import { useVitrinIndirimi } from './KampanyaContext'

/**
 * Ürün sayfasının fiyat bloğu — tarayıcıda çizilir (14 Kas 2026).
 *
 * Ürün sayfası önbellekten veriliyor. Fiyat sunucuda basılsaydı kampanya
 * bittiği anda sayfa eski indirimi gösterebilir, sepet ise doğru fiyatı
 * gösterirdi. Kampanya bilgisi sepet paneli ve kartlarla AYNI kaynaktan
 * (KampanyaSaglayici) gelir; sağlayıcı bitiş anında indirimi kendiliğinden
 * düşürür. Ödemede fiyat yine sunucuda hesaplanır.
 *
 * 22 Ara 2026: üyelik teklifi düz yazıydı ("Üyelere ilk siparişte %25") — ne
 * tutarı ne bağlantısı vardı. Artık tutarı ve tarih aralığını yazan TEK satırlık
 * bağlantı; ikinci satıra taşarsa "Sepete ekle" telefonda ilk ekrandan çıkıyor.
 *
 * 27 Ara 2026 (BB: "sade, elit"): fiyat satırında yalnız fiyat ve renk noktaları kalır.
 * Üyelik teklifi düğmenin ALTINA indi (UyelikTeklifi), "KDV dahil" ödeme satırına geçti.
 */
export default function UrunFiyati({
  urun,
  listeFiyati,
  ustCiziliFiyat,
  renkEsi,
  renk,
}: {
  urun: { id: string; slug: string } & Parameters<typeof urunKampanyasi>[1]
  listeFiyati: number
  /** Panelde elle indirilmiş fiyatta üstü çizili gösterilecek eski fiyat. */
  ustCiziliFiyat: number | null
  /** Aynı modelin öteki rengi; fiyat satırının sağında, ek yükseklik almaz. */
  renkEsi: RenkEsi | null
  /** Bu ürünün rengi; renk noktalarında seçili olan. */
  renk: RenkGrubu | null
}) {
  const vitrinIndirimi = useVitrinIndirimi()
  const kampanya = urunKampanyasi(vitrinIndirimi, urun, listeFiyati)
  const fiyat = vitrinFiyati(listeFiyati, kampanya)
  const tarih = kisaTarihAraligi(kampanya?.baslangic ?? null, kampanya?.bitis ?? null)

  return (
    // 24 Kas 2026 tasarım denetimi: fiyat MÜREKKEP renginde (altın yazı beyaz
    // zeminde zayıf okunuyordu; altın yalnız indirim rozetinde kalır). Alt
    // satır "sepette … kazanıyorsunuz" diyordu — indirim sepette ayrıca
    // düşecekmiş gibi okunuyordu; oysa yazan fiyata zaten yansımış durumda.
    <div className="mt-5 lg:mt-6 lg:border-t lg:border-line lg:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:justify-start sm:gap-10">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="price text-[24px] leading-none text-ink lg:text-[28px]">{formatPrice(fiyat.gosterilen)}</p>
          {fiyat.indirimliMi ? (
            <>
              <EskiFiyat tutar={listeFiyati} className="price text-[16px] font-normal text-muted" />
              <span className="rounded-[3px] bg-accent/10 px-2 py-1 font-body text-[12px] font-medium text-accent-deep">
                %{fiyat.oran} indirim
              </span>
            </>
          ) : (
            ustCiziliFiyat != null && (
              <EskiFiyat tutar={ustCiziliFiyat} className="price text-[16px] font-normal text-muted" />
            )
          )}
        </div>

        {/* 22 Ara 2026: adı "— Gold / — Silver" diye ayrılan modeller birbirine
            hiç bağlanmıyordu; altın rengi sayfada gümüş renginin olduğu
            bilinmiyordu. Seçenekler gibi geçmişe eklenmez, sayfa başa atmaz. */}
        {renkEsi && <RenkNoktalari es={renkEsi} renk={renk} fiyat={vitrinFiyati(renkEsi.listeFiyati, vitrinIndirimi).gosterilen} />}
      </div>

      {fiyat.indirimliMi && (
        <p className="mt-2 font-body text-[13px] text-ink-soft">
          {kampanyaEtiketi(kampanya!.ad)}
          {tarih && ` (${tarih})`} bu fiyata yansıtıldı:{' '}
          <span className="whitespace-nowrap">{formatPrice(listeFiyati - fiyat.gosterilen)} indirim</span>
        </p>
      )}

      {/* Koşullu kampanya: indirimli fiyat yerine koşul rozeti (Faz 17). */}
      {fiyat.rozet && !kampanya!.uyeTeklifi && (
        <p className="mt-2 font-body text-[13px] text-accent-deep">
          {fiyat.rozet}
          {tarih && ` · ${tarih}`}
        </p>
      )}
    </div>
  )
}

const NOKTA: Record<string, string> = {
  altın: 'linear-gradient(135deg,#e9cf8f,#b8923f)',
  gümüş: 'linear-gradient(135deg,#eceded,#a3a6a8)',
}

/** Seçili renk ile öteki rengin bağlantısı. Metal olmayan renkte küçük yuvarlak fotoğraf basılır. */
function RenkNoktalari({ es, renk, fiyat }: { es: RenkEsi; renk: RenkGrubu | null; fiyat: number }) {
  const secili = renk === 'altin' ? NOKTA['altın'] : renk === 'gumus' ? NOKTA['gümüş'] : null
  const zemin = NOKTA[es.renk]
  return (
    <div className="-my-3 -mr-[11px] flex shrink-0 items-center">
      {secili && (
        <span aria-hidden className="mr-1 h-[22px] w-[22px] rounded-full ring-1 ring-ink ring-offset-[3px] ring-offset-bg" style={{ background: secili }} />
      )}
      <Link
        prefetch={false}
        replace
        scroll={false}
        href={`/urun/${es.slug}`}
        aria-label={`Diğer rengi: ${es.renk}, ${formatPrice(fiyat)}`}
        title={`Diğer rengi: ${es.renk}`}
        className="flex h-11 w-11 items-center justify-center"
      >
        <span
          className="relative h-[22px] w-[22px] overflow-hidden rounded-full ring-1 ring-line-strong ring-offset-1 ring-offset-bg"
          style={zemin ? { background: zemin } : undefined}
        >
          {!zemin && es.gorsel && (
            <Image
              src={gorselBoyutu(es.gorsel, 128)}
              unoptimized={isRemoteMedia(es.gorsel)}
              alt=""
              fill
              className="object-cover"
              sizes="22px"
              quality={IMAGE_QUALITY}
            />
          )}
        </span>
      </Link>
    </div>
  )
}

/**
 * Üyelik fiyatı — düğmenin altında tek sakin satır (27 Ara 2026). Fiyatın hemen
 * altındayken asıl fiyatla yarışıyordu. Tarih aralığı kalır: indirimin süresi yazılır.
 */
export function UyelikTeklifi({ slug, listeFiyati }: { slug: string; listeFiyati: number }) {
  const uyelik = uyelikKaydi(useVitrinIndirimi())
  const oturum = useOturumVar()
  const tutar = uyeFiyati(listeFiyati, uyelik)
  if (tutar == null) return null
  const teklif = uyelik!.uyeTeklifi!
  const tarih = kisaTarihAraligi(uyelik!.baslangic ?? null, uyelik!.bitis ?? null)
  const sinif = 'block py-2.5 text-center font-body text-[13px] leading-[1.4] text-ink-soft'

  // Üyenin ilk siparişini verip vermediği burada bilinmez: kural yazılır, söz verilmez.
  if (oturum)
    return (
      <p className={sinif}>
        {teklif.ilkSiparis ? 'Üyelerin ilk siparişinde' : 'Üyelere'} %{teklif.oran} indirim sepette uygulanır.
      </p>
    )
  return (
    <Link prefetch={false} href={`/kayit?donus=/urun/${slug}`} className={`${sinif} transition-colors hover:text-ink`}>
      {teklif.ilkSiparis ? 'Üyelere ilk siparişte' : 'Üyelere'} {formatPrice(tutar)}
      {tarih && ` · ${tarih}`}
    </Link>
  )
}

/**
 * Trendyol puan kartının altındaki tek cümle (22 Ara 2026): puanı gören müşteri
 * "orada alırım" diyordu; aynı satıcı olduğumuz ve buradaki tek somut fark
 * (üyelik indirimi) hiç yazmıyordu. Yalnız teklif yürürlükteyken basılır.
 */
export function TrendyolKarsiligi({ slug }: { slug: string }) {
  const uyelik = uyelikKaydi(useVitrinIndirimi())
  const oturum = useOturumVar()
  const teklif = uyelik?.uyeTeklifi
  if (!teklif) return null
  const tarih = tarihAraligi(uyelik.baslangic, uyelik.bitis)

  return (
    <p className="mt-2.5 font-body text-[13px] leading-relaxed text-ink-soft">
      Trendyol&apos;daki NB STEELORA mağazasını da biz işletiyoruz; bu sitede üyelere{' '}
      {teklif.ilkSiparis && 'ilk siparişte '}%{teklif.oran} indirim uygulanır{tarih && ` (${tarih})`}.
      {!oturum && (
        <>
          {' '}
          <Link
            prefetch={false}
            href={`/kayit?donus=/urun/${slug}`}
            className="-my-2 inline-block py-2 text-accent-deep underline underline-offset-2 transition-colors hover:text-ink"
          >
            Üye olun
          </Link>
        </>
      )}
    </p>
  )
}
