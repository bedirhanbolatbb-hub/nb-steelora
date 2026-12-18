import type { Metadata } from 'next'
import { sayfaUstVerisi } from '@/lib/seo'
import LegalPageLayout from '@/components/store/LegalPageLayout'

export const metadata: Metadata = sayfaUstVerisi({
  baslik: 'Gizlilik Politikası',
  aciklama: 'nbsteelora.com üzerinden toplanan kişisel bilgilerin nasıl toplandığı, ne için kullanıldığı ve nasıl korunduğu.',
  yol: '/gizlilik-politikasi',
})

export default function GizlilikPolitikasiPage() {
  return (
    <LegalPageLayout eyebrow="Hukuk" title="Gizlilik Politikası" path="/gizlilik-politikasi" aciklama="nbsteelora.com üzerinden toplanan kişisel bilgilerin nasıl toplandığı, ne için kullanıldığı ve nasıl korunduğu.">
      <h2>1. Giriş</h2>
      <p>
        NB Steelora olarak müşterilerimizin gizliliğine büyük önem veriyoruz. Bu politika,
        www.nbsteelora.com üzerinden toplanan kişisel bilgilerin nasıl toplandığını, kullanıldığını
        ve korunduğunu açıklar.
      </p>

      <h2>2. Toplanan Bilgiler</h2>
      <p><strong>Sipariş sırasında:</strong></p>
      <ul>
        <li>Ad, soyad</li>
        <li>E-posta adresi</li>
        <li>Telefon numarası</li>
        <li>Teslimat adresi</li>
      </ul>
      <p><strong>Teknik bilgiler:</strong></p>
      <ul>
        <li>IP adresi</li>
        <li>Tarayıcı türü ve sürümü</li>
        <li>Ziyaret edilen sayfalar ve süresi</li>
        <li>Çerez verileri</li>
      </ul>

      <h2>3. Bilgilerin Kullanım Amacı</h2>
      <p>Toplanan bilgiler yalnızca aşağıdaki amaçlarla kullanılır:</p>
      <ul>
        <li>Siparişlerin işlenmesi ve teslimatı</li>
        <li>Müşteri destek taleplerinin yanıtlanması</li>
        <li>Sipariş durumu bildirimleri</li>
        <li>Yasal yükümlülüklerin yerine getirilmesi</li>
      </ul>
      <p>
        Kişisel bilgileriniz pazarlama amacıyla üçüncü taraflarla paylaşılmaz veya satılmaz.
      </p>

      <h2>4. Güvenlik</h2>
      <p>Verilerinizin güvenliği için aşağıdaki önlemleri alıyoruz:</p>
      <ul>
        <li><strong>SSL Sertifikası:</strong> Tüm veri iletişimi 256-bit SSL ile şifrelenir</li>
        <li><strong>Kart bilgileri sitemize girilmez:</strong> Kartla ödeme seçeneği sunulduğunda kart bilgilerinizi Tosla&apos;nın güvenli ödeme sayfasında, 3D Secure ile girersiniz; kart numaranızın tamamı ve güvenlik kodunuz bize ulaşmaz ve saklanmaz. Havale/EFT ile ödemede kart bilgisi istenmez</li>
      </ul>

      <h2>5. Üçüncü Taraf Hizmetler</h2>
      <p>Hizmetlerimizi sunmak için aşağıdaki üçüncü taraf sağlayıcılarla çalışıyoruz:</p>
      <ul>
        <li><strong>Aköde Elektronik Para ve Ödeme Hizmetleri A.Ş. (Tosla):</strong> Kartla ödemelerin alınması (bu yöntem sunulduğunda)</li>
        <li><strong>Bankalar:</strong> Havale/EFT ödemeleri</li>
        <li><strong>Kargo firmaları:</strong> Teslimat hizmetleri</li>
        <li><strong>Supabase:</strong> Veri depolama altyapısı</li>
        <li><strong>Google:</strong> Yalnız &quot;Google ile devam edin&quot; seçeneğini kullanırsanız kimliğinizin doğrulanması; Google&apos;dan adınız, e-posta adresiniz ve profil fotoğrafı bağlantınız alınır, şifreniz bize ulaşmaz</li>
      </ul>

      <h2>6. İletişim</h2>
      <p>
        Gizlilik politikamız hakkında sorularınız için <strong>info@nbsteelora.com</strong> adresinden
        bize ulaşabilirsiniz.
      </p>

      <p>
        <em>Son güncelleme: Aralık 2026</em>
      </p>
    </LegalPageLayout>
  )
}
