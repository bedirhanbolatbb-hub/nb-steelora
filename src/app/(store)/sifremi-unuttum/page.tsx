'use client'

import { useState } from 'react'
import { Mail } from 'lucide-react'
import Link from 'next/link'
import Input from '@/components/ui/Input'
import { sifreBaglantisiIste, supabaseHazirla } from '@/lib/auth/oturumAc'

export default function SifremiUnuttumPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const hata = await sifreBaglantisiIste(email)
    if (hata) setError(hata)
    else setSent(true)
    setLoading(false)
  }

  if (sent) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
        <div className="w-full max-w-md text-center">
          <Mail size={32} strokeWidth={1.4} className="mx-auto mb-6 text-accent-line" aria-hidden />
          <h1 className="mb-4 font-heading text-[28px] font-light text-ink">
            E-postanızı kontrol edin
          </h1>
          {/*
            Adresin kayıtlı olup olmadığı SÖYLENMEZ: "böyle bir üyelik yok"
            demek, sitedeki e-postaları tek tek sınayan hesap sayımı saldırısına
            ve üçüncü kişiye müşteri bilgisi ifşasına (KVKK) kapı açar.
          */}
          <p className="mb-8 font-body text-[13px] leading-relaxed text-ink-soft">
            Bu e-posta ile kayıtlı bir hesap varsa şifre sıfırlama bağlantısını gönderdik. Birkaç
            dakika içinde gelmezse gereksiz (spam) klasörüne bakın. Orada da yoksa bu adresle
            açılmış bir hesap olmayabilir; başka bir adresinizi deneyin.
          </p>
          <p className="mb-3 font-body text-[13px] text-ink-soft">
            Hesabınız yok mu?{' '}
            <Link prefetch={false} href="/kayit" className="text-accent-deep transition-colors hover:text-ink">
              Üye olun
            </Link>
          </p>
          <p className="font-body text-[13px]">
            <Link
              prefetch={false}
              href="/giris"
              className="text-accent-deep transition-colors hover:text-ink"
            >
              Giriş sayfasına dön
            </Link>
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full">
        <h1 className="font-heading text-[30px] font-medium text-ink mb-6 text-center">
          Şifremi Unuttum
        </h1>
        <p className="text-[14px] font-body text-ink-soft text-center mb-6">
          E-posta adresinizi yazın; şifre sıfırlama bağlantısını gönderelim.
        </p>

        <form onSubmit={handleSubmit} onFocus={supabaseHazirla} className="space-y-4">
          <Input
            type="email"
            etiket="E-posta adresi"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          {error && <p role="alert" className="font-body text-[14px] text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="basis flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-ink font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep disabled:opacity-50"
          >
            {loading ? 'Gönderiliyor…' : 'Bağlantıyı gönder'}
          </button>

          <p className="text-center text-[13px] font-body">
            <Link
              prefetch={false}
              href="/giris"
              className="text-accent-deep hover:text-ink transition-colors"
            >
              Giriş sayfasına dön
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
