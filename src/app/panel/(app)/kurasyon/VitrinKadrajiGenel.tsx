'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { odakHesapla } from '@/lib/gorsel/odakHesapla'
import { gorselKimligi, type Odak } from '@/lib/gorsel/vitrinOdagi'
import { kadrajKaydet } from '../_components/kadrajKaydet'
import { PBadge, PButton, PCard } from '../_components/ui'
import { useToast } from '../_components/overlays'

/**
 * Vitrin kadrajı — genel anahtar ve eksik fotoğrafların hesabı. Tek ürün için
 * kapatma ürün detayındaki "Vitrin kadrajı" kartında. Hesap bu ekranda,
 * tarayıcıda yapılır; sunucu çalışmaz.
 */
export default function VitrinKadrajiGenel({
  acik,
  kapaliSayisi,
  eksikler,
}: {
  acik: boolean
  kapaliSayisi: number
  /** İlk fotoğrafı henüz hesaplanmamış satıştaki ürünlerin fotoğraf adresleri. */
  eksikler: string[]
}) {
  const router = useRouter()
  const { push: toast } = useToast()
  const [ilerleme, setIlerleme] = useState<number | null>(null)
  const [isleniyor, setIsleniyor] = useState(false)

  const kaydet = async (is: () => Promise<string>) => {
    setIsleniyor(true)
    try {
      toast(await is(), 'success')
      router.refresh()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Kaydedilemedi', 'danger')
    }
    setIlerleme(null)
    setIsleniyor(false)
  }

  const anahtar = () =>
    kaydet(async () => {
      await kadrajKaydet({ genel: acik ? 'kapali' : 'acik' })
      return acik ? 'Vitrin kadrajı kapatıldı' : 'Vitrin kadrajı açıldı'
    })

  const hesapla = () =>
    kaydet(async () => {
      const odak: Record<string, Odak> = {}
      let okunamayan = 0
      for (const [i, url] of eksikler.entries()) {
        setIlerleme(i)
        try {
          odak[gorselKimligi(url)!] = await odakHesapla(url)
        } catch {
          okunamayan++
        }
      }
      const adet = eksikler.length - okunamayan
      if (adet === 0) throw new Error('Fotoğraflar okunamadı')
      await kadrajKaydet({ odak })
      return `${adet} fotoğraf hesaplandı${okunamayan > 0 ? `, ${okunamayan} fotoğraf okunamadı` : ''}`
    })

  return (
    <div className="mx-auto max-w-5xl">
      <PCard
        title="Vitrin kadrajı"
        action={acik ? <PBadge tone="success">Açık</PBadge> : <PBadge tone="neutral">Kapalı</PBadge>}
      >
        <p className="text-[13px] leading-relaxed text-[var(--p-ink-soft)]">
          Ürün kartlarında takı, fotoğraftaki yerine göre yakınlaştırılarak gösterilir. Ürün sayfasındaki büyük
          galeri değişmez.
          {kapaliSayisi > 0 && ` ${kapaliSayisi} fotoğrafta kapalı.`}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {eksikler.length > 0 && (
            <PButton onClick={hesapla} disabled={isleniyor}>
              {ilerleme === null
                ? `${eksikler.length} yeni fotoğrafı hesapla`
                : `Hesaplanıyor ${ilerleme + 1}/${eksikler.length}`}
            </PButton>
          )}
          <PButton variant={acik ? 'ghost' : 'primary'} onClick={anahtar} disabled={isleniyor}>
            {acik ? 'Tüm vitrinde kapat' : 'Tüm vitrinde aç'}
          </PButton>
          <span className="text-[11px] text-[var(--p-muted)]">Kayıttan sonra vitrin hemen yenilenir.</span>
        </div>
      </PCard>
    </div>
  )
}
