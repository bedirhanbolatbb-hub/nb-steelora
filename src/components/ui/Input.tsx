import { cn } from '@/lib/utils'
import { InputHTMLAttributes, forwardRef, useId } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /**
   * Alanın ÜSTÜNDE görünen etiket (24 Kas 2026 tasarım denetimi). Eskiden
   * etiket yalnız yer tutucuydu: yazmaya başlayınca kayboluyor, dolu formda
   * hangi kutunun ne olduğu okunmuyordu.
   */
  etiket?: string
  /** Alanın altında tek satır açıklama (ör. e-postanın neden istendiği). */
  ipucu?: string
  /**
   * Alan hatası (22 Ara 2026): kırmızı çizgi ve alanın hemen altında tek satır.
   * İpucunun yerine geçer; alanın yanında durmayan uyarıyı müşteri görmüyordu.
   */
  hata?: string
}

/**
 * Alanın ortak görünümü — <textarea> ve <select> da bunu kullanır.
 * Yazı boyutu mobilde 16px (text-base), sm ve üstünde tasarım ölçüsü 14px
 * (text-sm). iOS Safari 16px'ten KÜÇÜK bir alana dokunulduğunda sayfayı
 * otomatik yakınlaştırıyor ve kullanıcı ödeme formunda yatay kaydırmaya mahkûm
 * kalıyordu (Faz 19 ölçümü: 15/15 alan 14px). Çizgi: line-strong (beyazda
 * 3,3:1) — alan, alan olarak görünsün.
 */
export const alanSinifi = (hata?: unknown, ek?: string) =>
  cn(
    'w-full border border-line-strong bg-white px-4 py-3 text-base sm:text-sm font-body text-ink placeholder:text-muted focus:border-ink focus:outline-none transition-colors',
    Boolean(hata) && 'border-red-700 focus:border-red-700',
    ek
  )

/** Alanın üstündeki etiket; zorunlu alanda yıldız. */
export function AlanEtiketi({ htmlFor, zorunlu, children }: { htmlFor: string; zorunlu?: boolean; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block font-body text-[13px] text-ink-soft">
      {children}
      {zorunlu && (
        <span aria-hidden className="text-accent-deep">
          {' '}
          *
        </span>
      )}
    </label>
  )
}

/** Etiketli alanın altındaki tek satır — Input ve il/ilçe seçici aynı satırı basar. */
export function AlanNotu({ id, hata, ipucu }: { id: string; hata?: string; ipucu?: string }) {
  if (!hata && !ipucu) return null
  return (
    <p
      id={id}
      className={cn('mt-1 font-body leading-snug', hata ? 'text-[13px] text-red-700' : 'text-[12px] text-muted')}
    >
      {hata || ipucu}
    </p>
  )
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, etiket, ipucu, hata, id, ...props }, ref) => {
    const uretilen = useId()
    const alanId = id ?? uretilen
    const notId = `${alanId}-not`
    const alan = (
      <input
        ref={ref}
        id={alanId}
        aria-invalid={hata ? true : undefined}
        aria-describedby={hata || ipucu ? notId : undefined}
        className={alanSinifi(hata, className)}
        {...props}
      />
    )
    if (!etiket) {
      return hata || ipucu ? (
        <div>
          {alan}
          <AlanNotu id={notId} hata={hata} ipucu={ipucu} />
        </div>
      ) : (
        alan
      )
    }
    return (
      <div>
        <AlanEtiketi htmlFor={alanId} zorunlu={props.required}>
          {etiket}
        </AlanEtiketi>
        {alan}
        <AlanNotu id={notId} hata={hata} ipucu={ipucu} />
      </div>
    )
  }
)

Input.displayName = 'Input'

export default Input
