'use client'

import { useState } from 'react'
import { YORUM_ALINDI } from '@/lib/yorum/metin'
import ReviewForm from './ReviewForm'

/** "Değerlendirme yazın" düğmesi → form → teşekkür satırı. */
export default function DegerlendirmeYaz({ productId }: { productId: string }) {
  const [adim, setAdim] = useState<'kapali' | 'form' | 'alindi'>('kapali')
  const [fotografsiz, setFotografsiz] = useState(false)

  if (adim === 'alindi') {
    return (
      <p
        role="status"
        className="mt-4 rounded-[4px] border border-accent-line/50 bg-surface p-4 font-body text-[14px] leading-relaxed text-ink"
      >
        {YORUM_ALINDI}
        {fotografsiz && ' Fotoğrafınız yüklenemedi; değerlendirmeniz fotoğrafsız iletildi.'}
      </p>
    )
  }

  if (adim === 'kapali') {
    return (
      <button
        type="button"
        onClick={() => setAdim('form')}
        className="mt-2 flex min-h-[44px] items-center font-body text-[14px] font-medium text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
      >
        Değerlendirme yazın
      </button>
    )
  }

  return (
    <div className="mt-4 rounded-[4px] border border-line bg-surface-muted/30 p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-heading text-[20px] font-medium text-ink">Değerlendirme yazın</h3>
        <button
          type="button"
          onClick={() => setAdim('kapali')}
          className="-mr-2 flex min-h-[44px] items-center px-2 font-body text-[14px] text-ink-soft transition-colors hover:text-ink"
        >
          Vazgeç
        </button>
      </div>
      <ReviewForm
        productId={productId}
        onSuccess={(fotografYuklenemedi) => {
          setFotografsiz(fotografYuklenemedi)
          setAdim('alindi')
        }}
      />
    </div>
  )
}
