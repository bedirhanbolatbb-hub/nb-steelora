'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PBadge, PButton, PCard } from '../../_components/ui'
import { useToast } from '../../_components/overlays'
import { kadrajKaydet } from '../../_components/kadrajKaydet'
import { gorselBoyutu } from '@/lib/images'
import { odakHesapla } from '@/lib/gorsel/odakHesapla'
import { gorselKimligi, odakStili, type Odak } from '@/lib/gorsel/vitrinOdagi'

/**
 * Vitrin kadrajı — tek fotoğraf için. Yakınlaştırma bir üründe yanlış oturursa
 * (takının bir kısmı dışarıda kalırsa) buradan kapatılır; kart ortadan kırpıma
 * döner. Önizleme vitrindeki kartla aynı stili kullanır.
 */
export default function VitrinKadraji({
  gorsel,
  genelAcik,
  odak,
}: {
  gorsel: string | null
  genelAcik: boolean
  /** Kayıtlı değer; null = kapalı, undefined = henüz hesaplanmadı. */
  odak: Odak | null | undefined
}) {
  const router = useRouter()
  const { push: toast } = useToast()
  const [isleniyor, setIsleniyor] = useState(false)
  const kimlik = gorselKimligi(gorsel)

  const kaydet = async (yeni: () => Promise<Odak | null>, mesaj: string) => {
    setIsleniyor(true)
    try {
      await kadrajKaydet({ odak: { [kimlik!]: await yeni() } })
      toast(mesaj, 'success')
      router.refresh()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Kaydedilemedi', 'danger')
    }
    setIsleniyor(false)
  }

  if (!gorsel || !kimlik) {
    return (
      <PCard title="Vitrin kadrajı">
        <p className="text-[13px] text-[var(--p-muted)]">
          Bu ürünün ilk görseli panelden yüklenmiş; yüklediğiniz görsel olduğu gibi gösterilir.
        </p>
      </PCard>
    )
  }

  const kare = (stil: React.CSSProperties | undefined, ad: string) => (
    <figure>
      <div className="relative aspect-[4/5] overflow-hidden rounded-[4px] bg-[var(--p-bg)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={gorselBoyutu(gorsel, 640)} alt="" style={stil} className="absolute inset-0 h-full w-full object-cover" />
      </div>
      <figcaption className="mt-1 text-center text-[11px] text-[var(--p-muted)]">{ad}</figcaption>
    </figure>
  )

  return (
    <PCard
      title="Vitrin kadrajı"
      action={
        !genelAcik ? (
          <PBadge tone="neutral">Tüm vitrinde kapalı</PBadge>
        ) : odak ? (
          <PBadge tone="success">Açık</PBadge>
        ) : (
          <PBadge tone="warning">{odak === null ? 'Bu üründe kapalı' : 'Hesaplanmadı'}</PBadge>
        )
      }
    >
      <p className="mb-3 text-[13px] leading-relaxed text-[var(--p-ink-soft)]">
        Kartta takı yakınlaştırılarak gösterilir. Bir kısmı dışarıda kalıyorsa bu üründe kapatın; kart fotoğrafın
        ortasını gösterir.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {kare(undefined, 'Ortadan')}
        {kare(odakStili(odak), odak ? 'Yakınlaştırılmış' : 'Kartta böyle görünüyor')}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {odak ? (
          <PButton variant="ghost" disabled={isleniyor} onClick={() => kaydet(async () => null, 'Bu üründe kadraj kapatıldı')}>
            Bu üründe kapat
          </PButton>
        ) : (
          <PButton disabled={isleniyor} onClick={() => kaydet(() => odakHesapla(gorsel), 'Kadraj hesaplandı')}>
            {isleniyor ? 'Hesaplanıyor…' : odak === null ? 'Bu üründe aç' : 'Hesapla'}
          </PButton>
        )}
        <span className="text-[11px] text-[var(--p-muted)]">Kayıttan sonra vitrin hemen yenilenir.</span>
      </div>
    </PCard>
  )
}
