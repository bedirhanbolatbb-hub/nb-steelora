'use client'

import Image from 'next/image'
import Link from 'next/link'
import { formatPrice } from '@/lib/utils'
import { kampanyaEtiketi } from '@/lib/campaignLabel'
import { urunKampanyasi, uyeFiyati, uyelikKaydi, vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import type { RenkEsi } from '@/lib/catalog/oneriVerisi'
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
 */
export default function UrunFiyati({
  urun,
  listeFiyati,
  ustCiziliFiyat,
  renkEsi,
}: {
  urun: { id: string; slug: string } & Parameters<typeof urunKampanyasi>[1]
  listeFiyati: number
  /** Panelde elle indirilmiş fiyatta üstü çizili gösterilecek eski fiyat. */
  ustCiziliFiyat: number | null
  /** Aynı modelin öteki rengi; fiyat satırının sağında, ek yükseklik almaz. */
  renkEsi: RenkEsi | null
}) {
  const vitrinIndirimi = useVitrinIndirimi()
  const oturum = useOturumVar()
  // Ürünün kapsamına girdiği kampanya ile üyelik teklifi ayrı satırlardır, tarihleri de ayrı.
  const kampanya = urunKampanyasi(vitrinIndirimi, urun, listeFiyati)
  const uyelik = uyelikKaydi(vitrinIndirimi)
  const fiyat = vitrinFiyati(listeFiyati, kampanya)
  const uyeTutari = uyeFiyati(listeFiyati, uyelik)
  const tarihi = (k: typeof kampanya) => kisaTarihAraligi(k?.baslangic ?? null, k?.bitis ?? null)
  const tarih = tarihi(kampanya)
  const uyelikTarihi = tarihi(uyelik)

  return (
    // 24 Kas 2026 tasarım denetimi: fiyat MÜREKKEP renginde (altın yazı beyaz
    // zeminde zayıf okunuyordu; altın yalnız indirim rozetinde kalır). Alt
    // satır "sepette … kazanıyorsunuz" diyordu — indirim sepette ayrıca
    // düşecekmiş gibi okunuyordu; oysa yazan fiyata zaten yansımış durumda.
    <div className="mt-3 lg:mt-6 lg:border-t lg:border-line lg:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:justify-start sm:gap-10">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="price text-[28px] leading-none text-ink">{formatPrice(fiyat.gosterilen)}</p>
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
          <span className="font-body text-[12px] text-muted">KDV dahil</span>
        </div>

        {/* 22 Ara 2026: adı "— Gold / — Silver" diye ayrılan modeller birbirine
            hiç bağlanmıyordu; altın rengi sayfada gümüş renginin olduğu
            bilinmiyordu. Seçenekler gibi geçmişe eklenmez, sayfa başa atmaz. */}
        {renkEsi && (
          <Link
            prefetch={false}
            replace
            scroll={false}
            href={`/urun/${renkEsi.slug}`}
            className="group -my-2 flex shrink-0 items-center gap-2.5 font-body text-[12px] leading-[1.4]"
          >
            {renkEsi.gorsel && (
              <span className="relative h-11 w-9 overflow-hidden rounded-[3px] bg-surface-muted">
                <Image
                  src={gorselBoyutu(renkEsi.gorsel, 128)}
                  unoptimized={isRemoteMedia(renkEsi.gorsel)}
                  alt={renkEsi.ad}
                  fill
                  className="object-cover"
                  sizes="36px"
                  quality={IMAGE_QUALITY}
                />
              </span>
            )}
            <span>
              <span className="block text-muted">Diğer rengi</span>
              <span className="block font-medium text-ink transition-colors group-hover:text-accent-deep">
                {renkEsi.renk}
                {renkEsi.listeFiyati !== listeFiyati &&
                  ` · ${formatPrice(vitrinFiyati(renkEsi.listeFiyati, vitrinIndirimi).gosterilen)}`}{' '}
                <span aria-hidden>›</span>
              </span>
            </span>
          </Link>
        )}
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

      {uyeTutari != null &&
        (oturum ? (
          <p className="mt-2 font-body text-[13px] text-accent-deep">
            {/* Üyenin ilk siparişini verip vermediği burada bilinmez: kural yazılır, söz verilmez. */}
            {uyelik!.uyeTeklifi!.ilkSiparis ? 'Üyelerin ilk siparişinde' : 'Üyelere'} %{uyelik!.uyeTeklifi!.oran} indirim
            sepette uygulanır.
          </p>
        ) : (
          <Link
            prefetch={false}
            href={`/kayit?donus=/urun/${urun.slug}`}
            className="-mb-2.5 -mt-0.5 block py-2.5 font-body text-[13px] leading-[1.4] tracking-[-0.005em] text-accent-deep transition-colors hover:text-ink"
          >
            {uyelik!.uyeTeklifi!.ilkSiparis ? 'Üyelere ilk siparişte' : 'Üyelere'}{' '}
            <span className="font-semibold text-ink">{formatPrice(uyeTutari)}</span>
            {uyelikTarihi && ` · ${uyelikTarihi}`} <span aria-hidden>›</span>
          </Link>
        ))}
    </div>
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
