'use client'

import { useEffect, useRef, useState } from 'react'
import IlIlceSecici from '@/components/store/IlIlceSecici'
import { dugmeSinifi } from '@/components/ui/Button'
import Input, { AlanEtiketi, AlanNotu, alanSinifi } from '@/components/ui/Input'
import { useKatmanKlavyesi } from '@/hooks/useKatmanKlavyesi'
import { ALAN_HATALARI, acikAdres, adSoyad, cepTelefonu } from '@/lib/odeme/dogrulama'
import { createClient } from '@/lib/supabase/client'
import { kaydirmaKilidi } from '@/lib/ui/kaydirmaKilidi'

export const KAYIT_HATASI = 'Kaydedilemedi. Bağlantınızı kontrol edip yeniden deneyin.'

type Adres = {
  id: string | null
  title: string
  full_name: string
  phone: string
  city: string
  district: string
  address: string
  is_default: boolean
}

const BOS: Adres = { id: null, title: '', full_name: '', phone: '', city: '', district: '', address: '', is_default: false }

type Hatalar = Partial<Record<keyof Adres, string>>

/** Ödeme sayfasıyla aynı kurallar: buradaki adres orada kendiliğinden doluyor. */
const eksikler = (a: Adres): Hatalar => ({
  full_name: adSoyad(a.full_name) ? undefined : ALAN_HATALARI.adSoyad,
  phone: cepTelefonu(a.phone) ? undefined : ALAN_HATALARI.phone,
  city: a.city ? undefined : ALAN_HATALARI.city,
  district: a.district ? undefined : ALAN_HATALARI.district,
  address: acikAdres(a.address) ? undefined : ALAN_HATALARI.address,
})

/**
 * Hesabım → Adreslerim (22 Ara 2026'da ayrıldı). Boş adres kaydedilebiliyor, iki
 * adres birden "varsayılan" kalıyor ve ödeme sayfası yanlış olanı dolduruyordu;
 * bağlantı koparsa hiçbir şey yazılmadan pencere kapanıyordu.
 */
export default function Adreslerim({ uyeId }: { uyeId: string }) {
  const supabase = createClient()
  const [adresler, setAdresler] = useState<Adres[] | null>(null)
  const [form, setForm] = useState<Adres | null>(null)
  const [hata, setHata] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('user_addresses')
      .select('*')
      .eq('user_id', uyeId)
      .order('created_at')
      .then(({ data, error }) => {
        if (error) setHata('Adresleriniz okunamadı. Bağlantınızı kontrol edip sayfayı yenileyin.')
        setAdresler((data as Adres[] | null) ?? [])
      })
    // Sekme açılınca bir kez okunur; istemci her çizimde yeniden kurulur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uyeId])

  const kaydet = async (a: Adres): Promise<string | null> => {
    const { id, ...alanlar } = a
    const satir = {
      ...alanlar,
      user_id: uyeId,
      title: a.title.trim() || 'Adresim',
      full_name: adSoyad(a.full_name),
      phone: cepTelefonu(a.phone),
      address: acikAdres(a.address),
    }
    // Tek varsayılan adres: ödeme sayfası onu doldurur. Ötekilerin işareti ÖNCE
    // kalkar: sonraya kalınca düşen ikinci istek "kaydedilemedi" dedirtiyor,
    // yeniden basan müşteride aynı adres iki kez duruyordu.
    if (satir.is_default) {
      const digerleri = await supabase.from('user_addresses').update({ is_default: false }).eq('user_id', uyeId)
      if (digerleri.error) return KAYIT_HATASI
    }
    const tablo = supabase.from('user_addresses')
    const { data, error } = await (id ? tablo.update(satir).eq('id', id) : tablo.insert(satir)).select().single()
    if (error || !data) return KAYIT_HATASI
    setAdresler((onceki) => {
      const liste = (onceki ?? []).map((x) => (data.is_default ? { ...x, is_default: false } : x))
      return id ? liste.map((x) => (x.id === id ? data : x)) : [...liste, data]
    })
    setForm(null)
    return null
  }

  const sil = async (id: string) => {
    if (!confirm('Bu adresi silmek istediğinize emin misiniz?')) return
    const { error } = await supabase.from('user_addresses').delete().eq('id', id)
    if (error) return setHata('Adres silinemedi. Bağlantınızı kontrol edip yeniden deneyin.')
    setHata(null)
    setAdresler((onceki) => (onceki ?? []).filter((a) => a.id !== id))
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading text-[20px] text-ink">Kayıtlı adreslerim</h2>
        <button type="button" onClick={() => setForm(BOS)} className={dugmeSinifi('primary', 'md')}>
          Yeni adres
        </button>
      </div>

      {hata && (
        <p role="alert" className="mb-4 font-body text-[14px] text-red-700">
          {hata}
        </p>
      )}

      {!adresler ? (
        <p className="font-body text-sm text-muted">Yükleniyor…</p>
      ) : adresler.length === 0 ? (
        !hata && <p className="font-body text-[15px] text-muted">Henüz kayıtlı adresiniz yok.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {adresler.map((a) => (
            <li key={a.id} className="relative border border-line p-5 font-body text-[14px] text-ink-soft">
              {a.is_default && (
                <span className="absolute right-3 top-3 rounded-[2px] bg-ink px-2 py-0.5 text-[11px] uppercase tracking-[0.06em] text-bg">
                  Varsayılan
                </span>
              )}
              <p className="mb-1 text-[15px] font-semibold text-ink">{a.title}</p>
              <p>{a.full_name}</p>
              <p>{a.phone}</p>
              <p>{[a.district, a.city].filter(Boolean).join(', ')}</p>
              <p>{a.address}</p>
              <div className="mt-1 flex gap-5">
                <button
                  type="button"
                  onClick={() => setForm(a)}
                  aria-label={`Düzenle: ${a.title}`}
                  className="inline-flex min-h-[44px] items-center text-ink underline underline-offset-4 transition-colors hover:text-accent-deep"
                >
                  Düzenle
                </button>
                <button
                  type="button"
                  onClick={() => a.id && sil(a.id)}
                  aria-label={`Sil: ${a.title}`}
                  className="inline-flex min-h-[44px] items-center text-red-700 underline underline-offset-4 transition-colors hover:text-red-800"
                >
                  Sil
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {form && <AdresPenceresi ilk={form} onKaydet={kaydet} onKapat={() => setForm(null)} />}
    </div>
  )
}

function AdresPenceresi({
  ilk,
  onKaydet,
  onKapat,
}: {
  ilk: Adres
  onKaydet: (a: Adres) => Promise<string | null>
  onKapat: () => void
}) {
  const kapRef = useRef<HTMLFormElement>(null)
  useKatmanKlavyesi(true, onKapat, kapRef)
  useEffect(() => kaydirmaKilidi(true), [])

  const [a, setA] = useState(ilk)
  const [hatalar, setHatalar] = useState<Hatalar>({})
  const [genel, setGenel] = useState<string | null>(null)
  const [kaydediyor, setKaydediyor] = useState(false)
  const yaz = (alan: keyof Adres) => (deger: string | boolean) => {
    setA((x) => ({ ...x, [alan]: deger }))
    setHatalar((h) => ({ ...h, [alan]: undefined }))
  }

  const gonder = async (e: React.FormEvent) => {
    e.preventDefault()
    const h = eksikler(a)
    setHatalar(h)
    if (Object.values(h).some(Boolean)) {
      requestAnimationFrame(() => kapRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setKaydediyor(true)
    setGenel(await onKaydet(a))
    setKaydediyor(false)
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50">
      {/* Alttaki boşluk: çerez bandı açıkken Kaydet düğmesi bandın altında kalıyordu. */}
      <div className="flex min-h-full items-center justify-center px-4 pt-4 pb-[calc(1rem+var(--nb-consent-h,0px))]">
        <form
          ref={kapRef}
          noValidate
          onSubmit={gonder}
          role="dialog"
          aria-modal="true"
          aria-labelledby="adres-basligi"
          className="w-full max-w-md space-y-3 rounded-[6px] bg-bg p-5 sm:p-6"
        >
          <h3 id="adres-basligi" className="font-heading text-[20px] text-ink">
            {ilk.id ? 'Adresi düzenleyin' : 'Yeni adres'}
          </h3>
          <Input etiket="Adres adı" placeholder="Ev, iş…" maxLength={40} value={a.title} onChange={(e) => yaz('title')(e.target.value)} />
          <Input etiket="Ad soyad" required autoComplete="name" hata={hatalar.full_name} value={a.full_name} onChange={(e) => yaz('full_name')(e.target.value)} />
          <Input etiket="Cep telefonu" required type="tel" autoComplete="tel" placeholder="05xx xxx xx xx" hata={hatalar.phone} value={a.phone} onChange={(e) => yaz('phone')(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <IlIlceSecici
              il={a.city}
              ilce={a.district}
              onIl={yaz('city')}
              onIlce={yaz('district')}
              hatalar={{ il: hatalar.city, ilce: hatalar.district }}
            />
          </div>
          <div>
            <AlanEtiketi htmlFor="adres-acik" zorunlu>
              Açık adres
            </AlanEtiketi>
            <textarea
              id="adres-acik"
              rows={3}
              required
              autoComplete="street-address"
              placeholder="Mahalle, sokak, bina ve daire no"
              aria-invalid={hatalar.address ? true : undefined}
              aria-describedby={hatalar.address ? 'adres-acik-not' : undefined}
              value={a.address}
              onChange={(e) => yaz('address')(e.target.value)}
              className={alanSinifi(hatalar.address, 'resize-none')}
            />
            <AlanNotu id="adres-acik-not" hata={hatalar.address} />
          </div>
          <label className="flex min-h-[44px] items-center gap-2 font-body text-[14px] text-ink">
            <input type="checkbox" checked={a.is_default} onChange={(e) => yaz('is_default')(e.target.checked)} className="h-5 w-5 accent-ink" />
            Varsayılan adres olsun
          </label>
          {genel && (
            <p role="alert" className="font-body text-[13px] text-red-700">
              {genel}
            </p>
          )}
          <div className="flex gap-3 pt-1">
            <button type="submit" disabled={kaydediyor} className={dugmeSinifi('primary', 'md', 'flex-1')}>
              {kaydediyor ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
            <button type="button" onClick={onKapat} className={dugmeSinifi('outline', 'md', 'flex-1')}>
              Vazgeç
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
