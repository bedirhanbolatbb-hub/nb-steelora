import { ChevronDown } from 'lucide-react'
import type { YaziBasligi } from '@/lib/blog/bolumler'

/** Bundan kısa yazıda liste, yazıdan önce okunacak bir şey olmaktan başka işe yaramaz. */
const EN_AZ_BASLIK = 5

/**
 * Yazının başlık listesi (23 Ara 2026). Kapalı gelir: kısa cevabı okuyan okur
 * yazıya devam eder, sorusunu arayan açıp ilgili bölüme iner. Yerel <details>,
 * betik yok; bağlantılar kapalıyken de sayfanın HTML'indedir.
 */
export default function YaziIcindekiler({ basliklar }: { basliklar: YaziBasligi[] }) {
  if (basliklar.length < EN_AZ_BASLIK) return null
  return (
    <details className="group my-8 rounded-[4px] border border-line bg-surface">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 px-4 font-body text-[15px] font-medium text-ink transition-colors hover:text-accent-deep [&::-webkit-details-marker]:hidden">
        <span>
          Bu yazıda <span className="font-normal text-ink-soft">· {basliklar.length} başlık</span>
        </span>
        <ChevronDown
          size={18}
          strokeWidth={1.5}
          aria-hidden
          className="shrink-0 text-ink-soft transition-transform duration-200 group-open:rotate-180"
        />
      </summary>
      <nav aria-label="Yazının başlıkları" className="border-t border-line px-4 py-2">
        <ol>
          {basliklar.map((b) => (
            <li key={b.kimlik}>
              <a
                href={`#${b.kimlik}`}
                className="flex min-h-[44px] items-center py-1.5 font-body text-[15px] leading-snug text-ink-soft underline-offset-4 transition-colors hover:text-accent-deep hover:underline"
              >
                {b.metin}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  )
}
