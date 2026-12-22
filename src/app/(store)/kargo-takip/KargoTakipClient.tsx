'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import Input from '@/components/ui/Input'
import SonrakiSiparisKuponu from '@/components/store/SonrakiSiparisKuponu'
import { dugmeSinifi } from '@/components/ui/Button'
import { whatsappUrl } from '@/lib/contact'
import { talepEtiketi, type TalepTipi } from '@/lib/iade/akis'
import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'
import type { SiparisEkrani } from '@/lib/orders/siparisEkrani'

const ADIMLAR = ['Hazırlanıyor', 'Kargoda', 'Dağıtımda', 'Teslim edildi']

const ts = (t: string) =>
  new Date(t).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Istanbul' })

type Sorgu = { tracking_code: string } | { order_number: string; email: string }

const aboneYok = () => () => {}

export default function KargoTakipClient() {
  // Postadaki bağlantı numarayı ve takip kodunu taşır (?no=…&kod=…). Sayfa
  // önbellekten geldiği için sunucu bunları bilmez; müşterinin yazdığı baskındır.
  const adres = new URLSearchParams(useSyncExternalStore(aboneYok, () => window.location.search, () => ''))
  const gelenKod = (adres.get('kod') ?? '').trim()
  const [secilenMod, setMod] = useState<'siparis' | 'kod' | null>(null)
  const mod = secilenMod ?? (gelenKod ? 'kod' : 'siparis')
  const [yazilanNo, setSiparisNo] = useState<string | null>(null)
  const siparisNo = yazilanNo ?? (adres.get('no') ?? '').trim()
  const [eposta, setEposta] = useState('')
  const [yazilanKod, setKod] = useState<string | null>(null)
  const kod = yazilanKod ?? gelenKod
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [sonuc, setSonuc] = useState<SiparisEkrani | null>(null)
  /** Ekrandaki sonucu getiren sorgu: talep aynı bilgilerle açılır, alan sonradan değişse de. */
  const [sorgulanan, setSorgulanan] = useState<Sorgu | null>(null)
  const sonucBasligi = useRef<HTMLHeadingElement>(null)

  const sorgula = useCallback(async (sorgu: Sorgu) => {
    // Tarayıcının kendi hata cümlesi ("Failed to fetch") ekrana basılmaz.
    const res = await fetch('/api/kargo-takip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sorgu),
    }).catch(() => null)
    const data = res ? await res.json().catch(() => null) : null
    if (!data) {
      setHata('Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.')
    } else if (!res?.ok) {
      setHata(data.error || 'Şu an sorgulanamadı. Birkaç dakika sonra yeniden deneyin.')
    } else {
      setSonuc(data)
      setSorgulanan(sorgu)
      setHata(null)
    }
    setYukleniyor(false)
  }, [])

  // Sonuç formun altında çizilir; odak ona verilir ki klavye ve ekran okuyucu
  // kullanan müşteri de yanıtı duysun.
  useEffect(() => {
    if (sonuc) sonucBasligi.current?.focus({ preventScroll: true })
  }, [sonuc])

  // Takip kodu bağlantıyla geldiyse sayfa açılınca bir kez kendiliğinden sorgular.
  useEffect(() => {
    if (!gelenKod) return
    const sira = setTimeout(() => sorgula({ tracking_code: gelenKod }), 0)
    return () => clearTimeout(sira)
  }, [gelenKod, sorgula])

  const gonder = (e: React.FormEvent) => {
    e.preventDefault()
    setYukleniyor(true)
    setHata(null)
    setSonuc(null)
    sorgula(mod === 'kod' ? { tracking_code: kod } : { order_number: siparisNo, email: eposta })
  }

  const bekliyor = yukleniyor || Boolean(gelenKod && !sonuc && !hata && secilenMod === null && yazilanKod === null)
  const talep = sonuc?.talep?.talepler[0]
  const sahibi = sorgulanan && 'email' in sorgulanan ? sorgulanan : null

  return (
    <div className="mx-auto mt-10 max-w-[560px]">
      {/* Sorgulama biçimi */}
      <div className="flex gap-6 border-b border-line">
        {(
          [
            ['siparis', 'Sipariş numarası ile'],
            ['kod', 'Takip kodu ile'],
          ] as const
        ).map(([deger, etiket]) => (
          <button
            key={deger}
            type="button"
            onClick={() => setMod(deger)}
            aria-pressed={mod === deger}
            className={`-mb-px inline-flex min-h-[44px] items-center border-b font-body text-[14px] transition-colors ${
              mod === deger ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-soft hover:text-ink'
            }`}
          >
            {etiket}
          </button>
        ))}
      </div>

      <form onSubmit={gonder} className="mt-6 space-y-4">
        {mod === 'siparis' ? (
          <>
            {/* 24 Kas 2026: etiket yalnız yer tutucuydu ve alan 14 px idi
                (iPhone'da dokununca sayfa yakınlaşıyordu). */}
            <Input
              etiket="Sipariş numarası"
              ipucu="Sipariş onay e-postanızda yazar."
              placeholder="NBS-…"
              autoComplete="off"
              autoCapitalize="characters"
              value={siparisNo}
              onChange={(e) => setSiparisNo(e.target.value)}
              required
            />
            <Input
              etiket="Siparişte kullandığınız e-posta"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="ornek@eposta.com"
              value={eposta}
              onChange={(e) => setEposta(e.target.value)}
              required
            />
          </>
        ) : (
          <Input
            etiket="Takip kodu"
            ipucu="Kargo e-postanızda yazar."
            autoComplete="off"
            autoCapitalize="characters"
            value={kod}
            onChange={(e) => setKod(e.target.value)}
            required
          />
        )}

        <button
          type="submit"
          disabled={bekliyor}
          className={dugmeSinifi('primary', 'lg', 'w-full')}
        >
          {bekliyor ? 'Sorgulanıyor…' : 'Siparişimi sorgula'}
        </button>
      </form>

      {hata && (
        <p role="alert" className="mt-5 border border-line bg-surface-muted px-4 py-3 text-[14px] leading-relaxed text-ink-soft">
          {hata}{' '}
          <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-accent-deep underline underline-offset-4">
            WhatsApp&apos;ı aç
          </a>
        </p>
      )}

      {sonuc && (
        <section className="mt-10">
          <p className="text-[12px] uppercase tracking-[0.1em] text-muted">Sipariş {sonuc.siparisNo}</p>
          <h2
            ref={sonucBasligi}
            tabIndex={-1}
            className="mt-3 font-heading text-[28px] font-medium leading-tight text-ink focus:shadow-none focus:outline-none"
          >
            {sonuc.baslik}
          </h2>
          {sonuc.mesaj && <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{sonuc.mesaj}</p>}

          {sonuc.eylem === 'odeme-bilgileri' && (
            <Link
              prefetch={false}
              href={`/siparis-tamamlandi?siparis=${encodeURIComponent(sonuc.siparisNo)}&odeme=havale`}
              className={dugmeSinifi('outline', 'md', 'mt-5')}
            >
              Ödeme bilgilerini aç
            </Link>
          )}
          {sonuc.eylem === 'odeme-kontrol' && (
            /* Düz bağlantı: ödeme sonucunu bankaya soran uç, önceden yüklenmemeli. */
            <a
              href={`/api/payment/tosla-donus?OrderId=${encodeURIComponent(sonuc.siparisNo)}`}
              className={dugmeSinifi('outline', 'md', 'mt-5')}
            >
              Sonucu şimdi kontrol et
            </a>
          )}
          {sonuc.eylem === 'bize-yazin' && (
            <a
              href={whatsappUrl(`Sipariş numaram: ${sonuc.siparisNo}`)}
              target="_blank"
              rel="noopener noreferrer"
              className={dugmeSinifi('outline', 'md', 'mt-5')}
            >
              WhatsApp&apos;tan yazın
            </a>
          )}

          {sonuc.kargo && (
            <dl className="mt-5 space-y-2 border-y border-line py-5 text-[14px]">
              {sonuc.kargo.firma && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Kargo firması</dt>
                  <dd className="text-ink">{sonuc.kargo.firma}</dd>
                </div>
              )}
              {sonuc.kargo.takipKodu && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Takip kodu</dt>
                  <dd className="font-medium tracking-wide text-ink">{sonuc.kargo.takipKodu}</dd>
                </div>
              )}
            </dl>
          )}

          {/* İlerleme çizelgesi */}
          {sonuc.cizelge && (
            <ol className="mt-7">
              {ADIMLAR.map((adim, i) => {
                const gecildi = sonuc.adim >= i
                return (
                  <li key={adim} className="flex gap-4">
                    <span className="relative flex flex-col items-center">
                      <span
                        className={`mt-1 h-2.5 w-2.5 rounded-full ${gecildi ? 'bg-accent' : 'border border-line bg-bg'}`}
                      />
                      {i < ADIMLAR.length - 1 && (
                        <span className={`mt-1 w-px flex-1 ${gecildi ? 'bg-accent/40' : 'bg-line'}`} />
                      )}
                    </span>
                    <span
                      className={`block text-[14px] ${i < ADIMLAR.length - 1 ? 'pb-6' : ''} ${
                        sonuc.adim === i ? 'text-ink' : gecildi ? 'text-ink-soft' : 'text-muted'
                      }`}
                    >
                      {adim}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}

          {sonuc.hareketler.length > 0 && (
            <details className="mt-8 border-t border-line pt-5">
              <summary className="flex min-h-[44px] cursor-pointer items-center font-body text-[14px] text-ink-soft underline underline-offset-4 hover:text-ink">
                Hareket geçmişi
              </summary>
              <ul className="mt-4 space-y-3">
                {sonuc.hareketler.map((o, i) => (
                  <li key={i} className="text-[13px]">
                    <span className="text-ink">{o.etiket}</span>
                    {o.not && <span className="text-ink-soft"> — {o.not}</span>}
                    <span className="block text-[12px] text-muted">{ts(o.zaman)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {talep && (
            <div className="mt-8 border-t border-line pt-5 font-body text-[14px] leading-relaxed text-ink-soft">
              <p>
                {talep.tip === 'cancel' ? 'İptal talebiniz' : 'İade talebiniz'}:{' '}
                <span className="text-ink">{talepEtiketi(talep.tip, talep.durum)}</span>
              </p>
              {talep.sonGun && (
                <p className="mt-1">
                  Ürünü <span className="text-ink">{talep.sonGun}</span> tarihine kadar
                  {talep.kargoFirmasi ? ` ${talep.kargoFirmasi} ile` : ''} gönderebilirsiniz
                  {talep.iadeKodu ? `; iade kodunuz ${talep.iadeKodu}` : ''}. Ayrıntı e-postanızda.
                </p>
              )}
            </div>
          )}

          {sonuc.kupon && <SonrakiSiparisKuponu {...sonuc.kupon} className="mt-8" />}

          {/* Faz 30: üyeliksiz iade. Talep açmanın tek yolu üyeye özel
              "Siparişlerim" ekranıydı; üyeliksiz müşterinin sitede iade
              başlatmasının hiçbir yolu yoktu (7 Eyl'de gerçek müşteride
              yaşandı). 22 Ara 2026: kargodan önce iptal talebi de buradan.
              Yalnız sipariş no + e-posta ile sorgulandığında görünür. */}
          {sahibi && sonuc.talep?.acilabilir && (
            <TalepFormu key={sonuc.siparisNo} tip={sonuc.talep.acilabilir} sorgu={sahibi} />
          )}
          {sonuc.talep?.not && <p className="mt-6 text-[14px] leading-relaxed text-ink-soft">{sonuc.talep.not}</p>}
          {!sahibi && sonuc.teslimEdildi && (
            <p className="mt-8 border-t border-line pt-5 text-[14px] leading-relaxed text-ink-soft">
              İade için sipariş numaranız ve e-postanızla sorgulayın.{' '}
              <button
                type="button"
                onClick={() => {
                  setMod('siparis')
                  setSiparisNo(sonuc.siparisNo)
                  window.scrollTo({ top: 0 })
                }}
                className="min-h-[44px] text-accent-deep underline underline-offset-4 hover:text-ink"
              >
                Sorguyu aç
              </button>
            </p>
          )}
        </section>
      )}
    </div>
  )
}

const TALEP_METNI = {
  return: {
    giris: `Teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde, gerekçe göstermeden iade edebilirsiniz. Üye olmanız gerekmez.`,
    ac: 'İade talebi oluştur',
    sebep: 'İade sebebiniz (isteğe bağlı)',
    gonder: 'İade talebini gönder',
    alindi: 'İade talebiniz alındı',
    sonra:
      'Teyit e-postası adresinize gönderildi. Talebinizi onayladığımızda kullanacağınız kargo firmasını ve nasıl göndereceğinizi yine e-posta ile bildireceğiz. İade kargo ücreti bize aittir; sizden hiçbir ücret alınmaz.',
  },
  cancel: {
    giris: 'Siparişiniz henüz kargoya verilmedi. Vazgeçtiyseniz iptal talebi oluşturabilirsiniz; üye olmanız gerekmez.',
    ac: 'İptal talebi oluştur',
    sebep: 'İptal sebebiniz (isteğe bağlı)',
    gonder: 'İptal talebini gönder',
    alindi: 'İptal talebiniz alındı',
    sonra:
      'Teyit e-postası adresinize gönderildi. Talebinizi onayladığımızda siparişiniz iptal edilir, ödemeniz ödeme yaptığınız yöntemle geri verilir ve size e-posta göndeririz. Talebinizin durumunu bu sayfadan görebilirsiniz.',
  },
} satisfies Record<TalepTipi, unknown>

function TalepFormu({ tip, sorgu }: { tip: TalepTipi; sorgu: { order_number: string; email: string } }) {
  const [acik, setAcik] = useState(false)
  const [gerekce, setGerekce] = useState('')
  const [durum, setDurum] = useState<'bekliyor' | 'gonderiliyor' | 'tamam'>('bekliyor')
  const [hata, setHata] = useState<string | null>(null)
  const metin = TALEP_METNI[tip]

  const gonder = async (e: React.FormEvent) => {
    e.preventDefault()
    setDurum('gonderiliyor')
    setHata(null)
    try {
      const res = await fetch('/api/kargo-takip/iade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...sorgu, type: tip, reason: gerekce.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setHata(data?.error || 'Talep oluşturulamadı. Birazdan tekrar deneyin.')
        setDurum('bekliyor')
        return
      }
      setDurum('tamam')
    } catch {
      setHata('Talep oluşturulamadı. Birazdan tekrar deneyin.')
      setDurum('bekliyor')
    }
  }

  if (durum === 'tamam') {
    return (
      <div role="status" className="mt-8 border-t border-line pt-5">
        <p className="font-heading text-[17px] text-ink">{metin.alindi}</p>
        <p className="mt-2 font-body text-[13px] leading-relaxed text-ink-soft">{metin.sonra}</p>
      </div>
    )
  }

  return (
    <div className="mt-8 border-t border-line pt-5">
      {!acik ? (
        <>
          <p className="font-body text-[13px] leading-relaxed text-ink-soft">{metin.giris}</p>
          <button
            onClick={() => setAcik(true)}
            className={dugmeSinifi('outline', 'sm', 'mt-3 px-6')}
          >
            {metin.ac}
          </button>
        </>
      ) : (
        <form onSubmit={gonder} className="space-y-3">
          <label className="block font-body text-[13px] text-ink-soft" htmlFor="talep-gerekce">
            {metin.sebep}
          </label>
          <textarea
            id="talep-gerekce"
            value={gerekce}
            onChange={(e) => setGerekce(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Yazmak zorunda değilsiniz."
            className="w-full border border-line-strong bg-white px-4 py-3 font-body text-base text-ink outline-none focus:border-ink sm:text-sm"
          />
          {hata && <p role="alert" className="font-body text-[13px] text-red-700">{hata}</p>}
          <button
            type="submit"
            disabled={durum === 'gonderiliyor'}
            className={dugmeSinifi('primary', 'md')}
          >
            {durum === 'gonderiliyor' ? 'Gönderiliyor…' : metin.gonder}
          </button>
          <p className="font-body text-[13px] leading-relaxed text-ink-soft">
            Bilgileriniz talebinizin yürütülmesi için işlenir:{' '}
            <Link prefetch={false} href="/kvkk" className="text-accent-deep underline underline-offset-4 hover:text-ink">
              KVKK Aydınlatma Metni
            </Link>
          </p>
        </form>
      )}
    </div>
  )
}
