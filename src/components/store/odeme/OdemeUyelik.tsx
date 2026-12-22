'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import Input from '@/components/ui/Input'
import { dugmeSinifi } from '@/components/ui/Button'
import GoogleIleDevam from '@/components/store/GoogleIleDevam'
import { useWishlist } from '@/hooks/useWishlist'
import { izle } from '@/lib/analytics/izle'
import { CEREZ_KAPALI_METNI } from '@/lib/auth/girisHatasi'
import { oturumuSabitle } from '@/lib/auth/oturumSabitle'
import { uyeIndirimiKosulu } from '@/lib/campaigns/uyeTeklifi'
import type { UyelikTesviki } from '@/lib/campaigns/uyelikTesviki'
import { ALAN_HATALARI, epostaAdresi } from '@/lib/odeme/dogrulama'
import { formatPrice } from '@/lib/utils'

type Hata = { alan: 'eposta' | 'sifre' | 'genel'; metin: string; kayitli?: boolean }

/**
 * Ödeme adımında üyelik (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: "üyelere ilk siparişte %25" indirimini almak için müşteri
 * ödeme sayfasından çıkıp üç alanlı başka bir sayfaya gidiyor, döndüğünde
 * yazdığı adres silinmiş oluyordu. Oysa eksik olan tek şey bir şifre. Artık
 * üyelik burada açılır, indirim toplamdan hemen düşer, sayfa değişmez.
 *
 * Kutu kapalı gelir: açık duran e-posta/şifre alanları, üye olmadan alınamıyor
 * sanılıp sayfanın terk edilmesine yol açar. E-posta formdaki alanla ortaktır.
 * Hesabı olan aynı kutudan giriş yapar.
 */
export default function OdemeUyelik({
  tesvik,
  teklif,
  eposta,
  onEposta,
  ad,
  onUye,
}: {
  tesvik: UyelikTesviki
  /** Sunucunun hesapladığı teklif; ilk özet gelene kadar null. */
  teklif: { indirim: number; toplam: number } | null
  eposta: string
  onEposta: (eposta: string) => void
  /** Formda yazılı ad; boşsa hesap adsız açılır, ad siparişten gelir. */
  ad: string
  onUye: (uye: { id: string; email: string; yeni: boolean }) => void
}) {
  const [acik, setAcik] = useState(false)
  const [sifre, setSifre] = useState('')
  const [goster, setGoster] = useState(false)
  const [bekliyor, setBekliyor] = useState(false)
  const [hata, setHata] = useState<Hata | null>(null)
  const epostaRef = useRef<HTMLInputElement>(null)
  const sifreRef = useRef<HTMLInputElement>(null)

  const ac = () => {
    setAcik(true)
    // Alanlar çizildikten sonra ilk boş alana.
    requestAnimationFrame(() => (epostaAdresi(eposta) ? sifreRef : epostaRef).current?.focus())
  }

  const gonder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (bekliyor) return
    const adres = epostaAdresi(eposta)
    if (!adres) {
      setHata({ alan: 'eposta', metin: ALAN_HATALARI.email })
      epostaRef.current?.focus()
      return
    }
    if (sifre.length < 6) {
      setHata({ alan: 'sifre', metin: 'Şifre en az 6 karakter olmalı.' })
      sifreRef.current?.focus()
      return
    }
    // Oturumu tutamayacak tarayıcıda hesap açılmaz (kayıt sayfasıyla aynı kural).
    if (!navigator.cookieEnabled) {
      setHata({ alan: 'genel', metin: CEREZ_KAPALI_METNI })
      return
    }
    setHata(null)
    setBekliyor(true)
    try {
      const yanit = await fetch('/api/hesap/kayit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ad: ad.trim() || null, eposta: adres, sifre }),
      })
      const veri: { error?: string; kod?: string } = await yanit.json().catch(() => ({}))
      const kayitli = veri.kod === 'kayitli'
      if (!yanit.ok && !kayitli) {
        setHata({ alan: 'genel', metin: veri.error || 'Hesabınız açılamadı. Birazdan yeniden deneyin.' })
        return
      }
      const { createClient } = await import('@/lib/supabase/client')
      const { data, error } = await createClient().auth.signInWithPassword({ email: adres, password: sifre })
      if (error || !data.user) {
        setHata(
          kayitli
            ? {
                alan: 'sifre',
                metin: 'Bu e-posta adresiyle açılmış bir hesap var; şifre eşleşmedi. Şifrenizi kontrol edin.',
                kayitli: true,
              }
            : { alan: 'genel', metin: 'Hesabınız açıldı ama giriş yapılamadı. Düğmeye yeniden basın.' }
        )
        return
      }
      if (!kayitli) izle('signup', { meta: { yer: 'odeme' } })
      izle('login', { meta: { yer: 'odeme' } })
      void oturumuSabitle()
      void useWishlist.getState().syncWithServer()
      onUye({ id: data.user.id, email: adres, yeni: !kayitli })
    } catch {
      setHata({ alan: 'genel', metin: 'Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.' })
    } finally {
      setBekliyor(false)
    }
  }

  return (
    <section
      aria-labelledby="odeme-uyelik-baslik"
      className="rounded-[4px] border border-accent-line/40 bg-accent-soft/60 p-4 sm:p-5"
    >
      <h2 id="odeme-uyelik-baslik" className="min-h-[2.75em] font-heading text-[19px] font-semibold leading-snug lining-nums text-ink sm:min-h-0">
        {teklif
          ? `Üye olun, bu siparişte ${formatPrice(teklif.indirim)} indirim alın`
          : 'Üye olun, bu siparişte indirim alın'}
      </h2>
      <p className="mt-1 font-body text-[13px] leading-relaxed text-ink-soft">
        {uyeIndirimiKosulu(tesvik)}
        <span className="block">
          {teklif ? (
            <>
              {formatPrice(teklif.toplam + teklif.indirim)} yerine{' '}
              <span className="font-semibold text-ink">{formatPrice(teklif.toplam)}</span> ödersiniz.
            </>
          ) : (
            'İndirim toplamdan hemen düşer.'
          )}
        </span>
      </p>

      {!acik ? (
        <button type="button" onClick={ac} className={dugmeSinifi('outline', 'md', 'mt-3 w-full bg-bg sm:w-auto')}>
          Üye ol, indirimi uygula
        </button>
      ) : (
        <div className="mt-4">
          <GoogleIleDevam baglam="kayit" donus="/odeme" />
          <form onSubmit={gonder} noValidate className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                ref={epostaRef}
                etiket="E-posta"
                required
                type="email"
                inputMode="email"
                autoComplete="email"
                value={eposta}
                onChange={(e) => onEposta(e.target.value)}
                hata={hata?.alan === 'eposta' ? hata.metin : undefined}
              />
              <Input
                ref={sifreRef}
                etiket="Şifre"
                required
                ipucu="En az 6 karakter. Hesabınız varsa mevcut şifreniz."
                type={goster ? 'text' : 'password'}
                autoComplete="new-password"
                value={sifre}
                onChange={(e) => setSifre(e.target.value)}
                hata={hata?.alan === 'sifre' ? hata.metin : undefined}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-5 font-body text-[13px]">
              <button
                type="button"
                onClick={() => setGoster((g) => !g)}
                className="min-h-[36px] text-accent-deep underline underline-offset-2 hover:text-ink"
              >
                {goster ? 'Şifreyi gizle' : 'Şifreyi göster'}
              </button>
              {hata?.kayitli && (
                <Link
                  prefetch={false}
                  href="/sifremi-unuttum"
                  className="flex min-h-[36px] items-center text-accent-deep underline underline-offset-2 hover:text-ink"
                >
                  Şifremi unuttum
                </Link>
              )}
            </div>
            {hata?.alan === 'genel' && (
              <p role="alert" className="font-body text-[13px] text-red-700">
                {hata.metin}
              </p>
            )}
            <button type="submit" disabled={bekliyor} className={dugmeSinifi('primary', 'md', 'w-full')}>
              {bekliyor ? 'İndirim uygulanıyor…' : hata?.kayitli ? 'Giriş yap, indirimi uygula' : 'Üye ol, indirimi uygula'}
            </button>
          </form>
        </div>
      )}
      <p className="mt-2.5 font-body text-[13px] leading-relaxed text-ink-soft">
        Üyelik zorunlu değil; aşağıdan misafir olarak da sipariş verebilirsiniz.
      </p>
    </section>
  )
}
