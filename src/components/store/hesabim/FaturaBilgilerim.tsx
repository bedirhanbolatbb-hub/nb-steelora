'use client'

import { useEffect, useState } from 'react'
import { dugmeSinifi } from '@/components/ui/Button'
import Input, { AlanEtiketi, alanSinifi } from '@/components/ui/Input'
import { ALAN_HATALARI, vergiNumarasi } from '@/lib/odeme/dogrulama'
import { createClient } from '@/lib/supabase/client'
import { KAYIT_HATASI } from './Adreslerim'

const BOS = {
  billing_type: 'individual',
  full_name: '',
  company_name: '',
  tax_office: '',
  tax_no: '',
  city: '',
  district: '',
  address: '',
}
type Fatura = typeof BOS
type Hatalar = Partial<Record<keyof Fatura, string>>

/**
 * Hesabım → Fatura bilgilerim (22 Ara 2026'da ayrıldı). İkinci kayıt yeni satır
 * açıyordu: form sonraki ziyarette boşalıyor, ödeme sayfasına düzeltilmemiş
 * vergi numarası geliyordu. Artık kaydın kimliği tutulur, en yenisi okunur.
 */
export default function FaturaBilgilerim({ uyeId }: { uyeId: string }) {
  const supabase = createClient()
  const [kimlik, setKimlik] = useState<string | null>(null)
  const [form, setForm] = useState<Fatura>(BOS)
  const [hatalar, setHatalar] = useState<Hatalar>({})
  const [durum, setDurum] = useState<'okunuyor' | 'okunamadi' | 'hazir' | 'kaydediliyor' | 'kaydedildi' | 'hata'>('okunuyor')

  useEffect(() => {
    supabase
      .from('user_billing')
      .select('*')
      .eq('user_id', uyeId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        // Boş form "kaydınız yok" demek olurdu; müşteri ikinci satır açardı.
        if (error) return setDurum('okunamadi')
        if (data) {
          setKimlik(data.id)
          setForm(Object.fromEntries(Object.keys(BOS).map((k) => [k, data[k] || BOS[k as keyof Fatura]])) as Fatura)
        }
        setDurum('hazir')
      })
    // Sekme açılınca bir kez okunur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uyeId])

  const kurumsal = form.billing_type === 'corporate'
  const okunmadi = durum === 'okunuyor' || durum === 'okunamadi'
  const yaz = (alan: keyof Fatura) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [alan]: e.target.value }))
    setHatalar((h) => ({ ...h, [alan]: undefined }))
    if (!okunmadi) setDurum('hazir')
  }

  const kaydet = async (e: React.FormEvent) => {
    e.preventDefault()
    const h: Hatalar = kurumsal
      ? {
          company_name: form.company_name.trim() ? undefined : ALAN_HATALARI.firma,
          tax_office: form.tax_office.trim() ? undefined : ALAN_HATALARI.vergiDairesi,
          tax_no: vergiNumarasi(form.tax_no) ? undefined : ALAN_HATALARI.vergiNo,
        }
      : {}
    setHatalar(h)
    if (Object.values(h).some(Boolean)) return
    setDurum('kaydediliyor')
    const satir = { ...form, user_id: uyeId }
    const tablo = supabase.from('user_billing')
    const { data, error } = await (kimlik ? tablo.update(satir).eq('id', kimlik) : tablo.insert(satir)).select('id').single()
    if (error || !data) return setDurum('hata')
    setKimlik(data.id)
    setDurum('kaydedildi')
  }

  return (
    <form noValidate onSubmit={kaydet} className="max-w-md">
      <h2 className="mb-6 font-heading text-[20px] text-ink">Fatura bilgilerim</h2>

      <div role="group" aria-label="Fatura türü" className="mb-6 flex border border-line">
        {(['individual', 'corporate'] as const).map((tur) => (
          <button
            key={tur}
            type="button"
            aria-pressed={form.billing_type === tur}
            onClick={() => {
              setForm((f) => ({ ...f, billing_type: tur }))
              setHatalar({})
              if (!okunmadi) setDurum('hazir')
            }}
            className={`min-h-[44px] flex-1 font-body text-[14px] transition-colors ${
              form.billing_type === tur ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'
            }`}
          >
            {tur === 'individual' ? 'Bireysel' : 'Kurumsal'}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {kurumsal ? (
          <>
            <Input etiket="Firma unvanı" required hata={hatalar.company_name} value={form.company_name} onChange={yaz('company_name')} />
            <Input etiket="Vergi dairesi" required hata={hatalar.tax_office} value={form.tax_office} onChange={yaz('tax_office')} />
            <Input etiket="Vergi numarası" required inputMode="numeric" hata={hatalar.tax_no} value={form.tax_no} onChange={yaz('tax_no')} />
          </>
        ) : (
          /* Faz 28: TC Kimlik No sorulmaz; nihai tüketiciye kesilen faturada zorunlu değil. */
          <Input etiket="Ad soyad" autoComplete="name" value={form.full_name} onChange={yaz('full_name')} />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Input etiket="İl" value={form.city} onChange={yaz('city')} />
          <Input etiket="İlçe" value={form.district} onChange={yaz('district')} />
        </div>
        <div>
          <AlanEtiketi htmlFor="fatura-adresi">Fatura adresi</AlanEtiketi>
          <textarea id="fatura-adresi" rows={3} value={form.address} onChange={yaz('address')} className={alanSinifi(null, 'resize-none')} />
        </div>
      </div>

      <button type="submit" disabled={okunmadi || durum === 'kaydediliyor'} className={dugmeSinifi('primary', 'md', 'mt-4')}>
        {durum === 'kaydediliyor' ? 'Kaydediliyor…' : 'Kaydet'}
      </button>
      <p
        role="status"
        className={`mt-2 min-h-[20px] font-body text-[13px] ${durum === 'hata' || durum === 'okunamadi' ? 'text-red-700' : 'text-ink-soft'}`}
      >
        {durum === 'hata'
          ? KAYIT_HATASI
          : durum === 'okunamadi'
            ? 'Fatura bilgileriniz okunamadı. Bağlantınızı kontrol edip sayfayı yenileyin.'
            : durum === 'kaydedildi'
              ? 'Kaydedildi.'
              : ''}
      </p>
    </form>
  )
}
