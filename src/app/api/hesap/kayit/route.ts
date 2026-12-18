import { NextResponse } from 'next/server'
import { cokFazlaIstek, hizSiniri, istekKimligi } from '@/lib/guvenlik/hizSiniri'
import { createServiceClient } from '@/lib/supabase/service'

const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * Hızlı üyelik (18 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: üye olmak dört alan + e-posta doğrulaması istiyordu; hesap
 * ancak gelen kutusundaki bağlantıya tıklanınca açılıyordu. Son 30 günde 12
 * ödeme başlangıcına karşı 1 üyelik vardı — "üyelere %25" indirimi pratikte
 * kimseye ulaşmıyordu, çünkü müşteri sepetten çıkıp e-postasına gitmek
 * zorundaydı.
 *
 * Artık hesap sunucuda, doğrulanmış olarak açılır (service role); tarayıcı
 * hemen ardından aynı şifreyle oturum açar. E-POSTA GÖNDERİLMEZ (BB kuralı:
 * yeni e-posta türü yok).
 *
 * Güvenlik: kalıcı hız sınırı (saatte 5 kayıt / istek sahibi). Başkasının
 * adresiyle açılan hesap o adresin sahibine bir şey göstermez: siparişler
 * yalnız kullanıcı kimliğiyle listelenir (hesabim), misafir siparişleri
 * e-posta eşleşmesiyle hesaba bağlanmaz. Adresin gerçek sahibi "şifremi
 * unuttum" ile hesabı her zaman geri alabilir.
 */
export async function POST(request: Request) {
  const sinir = await hizSiniri(`kayit:${istekKimligi(request)}`, 5, 3600)
  if (!sinir.gecer) return cokFazlaIstek(sinir.bekleSaniye)

  let govde: { ad?: unknown; eposta?: unknown; sifre?: unknown } | null = null
  try {
    govde = await request.json()
  } catch {
    return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 })
  }

  const ad = String(govde?.ad ?? '').trim().slice(0, 80)
  const eposta = String(govde?.eposta ?? '').trim().toLowerCase()
  const sifre = String(govde?.sifre ?? '')

  if (!ad) return NextResponse.json({ error: 'Ad soyad gerekli' }, { status: 400 })
  if (eposta.length > 200 || !EPOSTA.test(eposta)) {
    return NextResponse.json({ error: 'Geçerli bir e-posta adresi girin' }, { status: 400 })
  }
  if (sifre.length < 6 || sifre.length > 72) {
    return NextResponse.json({ error: 'Şifre en az 6 karakter olmalı' }, { status: 400 })
  }

  try {
    const supabase = createServiceClient()
    const { error } = await supabase.auth.admin.createUser({
      email: eposta,
      password: sifre,
      email_confirm: true,
      user_metadata: { full_name: ad },
    })
    if (error) {
      const kayitli =
        /already|registered|exists/i.test(error.message) || (error as { code?: string }).code === 'email_exists'
      if (kayitli) {
        return NextResponse.json(
          { error: 'Bu e-posta ile açılmış bir hesap var. Giriş yapabilirsiniz.', kod: 'kayitli' },
          { status: 409 }
        )
      }
      console.error('Hızlı üyelik hatası:', error.message)
      return NextResponse.json({ error: 'Kayıt sırasında bir hata oluştu' }, { status: 500 })
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Hızlı üyelik hatası:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Kayıt sırasında bir hata oluştu' }, { status: 500 })
  }
}
