'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Search } from 'lucide-react'
import ProductCardV2 from './ProductCardV2'
import AramaKisayollari from './AramaKisayollari'
import { AramaSonucsuz } from './SearchModal'
import { useUyelikTesviki } from './UyelikTesvikContext'
import { useOturumVar } from '@/hooks/useOturumVar'
import {
  ARAMA_HATASI,
  aramaAnahtari,
  aramaIste,
  aramaSayfasi,
  aramaYaz,
  metalNotu,
  type AramaKarti,
} from '@/lib/catalog/aramaIstemcisi'
import { aramaNormalize, kelimeEslesir } from '@/lib/catalog/aramaMetni'
import { LISTE_SAYFALARI } from '@/lib/catalog/categories'
import { cogul } from '@/lib/metin/ekler'

/**
 * Gezinme boyunca saklanan yanıtlar (22 Ara 2026). Üründen geri dönülünce liste
 * ilk çizimde tam boyda gelir ve tarayıcı konumu kendisi geri yükler. Eskiden
 * sayfa boş iskeletle açılıyor, müşteri listenin sonuna düşüyordu.
 */
const onbellek = new Map<string, { zaman: number; liste: AramaKarti[] }>()
const TAZE_MS = 5 * 60 * 1000

/** Arama bir liste sayfasının adıysa o sayfa: "kolye", "küpeler", "çelik kolye". */
function listeSayfasi(q: string): { href: string; ad: string } | null {
  const kelimeler = aramaNormalize(q).split(' ')
  const sayfa = LISTE_SAYFALARI.find((k) => {
    const ad = aramaNormalize(k.title).split(' ')
    return k.patterns && ad.length === kelimeler.length && ad.every((w, i) => kelimeEslesir(kelimeler[i], w))
  })
  return sayfa ? { href: `/kategori/${sayfa.slug}`, ad: `Tüm ${cogul(sayfa.title).toLocaleLowerCase('tr-TR')}` } : null
}

/** Arama kutusu — adres değişince `key` ile sıfırlanır (efekt gerekmez). */
function AramaFormu({ ilk }: { ilk: string }) {
  const router = useRouter()
  const [metin, setMetin] = useState(ilk)

  const gonder = (e: React.FormEvent) => {
    e.preventDefault()
    const yeni = metin.trim()
    if (yeni.length < 2) return
    router.push(`/arama?q=${encodeURIComponent(yeni)}`)
  }

  return (
    <form onSubmit={gonder} role="search" className="mt-4 flex max-w-xl gap-2">
      <label className="relative block flex-1">
        <span className="sr-only">Ürün ara</span>
        <Search size={18} strokeWidth={1.6} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" aria-hidden />
        <input
          type="search"
          value={metin}
          onChange={(e) => setMetin(e.target.value)}
          placeholder="Ürün adı ya da türü yazın"
          enterKeyHint="search"
          className="h-[52px] w-full rounded-[4px] border border-line-strong bg-white pl-11 pr-3 font-body text-[16px] text-ink placeholder:text-muted focus:border-ink focus:outline-none"
        />
      </label>
      <button
        type="submit"
        className="basis h-[52px] shrink-0 rounded-[4px] bg-ink px-6 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
      >
        Ara
      </button>
    </form>
  )
}

const BAGLANTI =
  'inline-flex min-h-[44px] items-center gap-2 font-body text-[14px] font-medium text-ink underline decoration-accent underline-offset-4 transition-colors hover:text-accent-deep'

/** Arama sonuç sayfasının gövdesi — bkz. app/(store)/arama/page.tsx. */
function Icerik() {
  const sp = useSearchParams()
  const metin = (sp.get('q') ?? '').trim()
  const q = aramaAnahtari(metin)
  // Penceredeki "Tüm sonuçları görün" bağlantısı: son kelime bitmemiş sayılır,
  // sayfada penceredekiyle aynı liste çıkar.
  const yarim = sp.get('yarim') === '1'
  const anahtar = yarim ? `${q}|yarim` : q
  const tesvik = useUyelikTesviki()
  const oturum = useOturumVar()
  // Yanıt, ait olduğu sorguyla birlikte tutulur: adres değiştiğinde eski liste
  // yeni sorgunun sonucu gibi görünmez, bekleme hâli de ayrıca saklanmaz.
  const [yanit, setYanit] = useState<{ anahtar: string; liste: AramaKarti[] | null }>({ anahtar: '', liste: null })
  const [deneme, setDeneme] = useState(0)

  useEffect(() => {
    if (q.length < 2) return
    const eski = onbellek.get(anahtar)
    if (eski && Date.now() - eski.zaman < TAZE_MS) return
    const kontrol = new AbortController()
    aramaIste(q, kontrol.signal, true, yarim)
      .then((liste) => {
        onbellek.set(anahtar, { zaman: Date.now(), liste })
        setYanit({ anahtar, liste })
        aramaYaz(q, liste)
      })
      .catch(() => {
        if (!kontrol.signal.aborted) setYanit({ anahtar, liste: null })
      })
    return () => kontrol.abort()
  }, [q, yarim, anahtar, deneme])

  // undefined = bekleniyor, null = yanıt alınamadı
  const liste = q.length < 2 ? [] : onbellek.get(anahtar)?.liste ?? (yanit.anahtar === anahtar ? yanit.liste : undefined)
  // Karşılığı olmayan aramada gelen satırlar sonuç değil, öne çıkan ürünlerdir.
  const oneriler = liste?.[0]?.oneri ? liste : []
  const ilk = oneriler.length ? undefined : liste?.[0]
  const toplam = ilk?.toplam ?? liste?.length ?? 0
  const sayfa = aramaSayfasi(q, oturum ? null : tesvik)
  const madenNotu = ilk ? metalNotu(q) : null
  const listeYolu = listeSayfasi(q) ?? { href: '/urunler', ad: 'Süzgeçlerle tüm ürünlere bakın' }

  return (
    <div className="mx-auto min-h-screen max-w-[1400px] px-4 pb-12 pt-5 sm:pt-10 lg:px-8 lg:py-14">
      <h1 className="font-heading text-[28px] font-medium leading-tight text-ink sm:text-[36px]">
        {metin ? <>&ldquo;{metin}&rdquo; için sonuçlar</> : 'Arama'}
      </h1>

      <AramaFormu key={metin} ilk={metin} />

      {sayfa && (
        <Link prefetch={false} href={sayfa.href} className={`${BAGLANTI} mt-3`}>
          {sayfa.ad} <ArrowRight size={16} strokeWidth={1.6} className="shrink-0" aria-hidden />
        </Link>
      )}

      {/* Ekran okuyucuya yalnız sonuç sayısı duyurulur; bütün ızgara (383 kelime) okunuyordu. */}
      <p role="status" className="sr-only">
        {liste === undefined ? 'Aranıyor' : ilk ? `${toplam} ürün bulundu` : liste && q.length >= 2 && !sayfa ? 'Sonuç yok' : ''}
      </p>
      <div className="mt-6">
        {liste === undefined ? (
          <div className="grid animate-pulse grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i}>
                <div className="aspect-[4/5] rounded-[4px] bg-line/40" />
                <div className="mt-3.5 h-3 w-3/4 rounded bg-line/40" />
                <div className="mt-2 h-3 w-1/3 rounded bg-line/30" />
              </div>
            ))}
          </div>
        ) : liste === null ? (
          <div className="max-w-xl">
            <p className="font-body text-[15px] text-ink-soft">{ARAMA_HATASI}</p>
            <button
              type="button"
              onClick={() => {
                setYanit({ anahtar: '', liste: null })
                setDeneme((n) => n + 1)
              }}
              className={`${BAGLANTI} mt-1`}
            >
              Yeniden dene
            </button>
          </div>
        ) : q.length < 2 ? (
          <div className="max-w-xl space-y-6">
            <p className="font-body text-[15px] text-ink-soft">Aramak istediğiniz ürünü yazın; en az iki harf yeterli.</p>
            <AramaKisayollari />
          </div>
        ) : !ilk ? (
          <>
            <div className="max-w-xl space-y-6">
              {!sayfa && <AramaSonucsuz metin={metin} />}
              <AramaKisayollari />
            </div>
            {oneriler.length > 0 && (
              <section className="mt-10">
                <h2 className="mb-5 font-heading text-[22px] font-medium text-ink">Öne çıkan ürünler</h2>
                <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
                  {oneriler.map((urun) => (
                    <ProductCardV2 key={urun.id} product={urun} morph={false} />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <>
            {madenNotu && <p className="mb-2 max-w-2xl font-body text-[14px] leading-relaxed text-ink-soft">{madenNotu}</p>}
            <p className="mb-5 font-body text-[13px] text-muted">
              {ilk.duzeltme ? (
                <>
                  &ldquo;{metin}&rdquo; için sonuç yok; &ldquo;{ilk.duzeltme}&rdquo; sonuçları gösteriliyor.{' '}
                </>
              ) : (
                ilk.yakin && 'Tam eşleşme yok; en yakın ürünler gösteriliyor. '
              )}
              {toplam > liste.length ? `${toplam} üründen ilk ${liste.length}'i` : `${toplam} ürün`}
            </p>
            <h2 className="sr-only">Ürünler</h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-10">
              {liste.map((urun, i) => (
                <ProductCardV2
                  key={urun.id}
                  product={urun}
                  priority={i < 4}
                  morph={false}
                />
              ))}
            </div>
            <p className="mt-10 text-center">
              <Link prefetch={false} href={listeYolu.href} className={BAGLANTI}>
                {listeYolu.ad}
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  )
}

export default function AramaSonuclari() {
  return (
    <Suspense fallback={<div className="min-h-screen" aria-hidden />}>
      <Icerik />
    </Suspense>
  )
}
