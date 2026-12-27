'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import { kaydirmaKilidi } from '@/lib/ui/kaydirmaKilidi'
import { useKatmanKlavyesi } from '@/hooks/useKatmanKlavyesi'
import { useOturumVar } from '@/hooks/useOturumVar'
import { markaKategorisi } from '@/lib/catalog/categories'
import { kartAdi } from '@/lib/catalog/variants'
import {
  ARAMA_HATASI,
  aramaAnahtari,
  aramaIste,
  aramaSayfasi,
  aramaYaz,
  metalNotu,
  type AramaKarti,
} from '@/lib/catalog/aramaIstemcisi'
import { useVitrinIndirimi } from '@/components/store/KampanyaContext'
import { useUyelikTesviki } from '@/components/store/UyelikTesvikContext'
import AramaKisayollari from '@/components/store/AramaKisayollari'
import EskiFiyat from '@/components/store/EskiFiyat'
import KatmanBaglantisi, { useKatmandanGecis } from '@/components/store/KatmanBaglantisi'
import { BOS_DURUM } from '@/lib/metin/bosDurum'
import { whatsappUrl } from '@/lib/contact'
import { formatPrice } from '@/lib/utils'
import { kareOdagi, odakStili } from '@/lib/gorsel/vitrinOdagi'
import { kucukResim } from '@/lib/images'
import { useOdakBul } from '@/components/store/GorselContext'

interface SearchModalProps {
  isOpen: boolean
  onClose: () => void
}

/** "Bulamadık" cümlesi + WhatsApp yolu; aranan kelime mesaja hazır yazılır. */
export function AramaSonucsuz({ metin }: { metin: string }) {
  return (
    <p className="font-body text-[14px] leading-relaxed text-ink-soft">
      {BOS_DURUM.arama.baslik}: &ldquo;{metin}&rdquo;. Aradığınız ürünün adını{' '}
      <a
        href={whatsappUrl(`Merhaba, sitede “${metin}” arıyorum.`)}
        target="_blank"
        rel="noopener noreferrer"
        className="text-ink underline decoration-accent underline-offset-4"
      >
        WhatsApp&apos;tan yazabilirsiniz
      </a>
      .
    </p>
  )
}

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
  return isOpen ? <AramaPenceresi onClose={onClose} /> : null
}

const NOT = 'px-5 pt-3 font-body text-[13px] leading-snug text-ink-soft'
const OLCUM_BEKLEME_MS = 1500

function AramaPenceresi({ onClose }: { onClose: () => void }) {
  const [metin, setMetin] = useState('')
  const q = aramaAnahtari(metin)
  // Yanıt, ait olduğu aramayla birlikte tutulur; liste null = yanıt alınamadı.
  const [yanit, setYanit] = useState<{ q: string; liste: AramaKarti[] | null }>({ q: '', liste: [] })
  const [deneme, setDeneme] = useState(0)
  // Faz 11A: fiyat gösterimi vitrin kampanyasından türer (tek kaynak).
  const odak = useOdakBul()
  const kampanyaIndirimi = useVitrinIndirimi()
  const tesvik = useUyelikTesviki()
  const oturum = useOturumVar()
  const inputRef = useRef<HTMLInputElement>(null)
  const kapRef = useRef<HTMLDivElement>(null)
  const { git } = useKatmandanGecis(onClose)

  // Faz 11B denetimi: Escape hiç çalışmıyordu, Tab perdenin arkasına
  // kaçıyordu — klavye kullanıcısının katmanı kapatma yolu yoktu (KRİTİK).
  // Kancanın kendi ilk-odak taşıması kapalı: odak giriş kutusuna verilir.
  useKatmanKlavyesi(true, onClose, kapRef, { ilkOdak: false })

  // Faz 11B: kilit yalnız body'ye konuyordu ve hiç işlemiyordu
  // (bkz. lib/ui/kaydirmaKilidi.ts — html{overflow-x:clip} yayılımı kesiyor).
  useEffect(() => kaydirmaKilidi(true), [])
  useEffect(() => {
    const zamanlayici = setTimeout(() => inputRef.current?.focus(), 100)
    return () => clearTimeout(zamanlayici)
  }, [])

  // Ölçüm (22 Ara 2026): 300 ms'lik her duraklama ayrı arama yazılıyordu ("ka",
  // "kal", "kalp k"…), hızlı yazıp Enter'a basan hiç yazılmıyordu. Artık arama
  // bir kez yazılır: 1,5 sn yeni harf gelmeyince ya da pencere kapanınca.
  // Sonuca dokunmak ve Enter pencereyi kapatır; /arama aynı aramayı bir daha
  // yazmaz (aramaYaz).
  const olcum = useRef<(() => void) | null>(null)
  const olcumuYaz = useCallback(() => {
    olcum.current?.()
    olcum.current = null
  }, [])
  useEffect(() => olcumuYaz, [olcumuYaz])

  // 300 ms bekleme (harf başına istek atılmaz); önceki istek iptal edilir:
  // geç dönen eski yanıt yenisinin üstüne yazamaz.
  useEffect(() => {
    olcum.current = null
    if (q.length < 2) return
    const kontrol = new AbortController()
    let olcumZamani: ReturnType<typeof setTimeout> | undefined
    const zamanlayici = setTimeout(() => {
      aramaIste(q, kontrol.signal)
        .then((liste) => {
          setYanit({ q, liste })
          if (q.length < 3) return
          olcum.current = () => aramaYaz(q, liste)
          olcumZamani = setTimeout(olcumuYaz, OLCUM_BEKLEME_MS)
        })
        .catch(() => {
          if (!kontrol.signal.aborted) setYanit({ q, liste: null })
        })
    }, 300)
    return () => {
      clearTimeout(zamanlayici)
      clearTimeout(olcumZamani)
      kontrol.abort()
    }
  }, [q, deneme, olcumuYaz])

  const yaziyor = q.length >= 2
  const bekliyor = yaziyor && yanit.q !== q
  // Yeni yanıt gelene kadar önceki satırlar yerinde durur, liste titremez.
  const liste = yaziyor ? yanit.liste : []
  // Karşılığı olmayan aramada gelen satırlar sonuç değil, öne çıkan ürünlerdir.
  const oneri = Boolean(liste?.[0]?.oneri)
  const ilk = oneri ? undefined : liste?.[0]
  const sayfa = yaziyor ? aramaSayfasi(q, oturum ? null : tesvik) : null
  const madenNotu = ilk ? metalNotu(yanit.q) : null
  const tumu = `/arama?q=${encodeURIComponent(metin.trim())}`

  // 24 Kas 2026 tasarım denetimi: Enter'a basınca hiçbir şey olmuyordu ve
  // sekiz satırdan fazlasını görmenin yolu yoktu. Artık sonuç sayfasına gider.
  const gonder = (e: React.FormEvent) => {
    e.preventDefault()
    if (yaziyor) git(tumu)
  }

  return (
    <div className="fixed inset-0 z-[60] bg-ink/80 backdrop-blur-sm" onClick={onClose}>
      <div
        ref={kapRef}
        role="dialog"
        aria-modal="true"
        aria-label="Ürün arama"
        className="bg-bg max-w-2xl mx-3 sm:mx-auto mt-3 sm:mt-24 rounded-[6px] overflow-hidden border border-line shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input */}
        <form onSubmit={gonder} role="search" className="flex items-center gap-3 px-5 py-4 border-b border-line">
          <Search size={20} strokeWidth={1.6} className="text-ink-soft shrink-0" aria-hidden />
          {/* Tarayıcının kendi temizleme çarpısı gizli: yanında pencereyi
              kapatan çarpı duruyor, iki çarpı yan yana görünüyordu. */}
          <input
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            aria-label="Ürün ara"
            placeholder="Ürün adı ya da türü yazın"
            value={metin}
            onChange={(e) => setMetin(e.target.value)}
            className="min-w-0 flex-1 bg-transparent font-body text-[16px] text-ink outline-none placeholder:text-muted focus-visible:shadow-none [&::-webkit-search-cancel-button]:hidden"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Aramayı kapat"
            className="-m-3 flex h-11 w-11 items-center justify-center text-ink-soft hover:text-ink transition-colors"
          >
            <X size={20} strokeWidth={1.6} />
          </button>
        </form>

        {/* Results */}
        <div className="max-h-[70vh] sm:max-h-96 overflow-y-auto">
          <p role="status" className="sr-only">
            {bekliyor
              ? 'Aranıyor'
              : ilk
              ? `${ilk.toplam ?? liste!.length} sonuç`
              : yaziyor && liste && !sayfa
              ? 'Sonuç yok'
              : ''}
          </p>

          {!yaziyor && (
            <div className="p-5">
              <AramaKisayollari kapat={onClose} />
            </div>
          )}

          {sayfa && (
            <KatmanBaglantisi
              href={sayfa.href}
              kapat={onClose}
              className="flex min-h-[52px] items-center justify-between gap-3 border-b border-line/40 px-5 font-body text-[14px] font-medium text-ink transition-colors hover:bg-surface-muted"
            >
              {sayfa.ad}
              <ArrowRight size={16} strokeWidth={1.6} className="shrink-0 text-ink-soft" aria-hidden />
            </KatmanBaglantisi>
          )}

          {/* Bekleme: çıplak "Aranıyor..." yerine sonuç satırının iskeleti —
              yanıt gelince satırlar yerinde belirir, liste zıplamaz. */}
          {bekliyor && !ilk && (
            <div aria-hidden>
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-4 p-4 border-b border-line/30 last:border-0">
                  <div className="skeleton w-14 h-14 shrink-0 rounded-[2px]" />
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="skeleton h-3 w-3/5 rounded-[2px]" />
                    <div className="skeleton h-2.5 w-2/5 rounded-[2px]" />
                  </div>
                  <div className="skeleton h-3 w-14 shrink-0 rounded-[2px]" />
                </div>
              ))}
            </div>
          )}

          {!bekliyor && !liste && (
            <div className="p-5" role="alert">
              <p className="font-body text-[14px] text-ink-soft">{ARAMA_HATASI}</p>
              <button
                type="button"
                onClick={() => {
                  setYanit({ q: '', liste: [] })
                  setDeneme((n) => n + 1)
                }}
                className="mt-1 flex min-h-[44px] items-center font-body text-[14px] font-medium text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
              >
                Yeniden dene
              </button>
            </div>
          )}

          {/* "iade" gibi sayfası gösterilen aramada "bulamadık" denmez. */}
          {yaziyor && !bekliyor && liste && !ilk && !sayfa && (
            <div className="space-y-5 p-5">
              <AramaSonucsuz metin={metin.trim()} />
              <AramaKisayollari kapat={onClose} />
              {oneri && <p className="font-body text-[12px] font-semibold uppercase tracking-[0.1em] text-ink">Öne çıkan ürünler</p>}
            </div>
          )}

          {ilk?.duzeltme ? (
            <p className={NOT}>
              &ldquo;{yanit.q}&rdquo; için sonuç yok; &ldquo;{ilk.duzeltme}&rdquo; sonuçları gösteriliyor.
            </p>
          ) : (
            ilk?.yakin &&
            !madenNotu && <p className={NOT}>&ldquo;{yanit.q}&rdquo; için tam eşleşme yok. Yakın sonuçlar:</p>
          )}
          {madenNotu && <p className={NOT}>{madenNotu}</p>}

          {(!oneri || !sayfa) && liste?.map((product) => (
            <KatmanBaglantisi
              key={product.id}
              href={`/urun/${product.slug}`}
              kapat={onClose}
              className="w-full flex items-center gap-3.5 px-5 py-3 hover:bg-surface-muted transition-colors text-left border-b border-line/40"
            >
              <div className="w-14 h-14 bg-surface-muted shrink-0 overflow-hidden rounded-[2px]">
                {product.display_images?.[0] ? (
                  // Yüklenene kadar boş kutu görünmesin: zemin dururken görsel
                  // yerine oturunca yumuşak belirir.
                  <img
                    src={kucukResim(product.display_images[0], 256).src}
                    style={odakStili(kareOdagi(odak(product.display_images[0])))}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onLoad={(e) => e.currentTarget.setAttribute('data-loaded', 'true')}
                    className="search-thumb w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted text-[11px] font-body">
                    Görsel
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-body text-ink font-medium line-clamp-2 leading-snug">
                  {kartAdi(product.display_title, product.option_count)}
                </p>
                <p className="text-[12px] font-body text-muted mt-0.5">
                  {markaKategorisi(product.trendyol_category)}
                  {Number(product.option_count) > 0 && ` · ${Number(product.option_count) + 1} seçenek`}
                </p>
              </div>
              {/* Faz 11A: arama sonucu liste fiyatı gösteriyordu. */}
              <p className="text-[14px] font-body shrink-0 text-right">
                {(() => {
                  const f = vitrinFiyati(product.display_price, kampanyaIndirimi)
                  return (
                    <>
                      <span className="block font-semibold text-ink">
                        {formatPrice(f.gosterilen)}
                      </span>
                      {f.ustuCizili != null && <EskiFiyat tutar={f.ustuCizili} className="text-[12px] text-muted" />}
                    </>
                  )
                })()}
              </p>
            </KatmanBaglantisi>
          ))}

          {/* yarim: pencere son kelimeyi bitmemiş sayar; sayfa da aynı listeyi göstersin. */}
          {ilk && (
            <KatmanBaglantisi
              href={`${tumu}&yarim=1`}
              kapat={onClose}
              className="flex min-h-[52px] w-full items-center justify-center font-body text-[14px] font-medium text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep"
            >
              Tüm sonuçları görün ({ilk.toplam ?? liste!.length})
            </KatmanBaglantisi>
          )}
        </div>
      </div>
    </div>
  )
}
