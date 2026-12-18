'use client'

import { useState, useSyncExternalStore } from 'react'
import UyelikTesvikSatiri from '@/components/store/UyelikTesvikSatiri'
import { useUyelikTesviki } from '@/components/store/UyelikTesvikContext'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import Input from '@/components/ui/Input'
import { izle } from '@/lib/analytics/izle'
import { useOturumVar } from '@/hooks/useOturumVar'
import GoogleIleDevam, { type GoogleSonucu } from '@/components/store/GoogleIleDevam'
import { oturumuSabitle } from '@/lib/auth/oturumSabitle'

/** ?donus=/odeme — yalnız site içi yol (açık yönlendirme yok). */
function donusYolu(): string | null {
  const d = new URLSearchParams(window.location.search).get('donus') ?? ''
  return d.startsWith('/') && !d.startsWith('//') ? d : null
}

// Adres çubuğu sayfa içinde değişmez; abonelik gerekmez.
const aboneYok = () => () => {}

/**
 * Üyelik — 18 Ara 2026: tek adım.
 *
 * Eskiden dört alan (şifre tekrarı dahil) ve e-posta doğrulaması vardı;
 * hesap ancak gelen kutusundaki bağlantıyla açılıyordu. Artık üç alan,
 * hesap anında açılır ve oturum hemen başlar (api/hesap/kayit). Hoş geldiniz
 * indirimi varsa başarı ekranı bunu söyler; ödemeden gelen müşteri
 * doğrudan ödemesine döner.
 */
export default function KayitPage() {
  const [form, setForm] = useState({ fullName: '', email: '', password: '' })
  const [sifreGoster, setSifreGoster] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [kayitli, setKayitli] = useState(false)
  const [success, setSuccess] = useState(false)
  const tesvik = useUyelikTesviki()
  const oturum = useOturumVar()
  // Giriş bağlantıları da aynı dönüş yolunu taşır (ödemeden gelen kayıtlı
  // müşteri girişten sonra ödemesine döner). Sunucu çiziminde window yok.
  const donus = useSyncExternalStore(aboneYok, donusYolu, () => null)
  const girisAdresi = `/giris${donus ? `?donus=${encodeURIComponent(donus)}` : ''}`
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setKayitli(false)

    if (form.password.length < 6) {
      setError('Şifre en az 6 karakter olmalı')
      return
    }

    setLoading(true)
    const eposta = form.email.trim().toLowerCase()
    const yanit = await fetch('/api/hesap/kayit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ad: form.fullName, eposta, sifre: form.password }),
    }).catch(() => null)
    const veri: { error?: string; kod?: string } = yanit ? await yanit.json().catch(() => ({})) : {}

    if (!yanit || !yanit.ok) {
      setError(veri.error || 'Kayıt sırasında bir hata oluştu')
      setKayitli(veri.kod === 'kayitli')
      setLoading(false)
      return
    }

    izle('signup')
    const { error: girisHatasi } = await supabase.auth.signInWithPassword({ email: eposta, password: form.password })
    if (girisHatasi) {
      // Hesap açıldı ama oturum açılamadı: giriş sayfası aynı dönüş yoluyla.
      const d = donusYolu()
      window.location.href = `/giris${d ? `?donus=${encodeURIComponent(d)}` : ''}`
      return
    }
    izle('login')
    await oturumuSabitle()
    const d = donusYolu()
    if (d) {
      // Ödemeden gelen müşteri: indirim sepette hemen görünsün diye tam yükleme.
      window.location.href = d
      return
    }
    setSuccess(true)
    setLoading(false)
  }

  // Google ile devam (19 Ara 2026): yeni hesap → başarı ekranı (hoş geldiniz
  // kuponu cümlesi), zaten üye olan → dönüş yolu ya da hesabı.
  const googleIleGirildi = ({ yeniUye }: GoogleSonucu) => {
    const d = donusYolu()
    if (d) {
      window.location.href = d
      return
    }
    if (yeniUye) {
      setSuccess(true)
      return
    }
    window.location.href = '/hesabim'
  }

  if (success) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
        <div className="w-full max-w-md text-center">
          <h1 className="mb-4 font-heading text-[30px] font-medium text-ink">Hesabınız açıldı</h1>
          {tesvik ? (
            <p className="mb-8 font-body text-[14px] leading-relaxed text-ink-soft">
              Hoş geldiniz kuponunuz hesabınızda. {tesvik.ilkSiparis ? 'İlk siparişinizde' : 'Siparişlerinizde'}{' '}
              {tesvik.tip === 'fixed' ? `${tesvik.oran} ₺` : `%${tesvik.oran}`} indirim sepette kendiliğinden
              uygulanır, kod girmeniz gerekmez{tesvik.tarih ? ` (${tesvik.tarih})` : ''}.
            </p>
          ) : (
            <p className="mb-8 font-body text-[14px] leading-relaxed text-ink-soft">
              Siparişlerinizi hesabınızdan izleyebilirsiniz.
            </p>
          )}
          <a
            href="/urunler"
            className="basis inline-flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
          >
            Alışverişe başlayın
          </a>
          <p className="mt-6 font-body text-[13px]">
            <a href="/hesabim" className="text-accent-deep transition-colors hover:text-ink">
              Hesabıma git
            </a>
          </p>
        </div>
      </div>
    )
  }

  // Zaten giriş yapmış ziyaretçi (ör. bandın "Üye olun" bağlantısından gelen
  // üye): form yerine devam bağlantısı.
  if (oturum) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
        <div className="w-full max-w-md text-center">
          <h1 className="mb-4 font-heading text-[30px] font-medium text-ink">Hesabınız açık</h1>
          <p className="mb-8 font-body text-[14px] leading-relaxed text-ink-soft">
            Bu tarayıcıda zaten giriş yaptınız.
          </p>
          <a
            href={donus || '/urunler'}
            className="basis inline-flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
          >
            Alışverişe devam edin
          </a>
          <p className="mt-6 font-body text-[13px]">
            <a href="/hesabim" className="text-accent-deep transition-colors hover:text-ink">
              Hesabıma git
            </a>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <h1 className="mb-6 text-center font-heading text-[30px] font-medium text-ink">Üye Ol</h1>

        {/* Faz 11E: üyelere özel kampanya varsa burada görünür; yoksa hiç
            basılmaz (olmayan indirim vaat edilmez). */}
        <div className="mb-6">
          <UyelikTesvikSatiri baglam="kayit" />
        </div>

        <GoogleIleDevam baglam="kayit" onBasari={googleIleGirildi} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            type="text"
            etiket="Ad Soyad"
            autoComplete="name"
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            required
          />
          <Input
            type="email"
            etiket="E-posta adresi"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          <div>
            <Input
              type={sifreGoster ? 'text' : 'password'}
              etiket="Şifre"
              ipucu="En az 6 karakter."
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <button
              type="button"
              onClick={() => setSifreGoster((g) => !g)}
              className="mt-1 font-body text-[12px] text-accent-deep underline underline-offset-2 hover:text-ink"
            >
              {sifreGoster ? 'Şifreyi gizle' : 'Şifreyi göster'}
            </button>
          </div>

          {error && (
            <p role="alert" className="font-body text-[14px] text-red-700">
              {error}{' '}
              {kayitli && (
                <Link prefetch={false} href={girisAdresi} className="text-accent-deep underline underline-offset-2">
                  Giriş yapın
                </Link>
              )}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="basis flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-ink font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep disabled:opacity-50"
          >
            {loading ? 'Hesabınız açılıyor…' : 'Üye Ol'}
          </button>

          <p className="text-center font-body text-[13px] text-ink-soft">
            Zaten üye misiniz?{' '}
            <Link prefetch={false} href={girisAdresi} className="text-accent-deep transition-colors hover:text-ink">
              Giriş yapın
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
