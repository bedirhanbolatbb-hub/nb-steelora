import Link from 'next/link'
import type { KategoriRehberi as Rehber, RehberSorusu } from '@/lib/metin/kategoriRehberi'

/**
 * Kategori ve malzeme sayfalarının rehber bölümü (21 Ara 2026).
 *
 * Listenin ALTINDA basılır: alışveriş eden önce ürünleri görür, bilgi arayan
 * metnin tamamını burada bulur (koleksiyon sayfasındaki "Bu seçki hakkında"
 * ile aynı düzen). Sunucu bileşenidir, istemciye JS gitmez.
 */

// [görünen metin](/site-ici-yol) — yalnız "/" ile başlayan yollar bağlantı olur.
const BAGLANTI = /\[([^\]]+)\]\((\/[^)\s]*)\)/g

export function RehberMetni({ metin }: { metin: string }) {
  const parcalar: React.ReactNode[] = []
  let son = 0
  for (const m of metin.matchAll(BAGLANTI)) {
    const i = m.index ?? 0
    if (i > son) parcalar.push(metin.slice(son, i))
    parcalar.push(
      <Link
        key={`${i}-${m[2]}`}
        prefetch={false}
        href={m[2]}
        className="text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
      >
        {m[1]}
      </Link>
    )
    son = i + m[0].length
  }
  if (son < metin.length) parcalar.push(metin.slice(son))
  return <>{parcalar}</>
}

/** "Sık sorulanlar" sütunu — kategori ve seçki sayfalarında aynı. */
export function RehberSorulari({ sorular }: { sorular: RehberSorusu[] }) {
  if (sorular.length === 0) return null
  return (
    <div className="min-w-0 max-w-prose">
      <h2 className="font-heading text-[22px] lg:text-[28px] font-medium text-ink">Sık sorulanlar</h2>
      <div className="mt-4 divide-y divide-line border-y border-line">
        {sorular.map((s) => (
          <div key={s.soru} className="py-4">
            <h3 className="font-body text-[15px] font-medium text-ink">{s.soru}</h3>
            <p className="mt-1.5 font-body text-[14px] leading-relaxed text-ink-soft">
              <RehberMetni metin={s.cevap} />
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function KategoriRehberi({ rehber, ozet }: { rehber: Rehber; ozet?: string | null }) {
  return (
    <section className="border-t border-line bg-surface-muted">
      <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-10 lg:py-14 grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14">
        <div className="min-w-0 max-w-prose">
          <h2 className="font-heading text-[22px] lg:text-[28px] font-medium text-ink">{rehber.baslik}</h2>
          {/* Canlı rakamlı özet (lib/metin/listeOzeti): kaç model, hangi fiyat aralığı. */}
          {ozet && <p className="mt-3 font-body text-[15px] leading-relaxed text-ink lg:text-[16px]">{ozet}</p>}
          <div className="mt-5 space-y-6">
            {rehber.bolumler.map((b) => (
              <div key={b.baslik}>
                <h3 className="font-heading text-[18px] lg:text-[20px] font-medium text-ink">{b.baslik}</h3>
                {b.paragraflar.map((p, i) => (
                  <p key={i} className="mt-2 font-body text-[15px] leading-relaxed text-ink-soft">
                    <RehberMetni metin={p} />
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>

        <RehberSorulari sorular={rehber.sss} />
      </div>
    </section>
  )
}
