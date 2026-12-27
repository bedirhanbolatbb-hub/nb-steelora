'use client'

import { useCallback, useEffect, useState } from 'react'
import { FileText, RotateCcw, Send, Eye, Plus } from 'lucide-react'
import { PBadge, PButton, PCard } from '../_components/ui'
import { useToast } from '../_components/overlays'

/**
 * İade belgeleri ve Trendyol'a kesilecek faturalar (7 Ara 2026).
 * Kural: hiçbir belge önizlenmeden açılmaz; taslak imzasızdır, imza BB'de
 * (GİB İmza). Tutar ve kod tahmin edilmez: iade belgesi asıl faturadan
 * kopyalanır, Trendyol talebi Trendyol ekranından okunmuş kayıttan gelir.
 * Ekranda kişi adı yok.
 */

const tl = (n: number | string) =>
  Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

type Iade = {
  kesilecek: { siparis: string; asilBelge: string; kalemler: { ad: string; adet: number; tutar: number }[]; tutar: number }[]
  kesildi: { siparis: string; tutar: number }[]
  iptalEdilecek: { siparis: string; asilBelge: string; tutar: number }[]
  iptalEdildi: { siparis: string; asilBelge: string }[]
  mevcut: { siparis: string; belge: string; onay: string }[]
  elle: { siparis: string; neden: string }[]
  hatalar: string[]
}

type Talep = { kod: string; sebep: string; oran: number; istisna?: string; haric: number; toplam: number; talepTarihi: string; durum: string; okundu: string }

type Onizleme = {
  tamam: boolean
  neden?: string
  alici?: Record<string, string>
  taslak?: { tarih: string; tip: string; kalem: string; matrah: string; kdv: string; toplam: string; oran: number; not: string }
  acilan?: { belge: string; onay: string } | null
  belge?: string
  onay?: string
  tutar?: string
  gonderildi?: boolean
}

/** Ekranda onaylanan iptalin kimliği; sunucudaki iptalOnayi ile aynı (lib/fatura/iadeIsi.ts). */
const iptalKimligi = (k: { siparis: string; asilBelge: string }) => `${k.siparis}|${k.asilBelge}`

export default function EkFaturalar({ kapali }: { kapali: boolean }) {
  const { push: toast } = useToast()
  const [iade, setIade] = useState<Iade | null>(null)
  const [iadeCalisan, setIadeCalisan] = useState<null | 'goster' | 'taslak' | 'iptal'>(null)
  const [iptalSor, setIptalSor] = useState(false)
  const [talepler, setTalepler] = useState<Talep[]>([])
  const [secili, setSecili] = useState<{ kod: string; tur: 'kes' | 'gonder'; o: Onizleme } | null>(null)
  const [calisan, setCalisan] = useState<string | null>(null)
  const [formAcik, setFormAcik] = useState(false)
  const [form, setForm] = useState({ kod: '', sebep: '', oran: '20', istisna: '', haric: '', toplam: '', talepTarihi: '', durum: 'Fatura Kesmeniz Bekleniyor' })

  const listeyiOku = useCallback(async () => {
    try {
      const r = await fetch('/api/fatura/trendyol?liste=1', { cache: 'no-store' })
      if (r.ok) setTalepler((await r.json()).talepler ?? [])
    } catch {
      /* liste boş kalır */
    }
  }, [])
  useEffect(() => {
    listeyiOku()
  }, [listeyiOku])

  const iadeCalistir = async (is: 'goster' | 'taslak' | 'iptal') => {
    if (iadeCalisan) return
    setIadeCalisan(is)
    try {
      const r = await fetch(`/api/fatura/iade?islem=${is}`, {
        method: 'POST',
        cache: 'no-store',
        ...(is === 'iptal' && {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ onaylanan: (iade?.iptalEdilecek ?? []).map(iptalKimligi) }),
        }),
      })
      if (r.status === 401) throw new Error('Panel oturumu kapanmış; yeniden giriş yapın.')
      const j = await r.json()
      if (!r.ok) throw new Error(j.error ?? 'İade işlemi yapılamadı')
      setIade(j as Iade)
      if (is === 'taslak')
        toast(j.kesildi?.length ? `${j.kesildi.length} iade belgesi taslağı açıldı; GİB'de imzalayın.` : 'Açılacak iade taslağı yok.', 'success')
      if (is === 'iptal')
        toast(j.iptalEdildi?.length ? `${j.iptalEdildi.length} faturaya iptal talebi gönderildi.` : 'İptal talebi gönderilmedi.', j.iptalEdildi?.length ? 'success' : 'danger')
    } catch (e) {
      toast((e as Error).message || 'İade belgeleri okunamadı', 'danger')
    }
    setIptalSor(false)
    setIadeCalisan(null)
  }

  // Bu basışta gönderilenler listede "iptal talebi açıldı" diye durur; yeniden sorulmaz.
  const gonderilen = new Set((iade?.iptalEdildi ?? []).map(iptalKimligi))
  const iptalBekleyen = (iade?.iptalEdilecek ?? []).filter((k) => !gonderilen.has(iptalKimligi(k)))

  const onizle = async (kod: string, tur: 'kes' | 'gonder') => {
    if (calisan) return
    setCalisan(kod)
    setSecili(null)
    try {
      const r = await fetch(`/api/fatura/trendyol?islem=onizle&kod=${encodeURIComponent(kod)}${tur === 'gonder' ? '&gonder=1' : ''}`, { method: 'POST', cache: 'no-store' })
      setSecili({ kod, tur, o: (await r.json()) as Onizleme })
    } catch (e) {
      toast((e as Error).message, 'danger')
    }
    setCalisan(null)
  }

  const onayla = async () => {
    if (!secili || calisan) return
    setCalisan(secili.kod)
    try {
      const r = await fetch(`/api/fatura/trendyol?islem=${secili.tur}&kod=${encodeURIComponent(secili.kod)}&onay=evet`, { method: 'POST' })
      const o = (await r.json()) as Onizleme
      setSecili({ ...secili, o })
      if (o.tamam) toast(secili.tur === 'kes' ? 'Taslak açıldı. GİB\'de imzalayın, sonra "Trendyol\'a gönder".' : 'Fatura ebelge@trendyol.com adresine gönderildi.', 'success')
      else toast(o.neden ?? 'İşlem yapılmadı', 'danger')
    } catch (e) {
      toast((e as Error).message, 'danger')
    }
    setCalisan(null)
  }

  const talepKaydet = async () => {
    const govde = { ...form, oran: Number(form.oran), haric: Number(form.haric.replace(',', '.')), toplam: Number(form.toplam.replace(',', '.')) }
    const r = await fetch('/api/fatura/trendyol?islem=talep', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) })
    const j = await r.json()
    if (j.tamam) {
      setTalepler(j.talepler)
      setFormAcik(false)
      toast('Talep kaydedildi.', 'success')
    } else toast(j.neden ?? 'Kaydedilemedi', 'danger')
  }

  const girdi = (k: keyof typeof form, yer: string) => (
    <input
      value={form[k]}
      onChange={(e) => setForm({ ...form, [k]: e.target.value })}
      placeholder={yer}
      className="w-full rounded-[4px] border border-[var(--p-line)] bg-[var(--p-surface)] px-2 py-1.5 text-[13px]"
    />
  )

  return (
    <>
      <PCard title="İade belgeleri">
        <div className="space-y-3 text-[13px]">
          <p className="text-[12px] text-[var(--p-muted)]">
            Trendyol’da kabul ettiğiniz ve sitede ödemesi iade edilen siparişler, 8 Aralık 2026’dan itibaren. Siparişin tamamı iade edildiyse
            asıl faturaya GİB’de iptal talebi gönderilir; bir kısmı iade edildiyse o kalemler için e-Arşiv İADE faturası taslağı açılır (imza
            sizde). Önce “Göster”e basın; iptal talebi listeyi görüp onayladıktan sonra gider.
          </p>
          <div className="flex flex-wrap gap-2">
            <PButton variant="ghost" onClick={() => iadeCalistir('goster')} disabled={kapali || !!iadeCalisan}>
              <Eye size={14} />
              {iadeCalisan === 'goster' ? 'Bakılıyor… (~30 sn)' : 'Göster'}
            </PButton>
            <PButton onClick={() => iadeCalistir('taslak')} disabled={kapali || !!iadeCalisan}>
              <FileText size={14} />
              {iadeCalisan === 'taslak' ? 'Kesiliyor… (~40 sn)' : 'İade belgelerini kes'}
            </PButton>
            {iptalBekleyen.length > 0 && !iptalSor && (
              <PButton onClick={() => setIptalSor(true)} disabled={kapali || !!iadeCalisan}>
                <RotateCcw size={14} />
                İptal talebi gönder ({iptalBekleyen.length})
              </PButton>
            )}
          </div>
          {iptalSor && iptalBekleyen.length > 0 && (
            <div className="space-y-2 rounded-[6px] border border-[var(--p-line)] p-3">
              <p className="font-medium text-[var(--p-ink)]">Şu faturalar için GİB’e iptal talebi gönderilecek. Bu bir taslak değildir.</p>
              <ul className="space-y-1 text-[12px]">
                {iptalBekleyen.map((k) => (
                  <li key={k.siparis}>
                    Sipariş {k.siparis} · fatura {k.asilBelge} · {tl(k.tutar)} TL
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <PButton onClick={() => iadeCalistir('iptal')} disabled={!!iadeCalisan}>
                  {iadeCalisan === 'iptal' ? 'Gönderiliyor… (~40 sn)' : 'Evet, iptal talebini gönder'}
                </PButton>
                <PButton variant="ghost" onClick={() => setIptalSor(false)} disabled={!!iadeCalisan}>
                  Vazgeç
                </PButton>
              </div>
            </div>
          )}
          {iade && (
            <ul className="space-y-1 text-[12px] text-[var(--p-muted)]">
              {iade.kesilecek.map((k) => (
                <li key={`k${k.siparis}`}>
                  <PBadge tone="warning">kesilecek</PBadge> {k.siparis} · asıl {k.asilBelge} · {k.kalemler.map((x) => `${x.ad} ×${x.adet}`).join(', ')} · {tl(k.tutar)} TL
                </li>
              ))}
              {iptalBekleyen.map((k) => (
                <li key={`ip-${k.siparis}`}>
                  <PBadge tone="warning">iptal edilecek</PBadge> {k.siparis} · fatura {k.asilBelge} · {tl(k.tutar)} TL
                </li>
              ))}
              {(iade.iptalEdildi ?? []).map((k) => (
                <li key={`ie-${k.siparis}`}>
                  <PBadge tone="success">iptal talebi açıldı</PBadge> {k.siparis} · fatura {k.asilBelge}
                </li>
              ))}
              {iade.kesildi.map((k) => (
                <li key={`d${k.siparis}`}>
                  <PBadge tone="success">taslak açıldı</PBadge> {k.siparis} · {tl(k.tutar)} TL
                </li>
              ))}
              {iade.mevcut.map((k) => (
                <li key={`m${k.siparis}`}>
                  <PBadge tone="success">var</PBadge> {k.siparis} · {k.belge || 'numarasız taslak'} ({k.onay})
                </li>
              ))}
              {iade.elle.map((k, i) => (
                <li key={`e${i}`}>
                  <PBadge tone="danger">elle</PBadge> {k.siparis} · {k.neden}
                </li>
              ))}
              {iade.hatalar.map((h, i) => (
                <li key={`h${i}`}>Hata: {h}</li>
              ))}
              {!iade.kesilecek.length && !iade.kesildi.length && !(iade.iptalEdilecek ?? []).length && !(iade.iptalEdildi ?? []).length && !iade.mevcut.length && !iade.elle.length && !iade.hatalar.length && <li>İade yok.</li>}
            </ul>
          )}
        </div>
      </PCard>

      <PCard title="Trendyol’a kesilecek faturalar">
        <div className="space-y-3 text-[13px]">
          <p className="text-[12px] text-[var(--p-muted)]">
            Satıcı panelindeki “Trendyol’a Kesmem Gereken Faturalar” listesi. Alıcı DSM Grup (Trendyol), notta Fatura Kodu. Önizle → taslağı aç →
            GİB’de imzala → Trendyol’a gönder (ebelge@trendyol.com).
          </p>
          {talepler.length === 0 && <p className="text-[12px] text-[var(--p-muted)]">Kayıtlı talep yok.</p>}
          <ul className="space-y-2">
            {talepler.map((t) => (
              <li key={t.kod} className="rounded-[6px] border border-[var(--p-line)] p-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-[var(--p-ink)]">{t.kod}</span>
                  <PBadge tone={/bekleniyor/i.test(t.durum) ? 'warning' : 'success'}>{t.durum || '—'}</PBadge>
                  <span className="text-[12px] text-[var(--p-muted)]">
                    {t.sebep} · KDV %{t.oran}
                    {t.istisna ? ` (istisna ${t.istisna})` : ''} · {tl(t.toplam)} TL · talep {t.talepTarihi}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <PButton variant="ghost" onClick={() => onizle(t.kod, 'kes')} disabled={kapali || !!calisan}>
                    <FileText size={14} />
                    {calisan === t.kod ? 'Bakılıyor…' : 'Önizle ve kes'}
                  </PButton>
                  <PButton variant="ghost" onClick={() => onizle(t.kod, 'gonder')} disabled={kapali || !!calisan}>
                    <Send size={14} />
                    Trendyol’a gönder
                  </PButton>
                </div>
                {secili?.kod === t.kod && (
                  <div className="mt-2 space-y-1 rounded-[4px] bg-[var(--p-bg,#f7f5f0)] p-2 text-[12px]">
                    {!secili.o.tamam && <p className="text-[var(--p-danger)]">Yapılmadı: {secili.o.neden}</p>}
                    {secili.tur === 'kes' && secili.o.taslak && (
                      <>
                        <p>
                          Alıcı: {secili.o.alici?.unvan} · VD {secili.o.alici?.vergiDairesi} · No {secili.o.alici?.vergiNo}
                        </p>
                        <p>
                          Tip {secili.o.taslak.tip} · Kalem: {secili.o.taslak.kalem}
                        </p>
                        <p>
                          Matrah {tl(secili.o.taslak.matrah)} + KDV (%{secili.o.taslak.oran}) {tl(secili.o.taslak.kdv)} = {tl(secili.o.taslak.toplam)} TL
                        </p>
                        <p className="whitespace-pre-line">Not: {secili.o.taslak.not}</p>
                      </>
                    )}
                    {secili.tur === 'gonder' && secili.o.belge && (
                      <p>
                        Belge {secili.o.belge} · {secili.o.onay} · {secili.o.tutar} TL{secili.o.gonderildi ? ' · gönderildi' : ''}
                      </p>
                    )}
                    {secili.o.acilan && <p>Açılan taslak: {secili.o.acilan.belge || 'numarasız'} ({secili.o.acilan.onay})</p>}
                    {secili.o.tamam && !secili.o.acilan && !secili.o.gonderildi && (
                      <PButton onClick={onayla} disabled={!!calisan}>
                        {secili.tur === 'kes' ? 'Doğru, taslağı aç' : 'Doğru, Trendyol’a gönder'}
                      </PButton>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <PButton variant="ghost" onClick={() => setFormAcik(!formAcik)}>
            <Plus size={14} />
            Talep ekle (Trendyol ekranındaki değerlerle)
          </PButton>
          {formAcik && (
            <div className="grid gap-2 sm:grid-cols-2">
              {girdi('kod', 'Fatura Kodu (TZM_…)')}
              {girdi('sebep', 'Talep sebebi')}
              {girdi('oran', 'KDV oranı (0, 1, 10, 20)')}
              {girdi('istisna', '%0 ise istisna kodu (351)')}
              {girdi('haric', 'KDV hariç tutar')}
              {girdi('toplam', 'KDV dahil tutar')}
              {girdi('talepTarihi', 'Talep tarihi gg/aa/yyyy')}
              {girdi('durum', 'Durum')}
              <PButton onClick={talepKaydet}>Kaydet</PButton>
            </div>
          )}
        </div>
      </PCard>
    </>
  )
}
