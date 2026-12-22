'use client'

import { useState, useSyncExternalStore } from 'react'
import { Check } from 'lucide-react'
import UyelikTesvikSatiri from '@/components/store/UyelikTesvikSatiri'
import { useUyelikTesviki } from '@/components/store/UyelikTesvikContext'
import HesapAcildi from '@/components/store/HesapAcildi'
import Link from 'next/link'
import Input from '@/components/ui/Input'
import { izle } from '@/lib/analytics/izle'
import { useOturumVar } from '@/hooks/useOturumVar'
import GoogleIleDevam from '@/components/store/GoogleIleDevam'
import { uyelikTesvikKosulu } from '@/lib/campaigns/uyelikTesviki'
import { adrestekiDonus, donusluAdres } from '@/lib/auth/donusYolu'
import { BAGLANTI_METNI, CEREZ_KAPALI_METNI, KAYIT_HATASI } from '@/lib/auth/girisHatasi'
import { oturumAc, supabaseHazirla } from '@/lib/auth/oturumAc'
import { yeniUyeyiIsaretle } from '@/lib/auth/yeniUye'

// Adres çubuğu sayfa içinde değişmez; abonelik gerekmez.
const aboneYok = () => () => {}

/** Yalnız sitede bugün karşılığı olan faydalar (22 Ara 2026). */
const FAYDALAR = [
  'Siparişleriniz, iptal ve iade talepleriniz tek ekranda',
  'Favorileriniz giriş yaptığınız bütün cihazlarda',
]

/**
 * Üyelik — 18 Ara 2026: tek adım.
 *
 * Eskiden dört alan (şifre tekrarı dahil) ve e-posta doğrulaması vardı;
 * hesap ancak gelen kutusundaki bağlantıyla açılıyordu. Artık iki alan (ad 22
 * Ara 2026'da kalktı: siparişte zaten yazılıyor), hesap anında açılır ve oturum hemen başlar (api/hesap/kayit). Hoş geldiniz
 * indirimi varsa başarı ekranı bunu söyler; ödemeden gelen müşteri
 * doğrudan ödemesine döner.
 */
export default function KayitPage() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [sifreGoster, setSifreGoster] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [kayitli, setKayitli] = useState(false)
  const [success, setSuccess] = useState(false)
  const tesvik = useUyelikTesviki()
  const oturum = useOturumVar()
  // Giriş bağlantıları da aynı dönüş yolunu taşır (ödemeden gelen kayıtlı
  // müşteri girişten sonra ödemesine döner). Sunucu çiziminde window yok.
  const donus = useSyncExternalStore(aboneYok, adrestekiDonus, () => null)
  const girisAdresi = donusluAdres('/giris', donus)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setKayitli(false)

    if (form.password.length < 6) {
      setError('Şifreniz en az 6 karakter olmalı.')
      return
    }
    // Oturumu tutamayacak tarayıcıda hesap açılmaz; müşteri giremeyeceği hesapla kalmasın.
    if (!navigator.cookieEnabled) {
      setError(CEREZ_KAPALI_METNI)
      return
    }

    setLoading(true)
    const eposta = form.email.trim().toLowerCase()
    const yanit = await fetch('/api/hesap/kayit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eposta, sifre: form.password }),
    }).catch(() => null)
    const veri: { error?: string; kod?: string } = yanit ? await yanit.json().catch(() => ({})) : {}

    if (!yanit || !yanit.ok) {
      setError(veri.error || (yanit ? KAYIT_HATASI : BAGLANTI_METNI))
      setKayitli(veri.kod === 'kayitli')
      setLoading(false)
      return
    }

    izle('signup')
    if (await oturumAc(eposta, form.password)) {
      // Hesap açıldı ama oturum açılamadı: giriş sayfası aynı dönüş yoluyla.
      window.location.href = girisAdresi
      return
    }
    izle('login')
    if (donus) {
      yeniUyeyiIsaretle()
      // Ödemeden gelen müşteri: indirim sepette hemen görünsün diye tam yükleme.
      window.location.href = donus
      return
    }
    setSuccess(true)
    setLoading(false)
  }

  // Google ile devam (19 Ara 2026): yönlendirmeli akış; dönüş, hoş geldiniz
  // ekranı ve ödeme yönlendirmesi /giris/google sayfasında (lib/auth/googleYonlendir).

  if (success) return <HesapAcildi />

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
            Alışverişe devam et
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
        <div className="mb-6 space-y-3">
          <UyelikTesvikSatiri baglam="kayit" />
          <ul className="space-y-1.5 font-body text-[14px] leading-snug text-ink-soft">
            {FAYDALAR.map((f) => (
              <li key={f} className="flex gap-2">
                <Check size={16} strokeWidth={1.6} className="mt-0.5 shrink-0 text-accent-line" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
        </div>

        <GoogleIleDevam baglam="kayit" donus={donus} />

        <form onSubmit={handleSubmit} onFocus={supabaseHazirla} className="space-y-4">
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
            <Link
              prefetch={false}
              href={girisAdresi}
              className="text-accent-deep underline underline-offset-4 transition-colors hover:text-ink"
            >
              Giriş yapın
            </Link>
          </p>

          <p className="text-center font-body text-[13px] leading-relaxed text-ink-soft">
            Bilgileriniz hesabınızın açılması için işlenir:{' '}
            <Link
              prefetch={false}
              href="/kvkk"
              className="text-accent-deep underline underline-offset-4 transition-colors hover:text-ink"
            >
              KVKK Aydınlatma Metni
            </Link>
          </p>

          {tesvik && (
            <p className="border-t border-line pt-4 font-body text-[13px] leading-relaxed text-ink-soft">
              {uyelikTesvikKosulu(tesvik)}
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
