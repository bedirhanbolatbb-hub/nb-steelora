import type { UrunYorumu } from '@/lib/yorum/yorumlar'
import { YORUM_KURALI } from '@/lib/yorum/metin'
import DegerlendirmeYaz from './DegerlendirmeYaz'
import Yildizlar from './Yildizlar'

/**
 * Ürün değerlendirmeleri. 22 Ara 2026'dan beri sunucuda çizilir: değerlendirmeler
 * sayfa üretilirken okunur (lib/yorum/yorumlar), tarayıcıya yalnız görünen
 * alanlar gider. Değerlendirme yokken puan özeti ve liste hiç basılmaz.
 */
export default function ReviewList({ productId, yorumlar }: { productId: string; yorumlar: UrunYorumu[] }) {
  const adet = yorumlar.length
  const ortalama = adet > 0 ? yorumlar.reduce((t, y) => t + y.puan, 0) / adet : 0

  return (
    <section
      id="yorum"
      aria-labelledby="yorum-baslik"
      className={`scroll-mt-8 border-t border-line ${adet > 0 ? 'mt-16 pt-12' : 'mt-12 pt-6'}`}
    >
      <h2 id="yorum-baslik" className="font-heading text-[20px] font-medium text-ink lg:text-[26px]">
        Değerlendirmeler
      </h2>

      {adet > 0 ? (
        <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-12">
          <div>
            <p className="font-heading text-[48px] leading-none text-ink">{ortalama.toFixed(1).replace('.', ',')}</p>
            <div className="mt-2">
              <Yildizlar puan={Number(ortalama.toFixed(1))} boy="h-5 w-5" />
            </div>
            <p className="mt-1 font-body text-[12px] text-muted">{adet} değerlendirme</p>
          </div>
          <dl className="w-full max-w-xs space-y-1.5">
            {[5, 4, 3, 2, 1].map((p) => {
              const n = yorumlar.filter((y) => y.puan === p).length
              return (
                <div key={p} className="flex items-center gap-2 font-body text-[12px] text-muted">
                  <dt className="w-12 shrink-0">{p} yıldız</dt>
                  <dd className="flex flex-1 items-center gap-2">
                    <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${(n / adet) * 100}%` }} />
                    </span>
                    <span className="w-5 text-right tabular-nums">{n}</span>
                  </dd>
                </div>
              )
            })}
          </dl>
        </div>
      ) : (
        <p className="mt-2 max-w-[60ch] font-body text-[14px] leading-relaxed text-ink-soft">
          Bu ürün için sitemizde henüz değerlendirme yok. Satın aldıysanız ilk değerlendirmeyi siz
          yazabilirsiniz.
        </p>
      )}

      <DegerlendirmeYaz productId={productId} />

      {adet > 0 && (
        <ul className="mt-8 divide-y divide-line/60 border-t border-line/60">
          {yorumlar.map((y) => (
            <li key={y.id} className="py-6">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <Yildizlar puan={y.puan} />
                <p className="font-body text-[12px] text-muted">{y.tarih}</p>
              </div>
              {y.baslik && <h3 className="mt-2 font-body text-[14px] font-medium text-ink">{y.baslik}</h3>}
              <p className="mt-1 max-w-[70ch] whitespace-pre-line font-body text-[14px] leading-relaxed text-ink-soft">
                {y.metin}
              </p>
              {y.foto && (
                <a href={y.foto} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={y.foto}
                    alt={`${y.ad} adlı müşterinin fotoğrafı`}
                    loading="lazy"
                    className="h-24 w-24 rounded-[4px] border border-line object-cover"
                  />
                </a>
              )}
              <p className="mt-2 font-body text-[12px] text-muted">{y.ad} · Doğrulanmış alışveriş</p>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 max-w-[75ch] font-body text-[12px] leading-relaxed text-muted">{YORUM_KURALI}</p>
    </section>
  )
}
