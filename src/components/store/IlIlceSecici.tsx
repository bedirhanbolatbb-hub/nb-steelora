'use client'

import { useEffect, useId, useMemo, useState } from 'react'
import Input, { AlanEtiketi, AlanNotu, alanSinifi } from '@/components/ui/Input'
import { cn } from '@/lib/utils'
import { adAnahtari } from '@/lib/shipping/adAnahtari'

/**
 * Ödeme sayfası il/ilçe seçici (17 Kas 2026).
 *
 * Önceden il ve ilçe elle yazılıyordu; "Mersın", "Merkez" ya da yanlış ilçe
 * yazılınca kargo kaydında il/ilçe eşleşmiyor ve panel elle seçim istiyordu
 * (deneme siparişinde görüldü). Liste, kargo sağlayıcısının kendi il/ilçe
 * adlarından üretilmiş sabit dosyadan gelir (lib/shipping/trBolgeler.json):
 * seçilen ad sağlayıcıdakiyle birebir aynı olduğu için kargo kaydı kendiliğinden
 * eşleşir. Sunucuya istek atılmaz, sayfa hızı etkilenmez.
 *
 * Liste herhangi bir sebeple yüklenemezse eski serbest metin alanlarına düşer;
 * müşteri hiçbir durumda adres giremez hâle gelmez.
 */

type IlKaydi = { ad: string; ilceler: string[] }
type Veri = { iller: IlKaydi[] }

export default function IlIlceSecici({
  il,
  ilce,
  onIl,
  onIlce,
  hatalar,
  kimlikler,
}: {
  il: string
  ilce: string
  onIl: (deger: string) => void
  onIlce: (deger: string) => void
  hatalar?: { il?: string; ilce?: string }
  /** Alanların `id`leri — hatalı alana odaklanmak için (ödeme formu). */
  kimlikler?: { il: string; ilce: string }
}) {
  const uretilen = useId()
  const ilId = kimlikler?.il ?? `${uretilen}-il`
  const ilceId = kimlikler?.ilce ?? `${uretilen}-ilce`
  const [veri, setVeri] = useState<Veri | null>(null)
  const [hata, setHata] = useState(false)

  useEffect(() => {
    let canli = true
    import('@/lib/shipping/trBolgeler.json')
      .then((m) => {
        const v = m.default as Veri
        if (!canli) return
        if (Array.isArray(v?.iller) && v.iller.length > 0) setVeri(v as Veri)
        else setHata(true)
      })
      .catch(() => canli && setHata(true))
    return () => {
      canli = false
    }
  }, [])

  const seciliIl = useMemo(() => {
    if (!veri) return null
    const k = adAnahtari(il)
    return k ? veri.iller.find((x) => adAnahtari(x.ad) === k) ?? null : null
  }, [veri, il])

  const seciliIlce = useMemo(() => {
    if (!seciliIl) return ''
    const k = adAnahtari(ilce)
    return (k && seciliIl.ilceler.find((x) => adAnahtari(x) === k)) || ''
  }, [seciliIl, ilce])

  // Önceden yazılmış (tarayıcının ya da kayıtlı adresin doldurduğu) adı listedeki
  // yazımla eşitle; listede olmayanı temizle. Kutu "İlçe seçin" derken formda
  // "Merkez" kalıyor, sipariş kargonun tanımadığı ilçeyle açılıyordu.
  useEffect(() => {
    if (!veri) return
    if (seciliIl ? seciliIl.ad !== il : il) onIl(seciliIl?.ad ?? '')
    if (seciliIlce !== ilce) onIlce(seciliIlce)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [veri, il, ilce, seciliIl, seciliIlce])

  if (hata) {
    return (
      <>
        <Input
          id={ilId}
          etiket="İl"
          hata={hatalar?.il}
          required
          autoComplete="address-level1"
          value={il}
          onChange={(e) => onIl(e.target.value)}
        />
        <Input
          id={ilceId}
          etiket="İlçe"
          hata={hatalar?.ilce}
          required
          autoComplete="address-level2"
          value={ilce}
          onChange={(e) => onIlce(e.target.value)}
        />
      </>
    )
  }

  return (
    <>
      <div>
        <AlanEtiketi htmlFor={ilId} zorunlu>
          İl
        </AlanEtiketi>
        <select
          id={ilId}
          name="il"
          autoComplete="address-level1"
          required
          disabled={!veri}
          value={seciliIl?.ad ?? ''}
          onChange={(e) => {
            const yeni = e.target.value
            onIl(yeni)
            if (adAnahtari(yeni) !== adAnahtari(il)) onIlce('')
          }}
          aria-invalid={hatalar?.il ? true : undefined}
          aria-describedby={hatalar?.il ? `${ilId}-not` : undefined}
          className={alanSinifi(hatalar?.il, cn('disabled:opacity-60', !seciliIl && 'text-muted'))}
        >
          <option value="">{veri ? 'İl seçin' : 'İller yükleniyor…'}</option>
          {veri?.iller.map((x) => (
            <option key={x.ad} value={x.ad} className="text-ink">
              {x.ad}
            </option>
          ))}
        </select>
        <AlanNotu id={`${ilId}-not`} hata={hatalar?.il} />
      </div>
      <div>
        <AlanEtiketi htmlFor={ilceId} zorunlu>
          İlçe
        </AlanEtiketi>
        <select
          id={ilceId}
          name="ilce"
          autoComplete="address-level2"
          required
          disabled={!seciliIl}
          value={seciliIlce}
          onChange={(e) => onIlce(e.target.value)}
          aria-invalid={hatalar?.ilce ? true : undefined}
          aria-describedby={hatalar?.ilce ? `${ilceId}-not` : undefined}
          className={alanSinifi(hatalar?.ilce, cn('disabled:opacity-60', !seciliIlce && 'text-muted'))}
        >
          <option value="">{seciliIl ? 'İlçe seçin' : 'Önce il seçin'}</option>
          {seciliIl?.ilceler.map((x) => (
            <option key={x} value={x} className="text-ink">
              {x}
            </option>
          ))}
        </select>
        <AlanNotu id={`${ilceId}-not`} hata={hatalar?.ilce} />
      </div>
    </>
  )
}
