'use client'

import { useId, useState, useSyncExternalStore } from 'react'
import Button from '@/components/ui/Button'
import { alanSinifi } from '@/components/ui/Input'
import {
  EN_BUYUK_CAP,
  EN_KUCUK_CAP,
  KART_KISA_KENAR,
  capinOlculeri,
  cevrenin,
  milimetreOku,
  sayiYaz,
  type YuzukOlculeri,
} from '@/lib/blog/yuzukOlcusu'

/**
 * Yüzük ölçer (22 Ara 2026) — "Yüzük Ölçüsü" rehberinin içinde.
 *
 * NEDEN: "yüzük ölçüsü" Google'da çok aranıyor ve ilk sırada yazı değil, ekranda
 * ölçen bir araç duruyor. İki yol: yüzüğü ekrandaki daireye oturtmak ya da
 * milimetreyi numaraya çevirmek.
 *
 * Tarayıcı ekranın gerçek boyunu bildirmez; ölçek bir kez kartla ayarlanır.
 * Kimlik ve banka kartının kısa kenarı bütün dünyada 53,98 mm'dir. Kart yatay
 * tutulur ve ÜST-ALT kenarı hizalanır: uzun kenar telefondan taşsa da ölçü bozulmaz.
 */

/** Kart ayarı yapılmadan önceki tahmin (px/mm). Telefonlar ~6, masaüstü ekranlar ~4. */
const TAHMIN = { telefon: 6, masaustu: 4.2 }
const dokunmatik = () => window.matchMedia('(pointer: coarse)').matches
const izleme = () => () => {}

type Yontem = 'ekran' | 'cevir'

export default function YuzukOlcer() {
  const [yontem, setYontem] = useState<Yontem>('ekran')
  const [secilenOlcek, setOlcek] = useState<number | null>(null)
  const telefon = useSyncExternalStore(izleme, dokunmatik, () => true)
  const olcek = secilenOlcek ?? (telefon ? TAHMIN.telefon : TAHMIN.masaustu)
  const [ayarlandi, setAyarlandi] = useState(false)
  const [cap, setCap] = useState(17.2)
  const [tur, setTur] = useState<'cevre' | 'cap'>('cevre')
  const [metin, setMetin] = useState('')
  const kimlik = useId()

  const girilen = milimetreOku(metin)
  // Santimetre yazan da olur: 5,4 cm = 54 mm.
  const mm = girilen !== null && tur === 'cevre' && girilen < 10 ? girilen * 10 : girilen
  const cevrilen =
    mm === null ? null : tur === 'cevre' ? cevrenin(mm) : capinOlculeri(mm)
  const gecerli = cevrilen && cevrilen.cap >= EN_KUCUK_CAP && cevrilen.cap <= EN_BUYUK_CAP ? cevrilen : null

  return (
    <section id="yuzuk-olcer" aria-labelledby={`${kimlik}-baslik`} className="my-8 scroll-mt-20 rounded-[4px] border border-line-strong bg-surface-muted p-4 sm:p-6">
      <h2 id={`${kimlik}-baslik`} className="font-heading text-[22px] font-medium leading-tight text-ink sm:text-[26px]">
        Yüzük ölçer
      </h2>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {(
          [
            ['ekran', 'Yüzüğü ekranda ölçün'],
            ['cevir', 'Milimetreyi çevirin'],
          ] as const
        ).map(([deger, ad]) => (
          <button
            key={deger}
            type="button"
            aria-pressed={yontem === deger}
            onClick={() => setYontem(deger)}
            className={`min-h-[48px] rounded-[4px] border px-3 font-body text-[14px] leading-tight transition-colors ${
              yontem === deger ? 'border-ink bg-white font-medium text-ink' : 'border-line-strong text-ink-soft hover:border-ink hover:text-ink'
            }`}
          >
            {ad}
          </button>
        ))}
      </div>

      {yontem === 'ekran' && !ayarlandi && (
        <div className="mt-5">
          <p className="font-body text-[15px] leading-relaxed text-ink-soft">
            <strong className="font-semibold text-ink">1. Ekranı ayarlayın.</strong> Kimlik ya da banka kartınızı yatay tutup
            ekrana koyun. Çubuğu, kartın üst ve alt kenarı iki çizgiye denk gelene kadar kaydırın. Kartın telefondan yana
            taşması ölçüyü bozmaz.
          </p>
          <div
            className="mt-4 flex items-center justify-center border-y-2 border-accent-deep bg-white"
            style={{ height: KART_KISA_KENAR * olcek }}
          >
            <span className="px-4 text-center font-body text-[13px] text-muted">Kartın yüksekliği</span>
          </div>
          <Surgu ad="Kart yüksekliği" deger={olcek} en={3} cok={9} adim={0.02} degistir={setOlcek} />
          <Button type="button" className="mt-4 w-full" onClick={() => setAyarlandi(true)}>
            Kart çizgilere oturdu
          </Button>
        </div>
      )}

      {yontem === 'ekran' && ayarlandi && (
        <div className="mt-5">
          <p className="font-body text-[15px] leading-relaxed text-ink-soft">
            <strong className="font-semibold text-ink">2. Yüzüğü yerleştirin.</strong> Parmağınıza oturan bir yüzüğü dairenin
            üzerine koyun. Koyu daire yüzüğün içini tam doldurana kadar çubuğu kaydırın; arada beyaz boşluk kalmasın.
          </p>
          <div
            className="mt-4 flex items-center justify-center overflow-hidden rounded-[4px] border border-line bg-white"
            style={{ height: (EN_BUYUK_CAP + 6) * olcek }}
          >
            <span className="block shrink-0 rounded-full bg-ink" style={{ width: cap * olcek, height: cap * olcek }} />
          </div>
          <Surgu ad="Dairenin çapı" deger={cap} en={EN_KUCUK_CAP} cok={EN_BUYUK_CAP} adim={0.1} degistir={setCap} />
          <Sonuc olcu={capinOlculeri(cap)} />
          <button
            type="button"
            onClick={() => setAyarlandi(false)}
            className="mt-2 inline-flex min-h-[44px] items-center font-body text-[14px] text-ink underline decoration-accent underline-offset-4 hover:text-accent-deep"
          >
            Ekranı yeniden ayarlayın
          </button>
          <p className="font-body text-[13px] leading-relaxed text-muted">
            Ekranda ölçüm yaklaşıktır; ayardan sonra sayfayı yakınlaştırmayın. Emin olmak için sonucu aşağıdaki kâğıt şerit
            yöntemiyle karşılaştırın.
          </p>
        </div>
      )}

      {yontem === 'cevir' && (
        <div className="mt-5">
          <fieldset>
            <legend className="font-body text-[15px] text-ink-soft">Neyi ölçtünüz?</legend>
            <div className="mt-2 flex flex-wrap gap-x-6">
              {(
                [
                  ['cevre', 'Parmağımın çevresini'],
                  ['cap', 'Yüzüğün iç çapını'],
                ] as const
              ).map(([deger, ad]) => (
                <label key={deger} className="flex min-h-[44px] items-center gap-2.5 font-body text-[15px] text-ink">
                  <input
                    type="radio"
                    name={`${kimlik}-tur`}
                    checked={tur === deger}
                    onChange={() => setTur(deger)}
                    className="h-5 w-5 accent-ink"
                  />
                  {ad}
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor={`${kimlik}-mm`} className="mb-1.5 mt-3 block font-body text-[13px] text-ink-soft">
            Milimetre
          </label>
          <input
            id={`${kimlik}-mm`}
            inputMode="decimal"
            autoComplete="off"
            value={metin}
            onChange={(e) => setMetin(e.target.value)}
            placeholder={tur === 'cevre' ? 'Örnek: 54' : 'Örnek: 17,2'}
            className={alanSinifi()}
          />
          {gecerli ? (
            <Sonuc olcu={gecerli} />
          ) : (
            cevrilen && (
              <p role="status" className="mt-3 font-body text-[14px] text-ink-soft">
                {tur === 'cevre' ? 'Yüzükte çevre 41 ile 75 mm arasındadır.' : 'Yüzükte iç çap 13 ile 24 mm arasındadır.'} Ölçünüzü
                yeniden kontrol edin.
              </p>
            )
          )}
        </div>
      )}
    </section>
  )
}

/** Çubuk ve yanında tek adımlık iki düğme: parmakla ince ayar zor. */
function Surgu({
  ad,
  deger,
  en,
  cok,
  adim,
  degistir,
}: {
  ad: string
  deger: number
  en: number
  cok: number
  adim: number
  degistir: (n: number) => void
}) {
  const sinirla = (n: number) => degistir(Math.min(cok, Math.max(en, Math.round(n * 100) / 100)))
  const dugme =
    'flex h-12 w-12 shrink-0 items-center justify-center rounded-[4px] border border-line-strong bg-white font-body text-[20px] text-ink hover:border-ink'
  return (
    <div className="mt-4 flex items-center gap-3">
      <button type="button" className={dugme} aria-label={`${ad}: küçült`} onClick={() => sinirla(deger - adim)}>
        −
      </button>
      <input
        type="range"
        aria-label={ad}
        min={en}
        max={cok}
        step={adim}
        value={deger}
        onChange={(e) => degistir(Number(e.target.value))}
        className="h-11 min-w-0 flex-1 accent-ink"
      />
      <button type="button" className={dugme} aria-label={`${ad}: büyüt`} onClick={() => sinirla(deger + adim)}>
        +
      </button>
    </div>
  )
}

function Sonuc({ olcu }: { olcu: YuzukOlculeri }) {
  const [kucuk, buyuk] = olcu.turkiye
  const arada = kucuk !== buyuk
  // Mağazadaki ölçülü yüzükler ABD numarasıyla satılıyor (6, 7, 8, 9).
  const magaza = Math.ceil(olcu.abd)
  return (
    <div role="status" className="mt-4 rounded-[4px] border border-line bg-white p-4">
      <p className="font-heading text-[24px] font-medium leading-tight text-ink">
        {arada ? `${kucuk}–${buyuk} numara` : `${kucuk} numara`}
      </p>
      <p className="mt-0.5 font-body text-[13px] text-muted">Türkiye ölçüsü</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 font-body text-[14px] sm:grid-cols-4">
        {(
          [
            ['İç çap', `${sayiYaz(olcu.cap)} mm`],
            ['İç çevre', `${sayiYaz(olcu.cevre)} mm`],
            ['Avrupa', String(olcu.avrupa)],
            ['ABD', sayiYaz(olcu.abd)],
          ] as const
        ).map(([ad, deger]) => (
          <div key={ad}>
            <dt className="text-[13px] text-muted">{ad}</dt>
            <dd className="font-medium text-ink">{deger}</dd>
          </div>
        ))}
      </dl>
      {arada && (
        <p className="mt-3 font-body text-[14px] leading-relaxed text-ink-soft">
          Ölçünüz iki numaranın arasında; büyük olanı seçin.
        </p>
      )}
      {magaza >= 6 && magaza <= 9 && (
        <p className="mt-3 font-body text-[14px] leading-relaxed text-ink-soft">
          Sitemizdeki ölçülü yüzükler ABD numarasıyla satılır; size uygun olan {magaza} numaradır.
        </p>
      )}
    </div>
  )
}
