import type { Metadata } from 'next'
import Link from 'next/link'
import LegalPageLayout from '@/components/store/LegalPageLayout'
import { SOZLESME_YOLLARI } from '@/lib/legal/sozlesme'
import { ORG_EMAIL, sayfaUstVerisi } from '@/lib/seo'
import { WHATSAPP_URL } from '@/lib/contact'

const ACIKLAMA =
  'Sipariş adımları, siparişinizin onaylanması, yazdığınız bilgileri düzeltme yolu, sözleşmenizin saklanması ve uyuşmazlık durumunda başvurabileceğiniz yerler.'

export const metadata: Metadata = sayfaUstVerisi({
  baslik: 'İşlem Rehberi',
  aciklama: ACIKLAMA,
  yol: '/islem-rehberi',
})

/**
 * İşlem Rehberi (22 Ara 2026) — Elektronik Ticaret Yönetmeliği m.7/1.
 *
 * Kendi sitesinden satan işletme ana sayfadan ulaşılan "işlem rehberi" başlığı
 * altında sipariş adımlarını, sözleşmenin saklanıp saklanmadığını, hataların
 * nasıl düzeltileceğini ve uyuşmazlık yollarını yazar. Sayfa durağandır; adımlar
 * sepet ve ödeme ekranları değişince birlikte güncellenir.
 */
export default function IslemRehberiPage() {
  return (
    <LegalPageLayout eyebrow="Yardım" title="İşlem Rehberi" path="/islem-rehberi" aciklama={ACIKLAMA}>
      <h2>Sipariş adımları</h2>
      <ol>
        <li>
          Ürün sayfasında, varsa renk, harf ya da ölçü seçeneğinizi seçip <strong>Sepete Ekle</strong>{' '}
          düğmesine basarsınız.
        </li>
        <li>
          Sepette ürünleri ve adetleri kontrol eder, değiştirir ya da çıkarırsınız. Üye olmanız
          gerekmez.
        </li>
        <li>
          Ödeme sayfasında teslimat bilgilerinizi yazar, ödeme yönteminizi seçersiniz. Siparişinizin
          özeti ve ödeyeceğiniz toplam tutar aynı sayfada görünür.
        </li>
        <li>
          <Link prefetch={false} href={SOZLESME_YOLLARI.onBilgilendirme}>Ön bilgilendirme formunu</Link> ve{' '}
          <Link prefetch={false} href={SOZLESME_YOLLARI.mesafeliSatis}>mesafeli satış sözleşmesini</Link>{' '}
          inceleyip onaylarsınız; ardından siparişi verirsiniz.
        </li>
        <li>
          Kartla ödemede bankanızın 3D Secure onayıyla, havale/EFT ile ödemede tutar hesabımıza
          ulaşınca siparişiniz kesinleşir.
        </li>
      </ol>

      <h2>Siparişin onaylanması</h2>
      <p>
        Siparişinizi aldığımızı ekranda ve e-postayla hemen bildiririz. Sipariş numaranız ve e-posta
        adresinizle siparişinizi <Link prefetch={false} href="/kargo-takip">kargo takip sayfasından</Link>{' '}
        izleyebilirsiniz.
      </p>

      <h2>Yazdığınız bilgileri düzeltme</h2>
      <p>
        Siparişi vermeden önce sepetinizi ve yazdığınız bütün bilgileri değiştirebilirsiniz. Siparişten
        sonra fark ettiğiniz bir hatayı, siparişiniz kargoya verilmeden {ORG_EMAIL} adresine ya da{' '}
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
          WhatsApp hattımıza
        </a>{' '}
        sipariş numaranızla yazarsanız düzeltiriz.
      </p>

      <h2>Sözleşmenin saklanması</h2>
      <p>
        Onayladığınız sözleşmenin sürümü siparişinizle birlikte elektronik ortamda saklanır; sipariş
        kayıtları yasa gereği 10 yıl tutulur. Metnin değişmeyen kopyasına sipariş onay e-postanızdaki
        bağlantıdan her zaman ulaşabilir, dilediğinizde bizden yeniden isteyebilirsiniz.
      </p>

      <h2>Kişisel verileriniz</h2>
      <p>
        Bilgileriniz siparişinizin hazırlanması ve teslimi için işlenir. Ayrıntılar{' '}
        <Link prefetch={false} href="/kvkk">KVKK Aydınlatma Metni</Link> ve{' '}
        <Link prefetch={false} href="/gizlilik-politikasi">Gizlilik Politikası</Link> sayfalarındadır.
      </p>

      <h2>Uyuşmazlık çözümü</h2>
      <p>
        Önce bize yazmanızı rica ederiz. Anlaşamazsak tüketici hakem heyetine ve tüketici mahkemesine
        başvurabilirsiniz; parasal sınır ve başvuru yolu{' '}
        <Link prefetch={false} href={SOZLESME_YOLLARI.kargoVeIade}>kargo ve iade sayfamızda</Link> yazar.
      </p>
    </LegalPageLayout>
  )
}
