'use client'

import { useCallback, useEffect, useState } from 'react'
import { FileText, PenLine, Upload, RefreshCcw } from 'lucide-react'
import { PBadge, PButton, PCard, PSayfaNotu } from '../_components/ui'
import { useToast } from '../_components/overlays'
import EkFaturalar from './EkFaturalar'

/**
 * Üç adım: 1) Kes (taslak açar) 2) GİB'de imzala (BB, tek SMS) 3) Trendyol'a yükle.
 * Sunucudaki denetimler aynen geçerli: şüphede yüklemez, "elle" diye yazar.
 * Ekranda kişi adı gösterilmez; yalnız sipariş numarası ve tutar.
 */

type Durum = {
  kesilecek: number
  imzaBekleyen: number
  yuklenecek: number
  elle: { siparis: string; neden: string }[]
  hatalar: string[]
  durduruldu: boolean
  otomatikYukleme?: string
  gib?: string
  zaman?: string
}

type Sonuc = { baslik: string; satirlar: string[]; ton: 'success' | 'warning' | 'danger' }

const GIB = 'https://earsivportal.efatura.gov.tr/intragiris.html'
const tl = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function FaturaClient() {
  const { push: toast } = useToast()
  const [durum, setDurum] = useState<Durum | null>(null)
  const [okunuyor, setOkunuyor] = useState(false)
  const [calisan, setCalisan] = useState<null | 'kes' | 'yukle'>(null)
  const [sonuc, setSonuc] = useState<Sonuc | null>(null)
  const [gibCalisan, setGibCalisan] = useState(false)
  const [acSor, setAcSor] = useState(false)

  const oku = useCallback(async () => {
    setOkunuyor(true)
    try {
      const r = await fetch('/api/fatura', { cache: 'no-store' })
      if (r.status === 401) throw new Error('Panel oturumu kapanmış; yeniden giriş yapın.')
      if (!r.ok) throw new Error('Fatura durumu okunamadı; birkaç dakika sonra yeniden deneyin.')
      const j = await r.json()
      setDurum({
        kesilecek: j.kesilecek?.length ?? 0,
        imzaBekleyen: j.imzaBekleyen ?? 0,
        yuklenecek: (j.yuklenecek?.length ?? 0) + (j.musteriyeGonderilecek?.length ?? 0),
        elle: j.elle ?? [],
        hatalar: j.hatalar ?? [],
        durduruldu: !!j.durduruldu,
        otomatikYukleme: j.otomatikYukleme,
        gib: j.gib,
        zaman: j.zaman,
      })
    } catch (e) {
      toast((e as Error).message || 'Durum okunamadı', 'danger')
    }
    setOkunuyor(false)
  }, [toast])

  useEffect(() => {
    oku()
  }, [oku])

  const gibAyarla = async (is: 'ac' | 'kapat') => {
    if (gibCalisan) return
    setGibCalisan(true)
    try {
      const r = await fetch(`/api/fatura?gib=${is}`, { method: 'POST' })
      if (!r.ok) throw new Error(r.status === 401 ? 'Panel oturumu kapanmış; yeniden giriş yapın.' : 'Ayar kaydedilemedi.')
      const j = await r.json()
      toast(j.gib === 'açık' ? 'Site yeniden GİB’e girecek.' : 'Site artık GİB’e girmiyor.', 'success')
      setAcSor(false)
      await oku()
    } catch (e) {
      toast((e as Error).message, 'danger')
    }
    setGibCalisan(false)
  }

  const calistir = async (is: 'kes' | 'yukle') => {
    if (calisan) return // çift dokunma koruması
    setCalisan(is)
    setSonuc(null)
    try {
      const r = await fetch(is === 'yukle' ? '/api/fatura?yukle=evet' : '/api/fatura', { method: 'POST' })
      if (r.status === 401) throw new Error('Panel oturumu kapanmış; yeniden giriş yapın.')
      const j = await r.json()
      const satirlar: string[] = []
      for (const k of j.kesildi ?? []) satirlar.push(`Taslak açıldı: ${k.siparis} · ${tl(k.tutar)} TL`)
      for (const y of j.yuklendi ?? []) satirlar.push(`Trendyol'a yüklendi: ${y.siparis} · ${y.belge}${y.dogrulandi ? '' : ' (doğrulanamadı)'}`)
      for (const y of j.musteriyeGonderildi ?? []) satirlar.push(`Site siparişi, müşteriye gönderildi: ${y.siparis} · ${y.belge}`)
      for (const e of j.elle ?? []) satirlar.push(`Elle bakılacak: ${e.siparis} · ${e.neden}`)
      for (const h of j.hatalar ?? []) satirlar.push(`Hata: ${h}`)
      const kesilen = j.kesildi?.length ?? 0
      const yuklenen = (j.yuklendi?.length ?? 0) + (j.musteriyeGonderildi?.length ?? 0)
      const kilitli = (j.hatalar ?? []).some((h: string) => /kilit|süren/i.test(h))
      let baslik =
        is === 'kes'
          ? kesilen
            ? `${kesilen} fatura taslağı açıldı. Şimdi GİB'de imzalayın.`
            : 'Kesilecek yeni fatura yok.'
          : yuklenen
            ? `${yuklenen} fatura yerine ulaştı (Trendyol ya da müşterinin e-postası).`
            : j.imzaBekleyen
              ? `Yüklenecek fatura yok; ${j.imzaBekleyen} taslak imza bekliyor.`
              : 'Yüklenecek fatura yok.'
      if (kilitli) baslik = 'Şu an başka bir fatura turu sürüyor; birkaç dakika sonra yeniden deneyin.'
      const ton: Sonuc['ton'] = j.durduruldu || (j.hatalar ?? []).length ? 'danger' : (j.elle ?? []).length ? 'warning' : 'success'
      setSonuc({ baslik, satirlar, ton })
      toast(baslik, ton === 'danger' ? 'danger' : 'success')
    } catch (e) {
      const m = (e as Error).message || 'İşlem başarısız'
      toast(m, 'danger')
      setSonuc({ baslik: m, satirlar: [], ton: 'danger' })
    }
    setCalisan(null)
    oku()
  }

  // Trendyol ya da GİB yanıt vermediyse "0" yanıltır: faturası kesilmemiş sipariş
  // yokmuş gibi görünür. Hata varken 0 yerine "?" basılır.
  const okunamadi = !durum || durum.hatalar.length > 0
  const gibKapali = durum?.gib === 'kapalı'
  const sayi = (n: number | undefined) => (okunuyor && !durum ? '…' : okunamadi && !n ? '?' : String(n ?? 0))

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PCard>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-[13px] font-medium text-[var(--p-ink)]">
              Sitenin GİB’e girişi: {durum ? (gibKapali ? 'kapalı' : 'açık') : '…'}
            </p>
            <p className="text-[12px] text-[var(--p-muted)]">
              {gibKapali
                ? 'Site GİB’e girmez, taslak açmaz, fatura yüklemez. Faturaları GİB’de siz hazırlayıp imzalar, Trendyol’a siz yüklersiniz. Faturasız siparişler burada görünür, yenisi olunca e-posta gelir.'
                : 'Site her gün GİB’e kayıtlı bilgilerle kendisi girer ve taslakları hazırlar.'}
            </p>
          </div>
          {durum && !gibKapali && (
            <PButton variant="ghost" onClick={() => gibAyarla('kapat')} disabled={gibCalisan}>
              Girişi kapat
            </PButton>
          )}
          {gibKapali && !acSor && (
            <PButton variant="ghost" onClick={() => setAcSor(true)} disabled={gibCalisan}>
              Girişi aç
            </PButton>
          )}
          {gibKapali && acSor && (
            <div className="flex flex-wrap gap-2">
              <PButton onClick={() => gibAyarla('ac')} disabled={gibCalisan}>
                Evet, site GİB’e girsin
              </PButton>
              <PButton variant="ghost" onClick={() => setAcSor(false)} disabled={gibCalisan}>
                Vazgeç
              </PButton>
            </div>
          )}
        </div>
      </PCard>

      {!gibKapali && <PSayfaNotu>
        Trendyol ve nbsteelora.com siparişlerinin faturaları her gün 07.10 ve 18.10’da kendiliğinden kesilir; imzadan sonra Trendyol
        siparişininki Trendyol’a yüklenir, site siparişininki müşterinin e-postasına PDF olarak gider. Beklemek istemediğinizde üç adım:
        kes, GİB’de imzala, yükle ve gönder. Bu sayfayı telefonunuzun ana ekranına ya da Dock’a ekleyebilirsiniz.
      </PSayfaNotu>}

      <div className="grid gap-3 sm:grid-cols-3">
        <PCard>
          <div className="flex h-full flex-col gap-3">
            <div className="flex items-center gap-2 text-[12px] font-medium tracking-wide text-[var(--p-muted)]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--p-ink)] text-[12px] text-white">1</span>
              KES
            </div>
            <p className="text-[28px] font-semibold leading-none text-[var(--p-ink)]">{sayi(durum?.kesilecek)}</p>
            <p className="text-[12px] text-[var(--p-muted)]">{gibKapali ? 'faturası henüz yüklenmemiş sipariş' : 'faturası kesilmemiş sipariş'}</p>
            <PButton className="mt-auto min-h-[52px] text-[15px]" onClick={() => calistir('kes')} disabled={!!calisan || !durum || gibKapali}>
              <FileText size={16} />
              {calisan === 'kes' ? 'Kesiliyor… (~30 sn)' : 'Faturaları kes'}
            </PButton>
          </div>
        </PCard>

        <PCard>
          <div className="flex h-full flex-col gap-3">
            <div className="flex items-center gap-2 text-[12px] font-medium tracking-wide text-[var(--p-muted)]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--p-ink)] text-[12px] text-white">2</span>
              İMZALA
            </div>
            <p className="text-[28px] font-semibold leading-none text-[var(--p-ink)]">{gibKapali ? '–' : sayi(durum?.imzaBekleyen)}</p>
            <p className="text-[12px] text-[var(--p-muted)]">imza bekleyen taslak (GİB’de, tek SMS)</p>
            <a
              href={GIB}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-auto inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-[4px] border border-[var(--p-line)] bg-[var(--p-surface)] px-4 text-[15px] font-medium text-[var(--p-ink)] hover:border-[var(--p-ink)]"
            >
              <PenLine size={16} />
              GİB’i aç
            </a>
          </div>
        </PCard>

        <PCard>
          <div className="flex h-full flex-col gap-3">
            <div className="flex items-center gap-2 text-[12px] font-medium tracking-wide text-[var(--p-muted)]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--p-ink)] text-[12px] text-white">3</span>
              YÜKLE
            </div>
            <p className="text-[28px] font-semibold leading-none text-[var(--p-ink)]">{gibKapali ? '–' : sayi(durum?.yuklenecek)}</p>
            <p className="text-[12px] text-[var(--p-muted)]">imzalı, gitmeye hazır (Trendyol’a; site siparişi müşterinin e-postasına)</p>
            <PButton className="mt-auto min-h-[52px] text-[15px]" onClick={() => calistir('yukle')} disabled={!!calisan || !durum || gibKapali}>
              <Upload size={16} />
              {calisan === 'yukle' ? 'Yükleniyor… (~40 sn)' : 'Yükle ve gönder'}
            </PButton>
          </div>
        </PCard>
      </div>

      {sonuc && (
        <PCard>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <PBadge tone={sonuc.ton}>{sonuc.ton === 'success' ? 'Tamam' : sonuc.ton === 'warning' ? 'Bakılacak var' : 'Sorun'}</PBadge>
              <p className="text-[13px] font-medium text-[var(--p-ink)]">{sonuc.baslik}</p>
            </div>
            {sonuc.satirlar.length > 0 && (
              <ul className="space-y-1 text-[12px] text-[var(--p-muted)]">
                {sonuc.satirlar.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            )}
            <p className="text-[12px] text-[var(--p-muted)]">Özeti ayrıca e-postanıza da gönderdik.</p>
          </div>
        </PCard>
      )}

      {durum && (durum.durduruldu || durum.elle.length > 0 || durum.hatalar.length > 0) && (
        <PCard title="Dikkat">
          <ul className="space-y-1 text-[12px] text-[var(--p-muted)]">
            {durum.durduruldu && <li>Otomatik yükleme bir kontrolden geçmediği için durduruldu; e-postadaki açıklamaya bakın.</li>}
            {durum.elle.map((e, i) => (
              <li key={`e${i}`}>Elle bakılacak: {e.siparis} · {e.neden}</li>
            ))}
            {durum.hatalar.map((h, i) => (
              <li key={`h${i}`}>{h}</li>
            ))}
          </ul>
        </PCard>
      )}

      <EkFaturalar />

      <div className="flex items-center gap-3 text-[12px] text-[var(--p-muted)]">
        <PButton variant="ghost" onClick={oku} disabled={okunuyor || !!calisan}>
          <RefreshCcw size={14} className={okunuyor ? 'animate-spin' : ''} />
          Durumu yenile
        </PButton>
        {durum?.zaman && <span>Son bakış: {durum.zaman}</span>}
        {durum?.otomatikYukleme && <span>· Otomatik yükleme {durum.otomatikYukleme}</span>}
      </div>
    </div>
  )
}
