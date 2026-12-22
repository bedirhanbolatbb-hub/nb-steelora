'use client'

import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import Link from 'next/link'
import Input from '@/components/ui/Input'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function SifreSifirlaFormu() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  // Oturum durumu: bağlantı geçersiz/süresi dolmuşsa formu hiç göstermeyip
  // kullanıcıyı yeni bağlantı istemeye yönlendiririz (Faz 11).
  const [oturum, setOturum] = useState<'bekliyor' | 'var' | 'yok'>('bekliyor')
  const router = useRouter()

  useEffect(() => {
    // İstemci çizimde değil burada kurulur: çerezleri engelleyen tarayıcıda
    // kurulum fırlatıyor ve sayfanın tamamı çöküyordu (22 Ara 2026).
    const oturumuOku = async () => (await createClient().auth.getSession()).data.session
    oturumuOku().then(
      (acik) => setOturum(acik ? 'var' : 'yok'),
      () => setOturum('yok')
    )
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password !== confirm) {
      setError('Yazdığınız iki şifre aynı değil.')
      return
    }
    if (password.length < 6) {
      setError('Şifreniz en az 6 karakter olmalı.')
      return
    }

    setLoading(true)
    const { error } = await createClient().auth.updateUser({ password })

    if (error) {
      // Sağlayıcının İngilizce cümlesi müşteriye basılmaz; ne yapacağı söylenir.
      setError(
        /fetch|network|load failed/i.test(error.message)
          ? 'Bağlantı kurulamadı. Lütfen yeniden deneyin.'
          : /session|Auth session missing/i.test(error.message)
          ? 'Bağlantının süresi dolmuş görünüyor. Lütfen yeni bir sıfırlama bağlantısı isteyin.'
          : 'Şifreniz kaydedilemedi. Eskisinden farklı bir şifre deneyin; olmazsa yeni bir sıfırlama bağlantısı isteyin.'
      )
      setLoading(false)
      return
    }

    setSuccess(true)
    setTimeout(() => router.push('/giris'), 2000)
  }

  if (success)
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <Check size={32} strokeWidth={1.4} className="mx-auto mb-4 text-accent-line" aria-hidden />
          <p className="font-heading text-[24px]">Şifreniz güncellendi.</p>
          <p className="text-ink-soft text-[12px] font-body mt-2">
            Giriş sayfasına yönlendiriliyorsunuz…
          </p>
        </div>
      </div>
    )

  if (oturum === 'bekliyor') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="font-body text-[13px] text-muted">Bağlantı doğrulanıyor…</p>
      </div>
    )
  }

  if (oturum === 'yok') {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center">
          <h1 className="font-heading text-[30px] font-light text-ink">Bağlantı geçersiz</h1>
          <div className="w-16 h-px bg-accent mx-auto my-6" />
          <p className="font-body text-[13px] leading-relaxed text-ink-soft">
            Şifre sıfırlama bağlantısı kullanılmış ya da süresi dolmuş olabilir.
            Yeni bir bağlantı isteyip tekrar deneyin.
          </p>
          <Link
            href="/sifremi-unuttum"
            className="mt-8 inline-block bg-ink px-8 py-3.5 font-body text-[12px] uppercase tracking-[0.15em] text-bg transition-colors hover:bg-accent"
          >
            Yeni bağlantı iste
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full">
        <h1 className="font-heading text-[36px] font-light text-ink mb-2 text-center">
          Yeni Şifre Belirle
        </h1>
        <div className="w-16 h-px bg-accent mx-auto mb-10" />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            type="password"
            etiket="Yeni şifre"
            ipucu="En az 6 karakter."
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Input
            type="password"
            etiket="Yeni şifre (tekrar)"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
          {error && (
            <p role="alert" className="font-body text-[14px] text-red-700">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-ink text-bg font-body text-[12px] tracking-[0.15em] uppercase hover:bg-accent transition-colors disabled:opacity-50"
          >
            {loading ? 'Kaydediliyor…' : 'Şifreyi güncelle'}
          </button>
        </form>
      </div>
    </div>
  )
}
