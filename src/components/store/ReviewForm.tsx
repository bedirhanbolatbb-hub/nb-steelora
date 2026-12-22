'use client'

import { useState } from 'react'
import Link from 'next/link'
import Input from '@/components/ui/Input'
import { dugmeSinifi } from '@/components/ui/Button'

interface ReviewFormProps {
  productId: string
  /** Yorum kaydedildi; seçilen fotoğraf yüklenemediyse `true` gelir ve müşteriye söylenir. */
  onSuccess: (fotografsiz: boolean) => void
}

/** Sunucu en çok 1200 px saklıyor (api/reviews/foto); 1600 px payı kaliteyi korur. */
const EN_UZUN_KENAR = 1600

/**
 * Fotoğraf göndermeden önce tarayıcıda küçültülür (22 Ara 2026). Telefon
 * fotoğrafı 4–12 MB; barındırıcı 4,5 MB'tan büyük isteği hiç kabul etmediği için
 * bu fotoğraflar yoruma eklenemiyordu. 1600 px JPEG birkaç yüz KB eder. Tarayıcı
 * dosyayı açamazsa özgün dosya olduğu gibi denenir.
 */
async function kucult(dosya: File): Promise<Blob> {
  try {
    const kare = await createImageBitmap(dosya, { imageOrientation: 'from-image' })
    const oran = Math.min(1, EN_UZUN_KENAR / Math.max(kare.width, kare.height))
    const tuval = document.createElement('canvas')
    tuval.width = Math.round(kare.width * oran)
    tuval.height = Math.round(kare.height * oran)
    const cizim = tuval.getContext('2d')!
    // Saydam PNG'nin zemini JPEG'de siyaha dönmesin.
    cizim.fillStyle = '#fff'
    cizim.fillRect(0, 0, tuval.width, tuval.height)
    cizim.drawImage(kare, 0, 0, tuval.width, tuval.height)
    kare.close()
    const kucuk = await new Promise<Blob | null>((bitti) => tuval.toBlob(bitti, 'image/jpeg', 0.85))
    return kucuk && kucuk.size < dosya.size ? kucuk : dosya
  } catch {
    return dosya
  }
}

export default function ReviewForm({ productId, onSuccess }: ReviewFormProps) {
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [form, setForm] = useState({
    title: '',
    body: '',
    guest_name: '',
    guest_email: '',
    website: '', // honeypot
  })
  const [loading, setLoading] = useState(false)
  // Faz 11D: isteğe bağlı müşteri fotoğrafı — sunucuda yeniden kodlanır,
  // onaylanana kadar hiçbir sayfada görünmez.
  const [foto, setFoto] = useState<File | null>(null)
  const [error, setError] = useState('')
  // 8 Kas 2026: oturum kontrolü (auth.getUser) kaldırıldı — sonucu hiçbir
  // yerde kullanılmıyordu, ama form her açıldığında Supabase kütüphanesini
  // indirip kimlik sunucusuna istek atıyordu.

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (rating === 0) {
      setError('Puanınızı seçin')
      return
    }
    if (form.body.trim().length < 10) {
      setError('Değerlendirmeniz en az 10 karakter olmalı')
      return
    }

    if (!form.guest_name.trim() || !form.guest_email.trim()) {
      setError('Adınızı ve e-posta adresinizi yazın')
      return
    }

    setLoading(true)

    // Fotoğraf önce kendi ucumuza yüklenir (sunucu yeniden kodlar); dönen URL
    // yorumla birlikte gider. Yükleme başarısızsa yorum FOTOĞRAFSIZ da gitsin —
    // metin fotoğrafa kurban edilmez.
    let photoUrl: string | null = null
    if (foto) {
      try {
        const fd = new FormData()
        fd.append('foto', await kucult(foto), 'yorum.jpg')
        const fr = await fetch('/api/reviews/foto', { method: 'POST', body: fd })
        if (fr.ok) photoUrl = (await fr.json()).url ?? null
      } catch {
        // photoUrl boş kalır; teşekkür satırı fotoğrafın yüklenemediğini söyler.
      }
    }

    // Kayıt /api/reviews üzerinden geçer: reviews tablosuna doğrudan yazım
    // RLS ile kapalı ve her yorum onay bekler.
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          rating,
          title: form.title || null,
          body: form.body,
          name: form.guest_name,
          email: form.guest_email,
          website: form.website, // honeypot — dolu gelirse sunucu sessizce yok sayar
          photoUrl,
        }),
      })
      const data = await res.json()

      if (!res.ok || !data.success) {
        setError(data.error || 'Değerlendirmeniz gönderilemedi. Birazdan yeniden deneyin.')
        setLoading(false)
        return
      }
    } catch {
      setError('Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin.')
      setLoading(false)
      return
    }

    onSuccess(foto !== null && photoUrl === null)
    setLoading(false)
  }

  const displayRating = hoverRating || rating
  const ratingLabels = ['', 'Çok Kötü', 'Kötü', 'Orta', 'İyi', 'Mükemmel']

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Star picker */}
      <div>
        <p id="puan-etiketi" className="mb-1 font-body text-[13px] text-ink-soft">
          Puanınız <span aria-hidden className="text-accent-deep">*</span>
        </p>
        <div role="group" aria-labelledby="puan-etiketi" className="-ml-1.5 flex items-center">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              aria-label={`${star} yıldız`}
              aria-pressed={rating === star}
              className="flex h-11 w-11 items-center justify-center"
            >
              <svg
                className={`w-8 h-8 transition-colors ${
                  star <= displayRating
                    ? 'fill-accent-line text-accent-line'
                    : 'fill-none text-line-strong'
                }`}
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
                />
              </svg>
            </button>
          ))}
          {displayRating > 0 && (
            <span className="ml-2 text-[13px] font-body text-ink-soft">
              {ratingLabels[displayRating]}
            </span>
          )}
        </div>
      </div>

      {/* İsim ve e-posta: e-posta yayınlanmaz, yalnız doğrulanmış alışveriş
          eşleşmesi ve moderasyon için tutulur. */}
      {
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            type="text"
            etiket="Adınız"
            ipucu="Değerlendirmede adınız ve soyadınızın baş harfi görünür (ör. Ayşe K.)."
            autoComplete="name"
            required
            value={form.guest_name}
            onChange={(e) =>
              setForm({ ...form, guest_name: e.target.value })
            }
          />
          <Input
            type="email"
            etiket="E-posta"
            ipucu="Siparişte kullandığınız e-posta adresini yazın. Yayınlanmaz."
            inputMode="email"
            autoComplete="email"
            placeholder="ornek@eposta.com"
            required
            value={form.guest_email}
            onChange={(e) =>
              setForm({ ...form, guest_email: e.target.value })
            }
          />
        </div>
      }

      {/* Honeypot — ekranda görünmez, yalnız botlar doldurur */}
      <div className="absolute left-[-9999px] w-px h-px overflow-hidden" aria-hidden="true">
        <label>
          Web sitesi
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
          />
        </label>
      </div>

      {/* Title */}
      <Input
        type="text"
        etiket="Başlık (isteğe bağlı)"
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        maxLength={100}
      />

      {/* Body */}
      <div>
        <label htmlFor="yorum-metni" className="mb-1.5 block font-body text-[13px] text-ink-soft">
          Değerlendirmeniz <span aria-hidden className="text-accent-deep">*</span>
        </label>
        <textarea
          id="yorum-metni"
          placeholder="Ürünü nasıl buldunuz? En az 10 karakter."
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          required
          rows={4}
          maxLength={1000}
          className="w-full border border-line-strong bg-white px-4 py-3 text-base sm:text-sm font-body text-ink placeholder:text-muted focus:border-ink focus:outline-none transition-colors resize-none"
        />
        <p className="text-[12px] font-body text-muted mt-1 text-right">
          {form.body.length}/1000
        </p>
      </div>

      {error && <p role="alert" className="text-[13px] font-body text-red-700">{error}</p>}

      {/* Fotoğraf (isteğe bağlı) — Faz 11D */}
      <div className="mb-4">
        <label htmlFor="yorum-foto" className="mb-1.5 block font-body text-[13px] text-ink-soft">
          Fotoğraf (isteğe bağlı)
        </label>
        <input
          id="yorum-foto"
          type="file"
          accept="image/*"
          onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
          className="block w-full text-[13px] font-body text-ink-soft file:mr-3 file:rounded-[4px] file:border file:border-line file:bg-bg file:px-4 file:py-2.5 file:font-body file:text-[13px] file:text-ink"
        />
        <p className="mt-1 text-[12px] font-body text-muted">
          Ürünün sizdeki hâli. Değerlendirmenizle birlikte yayınlanır.
        </p>
      </div>

      <button
        type="submit"
        disabled={loading}
        className={dugmeSinifi('primary', 'md', 'w-full sm:w-auto')}
      >
        {loading ? 'Gönderiliyor…' : 'Değerlendirmeyi gönder'}
      </button>

      <p className="font-body text-[12px] leading-relaxed text-muted">
        E-postanız alışverişinizi doğrulamak ve değerlendirmeniz yayınlanmazsa size haber vermek için kullanılır:{' '}
        <Link prefetch={false} href="/kvkk" className="underline underline-offset-2 hover:text-ink">
          KVKK Aydınlatma Metni
        </Link>
      </p>
    </form>
  )
}
