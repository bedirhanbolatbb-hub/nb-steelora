'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'

type Section = {
  title: string
  content: React.ReactNode
  /** Sayfa açıldığında açık gelsin. İlk bölüm her zaman açıktır. */
  acik?: boolean
}

/**
 * Bilgi bölümleri; ilki ve `acik` işaretli olanlar açık gelir.
 *
 * 22 Ara 2026: bölümler BİRBİRİNİ KAPATMAZ. Eskiden tek bölüm açık kalıyordu;
 * üstteki uzun bölüm kapanınca sayfa kısalıyor, basılan başlık ekranın 200–620
 * px yukarısına kaçıyor, müşteri açtığı içeriği göremiyordu.
 */
export default function ProductAccordion({ sections }: { sections: Section[] }) {
  const [acik, setAcik] = useState<ReadonlySet<string>>(
    () => new Set(sections.filter((s, i) => i === 0 || s.acik).map((s) => s.title))
  )

  const degistir = (baslik: string) =>
    setAcik((onceki) => {
      const yeni = new Set(onceki)
      if (!yeni.delete(baslik)) yeni.add(baslik)
      return yeni
    })

  return (
    <div className="mt-6 border-t border-line">
      {sections.map((section) => {
        const isOpen = acik.has(section.title)
        return (
          <div key={section.title} className="border-b border-line">
            {/* Başlık etiketi (22 Ara 2026): ekran okuyucuda bölümler başlıktan başlığa geçilir. */}
            <h2 className="font-body">
              <button
                type="button"
                onClick={() => degistir(section.title)}
                aria-expanded={isOpen}
                className="group flex min-h-[56px] w-full items-center justify-between gap-4 py-3 text-left"
              >
                {/* 24 Kas 2026 tasarım denetimi: 11 px büyük harf yerine 15 px
                    cümle düzeni — başlıklar okunan cümleler, etiket değil. */}
                <span className="font-body text-[15px] font-medium tracking-normal text-ink transition-colors group-hover:text-accent-deep">
                  {section.title}
                </span>
                <ChevronDown
                  size={18}
                  strokeWidth={1.5}
                  aria-hidden
                  className={`shrink-0 text-ink-soft transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </h2>
            {/* İçerik her zaman DOM'da: yükseklik yerine grid satırı anime edilir,
                böylece layout sıçraması olmaz ve JS'siz de okunabilir kalır. */}
            {/* Denetim (Faz 11B): kapalı panel aria-hidden'dı ama içindeki
                bağlantılar Tab ile odak alabiliyordu (yükseklik 0, görünmez).
                inert odağı ve tıklamayı birlikte kapatır. */}
            <div className="accordion-panel" data-open={isOpen} aria-hidden={!isOpen} inert={!isOpen}>
              <div>
                <div className="pb-5 font-body text-[14px] leading-[1.65] text-ink-soft">
                  {section.content}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
