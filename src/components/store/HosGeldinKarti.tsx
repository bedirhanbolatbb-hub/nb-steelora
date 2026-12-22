'use client'

import { useEffect, useState } from 'react'
import { useVitrinYolu } from '@/hooks/useVitrinYolu'
import { X } from 'lucide-react'
import { useUyelikTesviki } from './UyelikTesvikContext'
import { useOturumVar } from '@/hooks/useOturumVar'
import { useCart } from '@/hooks/useCart'
import { uyelikTesvikCumlesi } from '@/lib/campaigns/uyelikTesviki'
import { yeniUyeMi } from '@/lib/auth/yeniUye'
import { oku, yaz } from '@/lib/depo'

const ANAHTAR = 'nb_hosgeldin_karti'
// Ödeme akışında ve hesap sayfalarında hiç görünmez.
const GIZLI_YOLLAR = /^\/(kayit|giris|odeme|sepet|hesabim|siparis|sifre|auth|panel)/

const KUTU =
  'fixed inset-x-3 rounded-[6px] border border-line bg-bg p-4 pr-11 shadow-[0_12px_40px_rgba(0,0,0,0.14)] sm:inset-x-auto sm:left-5 sm:w-[360px]'

/**
 * Hoş geldiniz kartı (18 Ara 2026).
 *
 * Üyelere özel indirim varken ziyaretçinin bundan haberi olmuyordu: duyuru
 * yalnız ince şeritte ve ödeme sayfasında tek satırdı (30 günde 1 üyelik).
 * Bu kart misafire BİR KEZ, sayfada 10 saniye geçirdikten sonra, köşede
 * sessizce görünür; kapatılınca bir daha çıkmaz. Ekranı kaplamaz, sayfayı
 * kilitlemez, geri sayım ya da baskı dili yoktur (marka sesi).
 *
 * Çerez bandı açıkken gösterilmez (iki kart üst üste binmesin); 22 Ara 2026:
 * eskiden 10. saniyede bir kez bakıp vazgeçiyordu, bandı daha geç kapatan
 * ziyaretçi kartı hiç görmüyordu. Artık çerez kararını bekler.
 */
export default function HosGeldinKarti() {
  const tesvik = useUyelikTesviki()
  const oturum = useOturumVar()
  // Sepeti dolu misafire teklif sepetin içinde söylenir; kart, açık sepetin
  // üstüne binip "Ödemeye geç" düğmesini örtüyordu (22 Ara 2026).
  const sepetDolu = useCart((s) => s.items.length > 0)
  const yol = useVitrinYolu() || '/'
  const [acik, setAcik] = useState(false)
  const [bildirim, setBildirim] = useState(false)

  useEffect(() => {
    if (!tesvik || oturum || sepetDolu || GIZLI_YOLLAR.test(yol) || oku(ANAHTAR)) return
    let t = window.setTimeout(function bak() {
      if (/(?:^|;\s*)nb_consent=/.test(document.cookie)) setAcik(true)
      else t = window.setTimeout(bak, 2000)
    }, 10000)
    return () => window.clearTimeout(t)
  }, [tesvik, oturum, sepetDolu, yol])

  // Üye olup kaldığı sayfaya dönen müşteri (lib/auth/yeniUye): hesabının
  // açıldığını ve indiriminin hazır olduğunu bir kez okur. Yer kaplamaz (düzen
  // kaymaz), 12 saniye sonra kendiliğinden kapanır.
  useEffect(() => {
    let t = window.setTimeout(() => {
      if (!yeniUyeMi()) return
      setBildirim(true)
      t = window.setTimeout(() => setBildirim(false), 12000)
    }, 500)
    return () => window.clearTimeout(t)
  }, [])

  const kapat = () => {
    yaz(ANAHTAR, '1')
    setAcik(false)
  }

  return (
    <>
      <div role="status">
        {bildirim && (
          <div
            className={`${KUTU} bottom-[calc(var(--nb-consent-h,0px)+84px)] z-[45] animate-[hosgeldin-gir_var(--sure-gecis)_var(--egri)_both] motion-reduce:animate-none sm:bottom-[calc(var(--nb-consent-h,0px)+20px)]`}
          >
            <KapatDugmesi kapat={() => setBildirim(false)} />
            <p className="font-body text-[14px] leading-snug text-ink">
              {tesvik
                ? uyelikTesvikCumlesi(tesvik, 'bildirim')
                : 'Hesabınız açıldı. Siparişlerinizi hesabınızdan izleyebilirsiniz.'}
            </p>
          </div>
        )}
      </div>

      {acik && tesvik && !oturum && !sepetDolu && !GIZLI_YOLLAR.test(yol) && (
        <aside aria-label="Hoş geldiniz indirimi" className={`hosgeldin-karti ${KUTU} bottom-3 z-[55] sm:bottom-5`}>
          <KapatDugmesi kapat={kapat} />
          <p className="font-body text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-deep">
            Hoş geldiniz indirimi
          </p>
          <p className="mt-1.5 font-body text-[14px] leading-snug text-ink">{uyelikTesvikCumlesi(tesvik, 'kart')}</p>
          <a
            href={`/kayit?donus=${encodeURIComponent(yol + window.location.search)}`}
            onClick={kapat}
            className="basis mt-3 inline-flex min-h-[44px] items-center rounded-[4px] bg-ink px-6 font-body text-[12px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
          >
            Üye ol
          </a>
        </aside>
      )}
    </>
  )
}

function KapatDugmesi({ kapat }: { kapat: () => void }) {
  return (
    <button
      type="button"
      onClick={kapat}
      aria-label="Kapat"
      className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center text-ink/50 transition-colors hover:text-ink"
    >
      <X size={16} strokeWidth={1.6} />
    </button>
  )
}
