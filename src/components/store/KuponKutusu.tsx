'use client'

import { useEffect, useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import Input from '@/components/ui/Input'
import { kuponKodu } from '@/lib/campaigns/kuponKodu'
import { KUPON_ANAHTARI as ANAHTAR } from '@/lib/odeme/anahtarlar'
import { useUyelikTesviki } from '@/components/store/UyelikTesvikContext'

/**
 * Kupon kutusu — sepet ve ödeme adımında AYNI bileşen (Faz 25).
 *
 * Önceden kupon yalnız ödeme adımındaydı ve iki ayrı uç iki farklı cümle
 * dönüyordu; üstelik kod kabul edilip kampanya sessizce uygulanmadığında
 * müşteriye hiçbir şey söylenmiyordu. Tek bileşen + tek mesaj sözlüğü
 * (lib/campaigns/kuponMesaji.ts) bunu kapatıyor.
 *
 * Kod `localStorage`'da tutulur: müşteri sepette girdiği kodu ödeme adımında
 * tekrar yazmak zorunda kalmasın. Sipariş tamamlanınca silinir (useCart
 * `clearCart`).
 *
 * 22 Ara 2026: kutu kapalı durur. Herkese açık tek bir kod yokken açık bir
 * "İndirim kodu" alanı, elinde kod olmayan müşteriyi kod aramaya gönderiyordu.
 * Süresi dolan ya da kullanılmış kod kendiliğinden kaldırılır ve sebebi yazılır.
 */


/** Kodu sepet ve ödeme arasında taşıyan küçük durum. */
export function useKuponKodu(): [string, (kod: string) => void] {
  const [kod, setKodDurum] = useState('')

  useEffect(() => {
    try {
      const saklanan = window.localStorage.getItem(ANAHTAR)
      if (saklanan) setKodDurum(kuponKodu(saklanan))
    } catch {
      // Gizli sekmede depolama kapalı olabilir; kod yalnız bu sayfada yaşar.
    }
  }, [])

  const setKod = (yeni: string) => {
    setKodDurum(yeni)
    try {
      if (yeni) window.localStorage.setItem(ANAHTAR, yeni)
      else window.localStorage.removeItem(ANAHTAR)
    } catch {
      /* yoksay */
    }
  }

  return [kod, setKod]
}

export default function KuponKutusu({
  kod,
  onKod,
  /** Sunucunun döndüğü mesaj — null ise hiçbir uyarı basılmaz. */
  mesaj,
  /** Kupon gerçekten uygulandıysa adı ve tutarı. */
  uygulanan,
  /** "Daha avantajlı kampanya var" bir hata değil; farklı tonda basılır. */
  bilgiTonu = false,
  /** Kodun süresi dolmuş ya da hakkı bitmiş: kutu kendini boşaltır. */
  kodBitti = false,
}: {
  kod: string
  onKod: (kod: string) => void
  mesaj: string | null
  uygulanan: { ad: string; tutar: string } | null
  bilgiTonu?: boolean
  kodBitti?: boolean
}) {
  const icerikId = useId()
  const tesvik = useUyelikTesviki()
  const [taslak, setTaslak] = useState(kod)
  const [acildi, setAcildi] = useState(false)
  const [kaldirilan, setKaldirilan] = useState<string | null>(null)
  useEffect(() => setTaslak(kod), [kod])

  useEffect(() => {
    if (!kod || !kodBitti) return
    setKaldirilan(kod)
    onKod('')
    // onKod her çizimde yeni işlevdir; karar yalnız koda ve sunucunun sözüne bakar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kod, kodBitti])

  const uygula = () => {
    setKaldirilan(null)
    onKod(kuponKodu(taslak))
  }
  const kaldir = () => {
    setTaslak('')
    onKod('')
  }

  // Kod varken ya da söylenecek bir şey varken kutu kapalı kalamaz.
  const acik = acildi || Boolean(kod || mesaj || kaldirilan)

  return (
    <div>
      <button
        type="button"
        onClick={() => setAcildi((a) => !a)}
        aria-expanded={acik}
        aria-controls={icerikId}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left font-body text-[14px] text-ink"
      >
        İndirim kodunuz var mı?
        <ChevronDown
          size={16}
          aria-hidden
          className={`shrink-0 text-muted motion-safe:transition-transform ${acik ? 'rotate-180' : ''}`}
        />
      </button>

      {acik && (
        <div id={icerikId} className="pb-1 pt-1">
          <div className="flex gap-2">
            <Input
              aria-label="İndirim kodu"
              placeholder="Kodu girin"
              autoComplete="off"
              autoCapitalize="characters"
              value={taslak}
              onChange={(e) => setTaslak(kuponKodu(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  uygula()
                }
              }}
              className="flex-1 read-only:bg-surface-muted"
              readOnly={Boolean(kod)}
            />
            {kod ? (
              <button
                type="button"
                onClick={kaldir}
                className="shrink-0 rounded-[4px] border border-line-strong px-4 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:border-ink"
              >
                Kaldır
              </button>
            ) : (
              <button
                type="button"
                onClick={uygula}
                disabled={!taslak.trim()}
                className="shrink-0 rounded-[4px] border border-ink px-4 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-ink transition-colors hover:bg-ink hover:text-bg disabled:border-line-strong disabled:text-muted disabled:hover:bg-transparent disabled:hover:text-muted"
              >
                Uygula
              </button>
            )}
          </div>

          {/* Kutu hep durur; içine gelen yazıyı ekran okuyucu okur. */}
          <div role="status">
            {uygulanan && (
              <p className="mt-2 font-body text-[13px] text-ink">
                {uygulanan.ad} uygulandı: {uygulanan.tutar} indirim.
              </p>
            )}
            {/* Kod girildiyse ve uygulanmadıysa SEBEBİ yazılır — sessizlik yok. */}
            {mesaj && !uygulanan && !kaldirilan && (
              <p className={`mt-2 font-body text-[13px] leading-relaxed ${bilgiTonu ? 'text-ink-soft' : 'text-red-700'}`}>
                {mesaj}
              </p>
            )}
            {kaldirilan && (
              <p className="mt-2 font-body text-[13px] leading-relaxed text-ink-soft">
                {kaldirilan} kodu artık geçerli olmadığı için kaldırıldı.
              </p>
            )}
          </div>
          {/* "Hoş geldiniz" sözünü görüp kod arayan müşteri için; kod bulunamayınca da durur. */}
          {tesvik && !uygulanan && (
            <p className="mt-2 font-body text-[12px] leading-relaxed text-muted">
              Hoş geldiniz indirimi için kod gerekmez; üyelerin {tesvik.ilkSiparis ? 'ilk siparişinde' : 'siparişlerinde'}{' '}
              sepette kendiliğinden uygulanır.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
