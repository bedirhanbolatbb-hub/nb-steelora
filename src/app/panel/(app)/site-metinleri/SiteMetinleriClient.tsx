'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PButton, PInput, PTextarea, PSayfaNotu } from '../_components/ui'
import { useKaydedilmemis } from '../_components/useKaydedilmemis'
import { useToast } from '../_components/overlays'
import MetinOner from '../_components/MetinOner'
import MediaUpload from '../_components/MediaUpload'
import { kategoriTanitimi } from '@/lib/metin/kategoriMetni'
import { hediyeMetinleri } from '@/lib/metin/hediyeMetni'
import { LISTE_SAYFALARI } from '@/lib/catalog/categories'
import { GRUPLAR, type Alan } from '@/lib/panel/siteMetniAlanlari'
import HeroCinema from '@/components/home/HeroCinema'
import { SaticiPuaniKarti, SaticiPuaniSatiri } from '@/components/store/SaticiPuani'
import { saticiPuaniDurumu } from '@/lib/metin/saticiPuani'
import {
  HERO_SABLONLARI,
  heroSablonuUygula,
  type HeroBaglami,
  type HeroSablonu,
} from '@/lib/metin/heroSablonlari'

/**
 * Site Metinleri — Faz 22'de baştan yazıldı.
 *
 * ESKİ HÂLİN KUSURU: sayfa mağaza sahibi için değil yazılımcı için
 * hazırlanmıştı. Her alanın yanında teknik anahtar yazıyordu
 * (`marquee_text`, `hero_badge`), "eyebrow" gibi terimler geçiyordu, her
 * alanın AYRI kaydet düğmesi vardı ve doldurulduğu hâlde vitrinde hiçbir
 * yerde görünmeyen alanlar duruyordu.
 *
 * ARAŞTIRMADAN GELEN KURALLAR (Shopify Polaris + Shopify tema ayarları):
 *  · Teknik anahtar (`id`) kullanıcıya ASLA gösterilmez; kullanıcı `label`
 *    görür. Bu mimari bir ayrım, süsleme değil.
 *  · Etiket kısa ve isim hâlinde (1-3 kelime), cümle düzeninde.
 *  · Yardım metni amacı açıklar; biçimli girdilerde örnek "Örnek:" ile verilir.
 *  · Serbest metin alanlarında placeholder KULLANILMAZ — yardım metni kullanılır
 *    (placeholder yazmaya başlayınca kayboluyor ve kontrast sorunu yaratıyor).
 *  · İlgili ayarlar başlık altında gruplanır, grup neyi etkilediğini söyler.
 *  · TEK kaydet: değişen alanlar bir arada kaydedilir (contextual save bar).
 */

function AlanKutusu({
  alan,
  deger,
  degisti,
  onDegis,
}: {
  alan: Alan
  deger: string
  degisti: boolean
  onDegis: (anahtar: string, deger: string) => void
}) {
  const kategoriSlug = alan.anahtar.startsWith('kategori_tanitim_')
    ? alan.anahtar.replace('kategori_tanitim_', '')
    : null

  return (
    <div className={degisti ? 'rounded-[4px] bg-[#f5efe2]/60 p-2 -m-2' : undefined}>
      <label
        htmlFor={`alan-${alan.anahtar}`}
        className="mb-1 block text-[12px] font-medium text-[var(--p-ink-soft)]"
      >
        {alan.etiket}
        {degisti && <span className="ml-2 text-[10px] font-normal text-[var(--p-accent-deep)]">kaydedilmedi</span>}
      </label>
      {alan.tur === 'gorsel' ? (
        // Görsel alanı: mevcut medya yükleme düzeni (MediaUpload) kullanılır —
        // dosya istemcide küçültülür, URL site_content'e METİN olarak yazılır.
        // Kaydetme akışı diğer alanlarla aynı: tek "Kaydet" düğmesi.
        <div className="space-y-2">
          {deger ? (
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={deger}
                alt=""
                className="h-24 w-24 rounded-[4px] border border-[var(--p-line)] object-cover"
              />
              <button
                type="button"
                onClick={() => onDegis(alan.anahtar, '')}
                className="text-[12px] text-[var(--p-muted)] underline underline-offset-4 hover:text-[var(--p-ink)]"
              >
                Kaldır
              </button>
            </div>
          ) : (
            <p className="text-[12px] text-[var(--p-muted)]">Fotoğraf yok — bölüm fotoğrafsız görünür.</p>
          )}
          <MediaUpload
            onUploaded={(url) => onDegis(alan.anahtar, url)}
            etiket={deger ? 'Fotoğrafı değiştir' : 'Fotoğraf yükle'}
          />
        </div>
      ) : alan.tur === 'tarih' ? (
        <PInput
          id={`alan-${alan.anahtar}`}
          type="date"
          value={deger}
          onChange={(e) => onDegis(alan.anahtar, e.target.value)}
          className="max-w-[220px]"
        />
      ) : alan.tur === 'acKapa' ? (
        <label className="flex min-h-[40px] items-center gap-2.5 text-[13px] text-[var(--p-ink)]">
          <input
            id={`alan-${alan.anahtar}`}
            type="checkbox"
            checked={deger === 'evet'}
            onChange={(e) => onDegis(alan.anahtar, e.target.checked ? 'evet' : '')}
            className="h-5 w-5 accent-[var(--p-accent-line)]"
          />
          {deger === 'evet' ? 'Açık' : 'Kapalı'}
        </label>
      ) : alan.cokSatir ? (
        <PTextarea id={`alan-${alan.anahtar}`} rows={2} value={deger} onChange={(e) => onDegis(alan.anahtar, e.target.value)} />
      ) : (
        <PInput id={`alan-${alan.anahtar}`} value={deger} onChange={(e) => onDegis(alan.anahtar, e.target.value)} />
      )}
      {alan.yardim && <p className="mt-1 text-[11px] leading-relaxed text-[var(--p-muted)]">{alan.yardim}</p>}

      {alan.anahtar === 'hediye_metin' && (
        <MetinOner uret={() => hediyeMetinleri().map((v) => v.metin)} onSec={(m) => onDegis(alan.anahtar, m)} />
      )}
      {alan.anahtar === 'hediye_baslik' && (
        <MetinOner uret={() => hediyeMetinleri().map((v) => v.baslik)} onSec={(m) => onDegis(alan.anahtar, m)} />
      )}
      {kategoriSlug && (
        <MetinOner
          uret={() =>
            kategoriTanitimi(
              kategoriSlug,
              LISTE_SAYFALARI.find((c) => c.slug === kategoriSlug)?.title ?? alan.etiket
            )
          }
          onSec={(m) => onDegis(alan.anahtar, m)}
        />
      )}
    </div>
  )
}

/**
 * Hero hazır şablonları + GERÇEK önizleme (Faz 22).
 *
 * Önizleme vitrindeki HeroCinema bileşeninin ta kendisi — panelde ayrı bir
 * taklit çizilmiyor, dolayısıyla "panelde başka, sitede başka" ihtimali yok.
 * Fotoğraf kürasyondan geldiği için önizlemede yok; bileşen o durumda zaten
 * tipografi düzenine düşüyor.
 */
function HeroSablonKutusu({
  baglam,
  degerler,
  onUygula,
}: {
  baglam: HeroBaglami
  degerler: Record<string, string>
  onUygula: (alanlar: Record<string, string>) => void
}) {
  const [sira, setSira] = useState(0)
  const [secili, setSecili] = useState<HeroSablonu['kimlik'] | null>(null)
  const [cihaz, setCihaz] = useState<'masaustu' | 'telefon'>('masaustu')

  const uygula = (kimlik: HeroSablonu['kimlik'], yeniSira: number) => {
    setSecili(kimlik)
    setSira(yeniSira)
    onUygula(heroSablonuUygula(kimlik, baglam, yeniSira) as unknown as Record<string, string>)
  }

  const genislik = cihaz === 'masaustu' ? 1280 : 390
  const olcek = cihaz === 'masaustu' ? 0.42 : 0.62

  return (
    <div className="mb-5 rounded-[4px] border border-[var(--p-line)] bg-[var(--p-surface-muted)] p-3">
      <p className="text-[12px] font-medium text-[var(--p-ink)]">Hazır şablon</p>
      <p className="mt-1 text-[11px] leading-relaxed text-[var(--p-muted)]">
        Şablon seçin, aşağıdaki alanlar bir kerede dolsun. Sonra dilediğinizi elle
        değiştirebilirsiniz. Fotoğraf Kürasyon ekranından seçilir.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {HERO_SABLONLARI.map((sablon) => (
          <button
            key={sablon.kimlik}
            type="button"
            onClick={() => uygula(sablon.kimlik, secili === sablon.kimlik ? sira + 1 : 0)}
            className={
              'rounded-[4px] border px-3 py-2 text-left transition-colors ' +
              (secili === sablon.kimlik
                ? 'border-[var(--p-accent-line)] bg-[var(--p-surface)]'
                : 'border-[var(--p-line)] bg-[var(--p-surface)] hover:border-[var(--p-accent-line)]')
            }
          >
            <span className="block text-[12px] font-medium text-[var(--p-ink)]">
              {sablon.ad}
              {secili === sablon.kimlik && (
                <span className="ml-1 text-[10px] font-normal text-[var(--p-accent-deep)]">· başka öner</span>
              )}
            </span>
            <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--p-muted)]">
              {sablon.aciklama}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <p className="text-[11px] text-[var(--p-muted)]">Önizleme</p>
        <div className="ml-auto flex gap-1">
          {(['masaustu', 'telefon'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCihaz(c)}
              className={
                'rounded-[4px] px-2 py-1 text-[11px] ' +
                (cihaz === c
                  ? 'bg-[var(--p-ink)] text-[var(--p-surface)]'
                  : 'text-[var(--p-muted)] hover:text-[var(--p-ink)]')
              }
            >
              {c === 'masaustu' ? 'Masaüstü' : 'Telefon'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 overflow-hidden rounded-[4px] border border-[var(--p-line)] bg-white">
        <div style={{ height: (cihaz === 'masaustu' ? 620 : 700) * olcek }}>
          <div
            style={{
              width: genislik,
              transform: `scale(${olcek})`,
              transformOrigin: 'top left',
              pointerEvents: 'none',
            }}
          >
            <HeroCinema c={degerler} image={null} imageHref={null} />
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Trendyol satıcı puanı önizlemesi (8 Kas 2026). Vitrindeki bileşenlerin ta
 * kendisi — "panelde başka, sitede başka" ihtimali yok. Rozet gizliyse
 * nedenini söyler (boş puan, eski tarih …).
 */
function SaticiPuaniOnizleme({ degerler }: { degerler: Record<string, string> }) {
  const { veri, neden } = saticiPuaniDurumu(degerler)
  return (
    <div className="mt-4 rounded-[4px] border border-[var(--p-line)] bg-[var(--p-surface-muted)] p-3">
      <p className="text-[11px] text-[var(--p-muted)]">
        {veri ? 'Önizleme — vitrinde böyle görünür' : 'Rozet şu an vitrinde görünmüyor'}
      </p>
      {veri ? (
        <div className="mt-2 space-y-3 rounded-[4px] bg-white p-3">
          <SaticiPuaniKarti veri={veri} />
          <SaticiPuaniSatiri veri={veri} />
        </div>
      ) : (
        <p className="mt-1 text-[12px] text-[var(--p-ink)]">{neden}</p>
      )}
    </div>
  )
}

export default function SiteMetinleriClient({
  metinler,
  slaytYayinda,
  heroBaglami,
}: {
  metinler: { key: string; value: string }[]
  /** Ana sayfada slayt gösteriliyor: açılış bölümünün yazıları görünmez. */
  slaytYayinda: boolean
  heroBaglami: HeroBaglami
}) {
  const router = useRouter()
  const { push: toast } = useToast()
  const orijinal = useMemo(() => Object.fromEntries(metinler.map((m) => [m.key, m.value])), [metinler])
  const [degerler, setDegerler] = useState<Record<string, string>>(orijinal)
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const degisenler = useMemo(
    () => Object.keys(degerler).filter((k) => (degerler[k] ?? '') !== (orijinal[k] ?? '')),
    [degerler, orijinal]
  )

  useKaydedilmemis(degisenler.length > 0)

  const degistir = useCallback((anahtar: string, deger: string) => {
    setDegerler((o) => ({ ...o, [anahtar]: deger }))
  }, [])

  // TEK KAYDET: değişen alanlar bir arada gönderilir. Alan başına kaydet
  // düğmesi, on alanı değiştiren birinin on kez tıklamasını gerektiriyordu.
  const hepsiniKaydet = async () => {
    if (degisenler.length === 0) return
    setKaydediliyor(true)
    const hatalar: string[] = []
    const alanAdi = (key: string) => GRUPLAR.flatMap((g) => g.alanlar).find((a) => a.anahtar === key)?.etiket ?? key
    for (const key of degisenler) {
      try {
        const res = await fetch('/api/panel/content', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value: degerler[key] ?? '' }),
        })
        if (res.ok) continue
        const d = await res.json().catch(() => null)
        // Oturum bittiyse ne yapılacağını bildirim kutusu söyler.
        hatalar.push(d?.error === 'Unauthorized' ? 'Unauthorized' : `${alanAdi(key)}: ${d?.error ?? 'kaydedilemedi'}`)
      } catch {
        hatalar.push(`${alanAdi(key)}: bağlantı kurulamadı`)
      }
    }
    setKaydediliyor(false)
    const kaydedilen = degisenler.length - hatalar.length
    if (kaydedilen > 0) {
      toast(`${kaydedilen} alan kaydedildi — vitrin birkaç dakika içinde güncellenir`, 'success')
      router.refresh()
    }
    if (hatalar.length > 0) toast(hatalar.includes('Unauthorized') ? 'Unauthorized' : hatalar.join(' · '), 'danger')
  }

  const vazgec = () => setDegerler(orijinal)

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-40 sm:pb-28">
      <PSayfaNotu>
        Vitrinde geçen sabit yazıları — başlıklar, açıklamalar, kargo ve iade bilgileri —
        buradan düzenlersiniz.
      </PSayfaNotu>
      <p className="rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] px-4 py-3 text-[12px] leading-relaxed text-[var(--p-ink-soft)]">
        Buradaki yazılar sitenin sabit metinleridir. Değişiklikler kaydedildikten sonra
        vitrine birkaç dakika içinde yansır.{' '}
        <span className="text-[var(--p-muted)]">
          Yazı tipi, punto ve renkler burada ayarlanmaz — tasarım dili markanın parçasıdır ve
          sabittir.
        </span>
      </p>

      {GRUPLAR.map((grup) => (
        <section key={grup.baslik} className="rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] p-4">
          <h2 className="text-[14px] font-medium text-[var(--p-ink)]">{grup.baslik}</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-[var(--p-muted)]">{grup.neyiEtkiler}</p>
          {grup.baslik === 'Trendyol satıcı puanı' && <SaticiPuaniOnizleme degerler={degerler} />}
          {grup.baslik === 'Ana sayfa — açılış bölümü' && slaytYayinda && (
            <p className="mt-3 rounded-[4px] bg-[var(--p-warning-bg)] px-3 py-2 text-[12px] leading-relaxed text-[var(--p-ink)]">
              Bu yazılar şu an görünmüyor: ana sayfada Kürasyon&apos;daki slaytlar yayında. Slayt yazıları
              Kürasyon ekranından değişir.
            </p>
          )}
          {grup.baslik === 'Ana sayfa — açılış bölümü' && (
            <div className="mt-4">
              <HeroSablonKutusu
                baglam={heroBaglami}
                degerler={degerler}
                onUygula={(alanlar) => setDegerler((o) => ({ ...o, ...alanlar }))}
              />
            </div>
          )}
          <div className="mt-4 space-y-4">
            {grup.alanlar.map((alan) => (
              <AlanKutusu
                key={alan.anahtar}
                alan={alan}
                deger={degerler[alan.anahtar] ?? ''}
                degisti={(degerler[alan.anahtar] ?? '') !== (orijinal[alan.anahtar] ?? '')}
                onDegis={degistir}
              />
            ))}
          </div>
        </section>
      ))}

      {/* Kaydedilmemiş değişiklik çubuğu — Shopify'ın contextual save bar deseni. */}
      {degisenler.length > 0 && (
        <div className="fixed inset-x-0 bottom-[56px] z-40 border-t sm:bottom-0 border-[var(--p-line)] bg-[var(--p-surface)]/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <p className="text-[13px] text-[var(--p-ink)]">
              <strong>{degisenler.length}</strong> alan değişti, kaydedilmedi
            </p>
            <div className="ml-auto flex gap-2">
              <PButton variant="ghost" onClick={vazgec} disabled={kaydediliyor}>
                Geri al
              </PButton>
              <PButton onClick={hepsiniKaydet} disabled={kaydediliyor}>
                {kaydediliyor ? 'Kaydediliyor…' : 'Kaydet'}
              </PButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
