'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import HesapAcildi from '@/components/store/HesapAcildi'
import { googleDonusunuOku } from '@/lib/auth/googleYonlendir'
import { oturumuSabitle } from '@/lib/auth/oturumSabitle'
import { yeniUyeyiIsaretle } from '@/lib/auth/yeniUye'
import { izle } from '@/lib/analytics/izle'
import { favorileriHesabaTasi } from '@/hooks/useWishlist'

type Durum = 'bekliyor' | 'yeni' | 'iptal' | 'hata'

/**
 * Google'dan dönüş (19 Ara 2026) — lib/auth/googleYonlendir'in ikinci yarısı.
 *
 * Kimlik belgesi Supabase'e verilir; oturum açılınca çerezi sunucudan yeniden
 * yazılır (iPhone'da 7 günde düşmesin) ve Google'ın eski bir e-posta hesabına
 * bağlandığı durumda o hesabın şifresi kapatılır (api/hesap/google-baglandi).
 * Ödemeden gelen müşteri ödemesine, mevcut üye hesabına döner; ilk kez gelen
 * müşteri hoş geldiniz ekranını görür. Sayfa arama sonuçlarına girmez
 * (giris/layout.tsx).
 */
export default function GoogleDonusPage() {
  const [durum, setDurum] = useState<Durum>('bekliyor')
  const basladi = useRef(false)

  useEffect(() => {
    // Belge tek kullanımlık: geliştirme ortamındaki çift çağrı ikinci kez denemesin.
    if (basladi.current) return
    basladi.current = true

    ;(async () => {
      // Durum güncellemesi efektin eş zamanlı gövdesinde yapılmaz (art arda çizim olmasın).
      await Promise.resolve()
      const donus = googleDonusunuOku()
      if ('hata' in donus) {
        setDurum(donus.hata === 'iptal' ? 'iptal' : 'hata')
        return
      }
      const { data, error } = await createClient().auth.signInWithIdToken({
        provider: 'google',
        token: donus.token,
        nonce: donus.nonce,
      })
      if (error || !data.user) {
        setDurum('hata')
        return
      }
      const yeniUye = Date.now() - new Date(data.user.created_at).getTime() < 2 * 60 * 1000
      izle(yeniUye ? 'signup' : 'login')
      await Promise.all([
        oturumuSabitle(),
        fetch('/api/hesap/google-baglandi', { method: 'POST', credentials: 'same-origin' }).catch(() => null),
        favorileriHesabaTasi(),
      ])
      if (donus.donus) {
        if (yeniUye) yeniUyeyiIsaretle()
        // Ödemeden gelen müşteri: indirim sepette hemen görünsün diye tam yükleme.
        window.location.replace(donus.donus)
        return
      }
      if (yeniUye) {
        setDurum('yeni')
        return
      }
      window.location.replace('/hesabim')
    })().catch(() => setDurum('hata'))
  }, [])

  if (durum === 'bekliyor') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
        <p className="font-body text-[14px] text-ink-soft" role="status">
          Google hesabınızla giriş yapılıyor…
        </p>
      </div>
    )
  }

  if (durum === 'yeni') return <HesapAcildi />

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md text-center">
        <h1 className="mb-4 font-heading text-[26px] font-medium text-ink">
          {durum === 'iptal' ? 'Google ile giriş yarıda kaldı' : 'Google ile giriş yapılamadı'}
        </h1>
        <p className="mb-8 font-body text-[14px] leading-relaxed text-ink-soft">
          Yeniden deneyebilir ya da e-posta adresinizle devam edebilirsiniz.
        </p>
        <a
          href="/giris"
          className="basis inline-flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
        >
          Giriş sayfasına dön
        </a>
        <p className="mt-6 font-body text-[13px]">
          <a href="/kayit" className="text-accent-deep transition-colors hover:text-ink">
            Üye ol
          </a>
        </p>
      </div>
    </div>
  )
}
