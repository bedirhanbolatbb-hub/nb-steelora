import type { Metadata } from 'next'
import { sayfaUstVerisi } from '@/lib/seo'
import LegalPageLayout from '@/components/store/LegalPageLayout'
import { kunyeGetir, kunyeHtml } from '@/lib/legal/veriSorumlusu'
import { HAKLAR_HTML, YURTDISI_HTML, basvuruHtml } from '@/lib/legal/metinler'
import { hesapSilmeMetniGetir } from '@/lib/legal/hesapSilmeMetni'
import { createServiceClient } from '@/lib/supabase/service'
import { KVKK_SURUMU, surumBloguHtml } from '@/lib/legal/surum'

export const metadata: Metadata = sayfaUstVerisi({
  baslik: 'KVKK Aydınlatma Metni',
  aciklama: '6698 sayılı Kanun kapsamında kişisel verilerin hangi amaçla işlendiği, kimlere aktarıldığı, saklama süreleri ve veri sahibinin başvuru yolları.',
  yol: '/kvkk',
})
export const revalidate = 86400

/**
 * KVKK Aydınlatma Metni (Faz 12 hukuki tamamlama).
 * Eklenenler: veri sorumlusu künyesi (site_content'ten), yurt dışına aktarım
 * (m.9), m.11 haklarının tamamı, Tebliğ'e uygun başvuru kanalları, site içi
 * ölçüm paragrafı. Metin taslaktır; avukat onayı ayrı yürüyor.
 */
export default async function KvkkPage() {
  const supabase = createServiceClient()
  const [kunye, hesapSilmeBlok, surumSatiri] = await Promise.all([
    kunyeGetir(),
    hesapSilmeMetniGetir(),
    // Faz 26: sürüm ve yürürlük tarihi bu sayfada HİÇ yoktu. Panelden
    // düzenlenebilir; boşsa koddaki değerler basılır.
    supabase
      .from('site_content')
      .select('key, value')
      .in('key', ['kvkk_surum', 'kvkk_yururluk'])
      .then(({ data }) => Object.fromEntries((data || []).map((r: any) => [r.key, (r.value || '').trim()]))),
  ])

  // Künye panelden doldurulmadıysa mevcut asgari bilgiyle basılır — sayfa
  // hiçbir koşulda "veri sorumlusu" başlığı olmadan yayına çıkmaz.
  const kunyeBlok =
    kunyeHtml(kunye) ||
    `<h2>Veri Sorumlusu</h2>
<p>NB Steelora<br>Mezitli / Mersin / Türkiye<br>E-posta: info@nbsteelora.com</p>`

  const govde = [
    `<p>
6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") kapsamında, kişisel verilerinizin
veri sorumlusu sıfatıyla tarafımızca işlenmesine ilişkin sizleri bilgilendirmek isteriz.
</p>`,
    kunyeBlok,
    `<h2>İşlenen Kişisel Veriler</h2>
<ul>
<li><strong>Kimlik:</strong> Ad, soyad. <strong>T.C. kimlik numarası talep edilmez.</strong></li>
<li><strong>Fatura (yalnız kurumsal fatura isteyen müşterilerde):</strong> Firma unvanı, vergi dairesi, vergi kimlik numarası</li>
<li><strong>İletişim:</strong> E-posta adresi, telefon numarası, teslimat adresi</li>
<li><strong>Müşteri işlem:</strong> Sipariş geçmişi, sepet içeriği, ödeme durumu (kartla ödemede ödeme kuruluşundan dönen sonuç, onay kodu ve maskelenmiş kart numarası), kargo takip bilgisi, ürün yorumları</li>
<li><strong>İşlem güvenliği:</strong> Bağlantı kayıtları, tarayıcı ve cihaz bilgisi</li>
<li><strong>Pazarlama:</strong> Bülten aboneliği (yalnız kendiniz kaydolduysanız)</li>
<li><strong>Google ile giriş (yalnız bu yolu seçerseniz):</strong> Google hesabınızdaki ad soyad, e-posta adresi ve profil fotoğrafı bağlantısı. Google şifreniz tarafımıza iletilmez ve saklanmaz.</li>
<li><strong>Üyelik hareketleri (yalnız çerez tercihlerinde gelişmiş analitiğe izin verdiyseniz):</strong> Üyeyseniz ve giriş yapmışsanız; hangi ürünleri görüntülediğiniz, favorilediğiniz, sepete eklediğiniz ve site içi arama sorgularınız</li>
</ul>
<p>
Kartla ödeme seçeneği sunulduğunda kart bilgileriniz, elektronik para kuruluşu Aköde Elektronik
Para ve Ödeme Hizmetleri A.Ş.'nin (Tosla) güvenli ödeme sayfasında girilir; kart numaranızın
tamamı ve güvenlik kodunuz <strong>tarafımıza ulaşmaz ve saklanmaz</strong>. Bu kuruluştan
yalnız ödemenin sonucu, onay kodu ve kartınızın maskelenmiş numarası (numaranın tamamı değil)
alınır; bunlar ödemenin doğrulanması ve olası iade ile itirazların yürütülmesi için siparişinizle
birlikte saklanır.
</p>
<p>
Havale/EFT ile ödemede kart bilgisi istenmez. Gönderdiğiniz ödemede gönderen adı ve hesap
bilgisi bankanın hesap hareketinde görünür; bu bilgi yalnız ödemenin siparişle eşleştirilmesi
ve olası iadenin aynı hesaba yapılması için kullanılır.
</p>`,
    `<h2>Verilerin Toplanma Yöntemi</h2>
<p>
Verileriniz; sipariş, üyelik, iletişim, iade ve değerlendirme formlarını doldurduğunuzda, bize
e-posta ya da WhatsApp ile yazdığınızda ve siteyi kullanırken oluşan sunucu kayıtlarıyla, tamamen
ya da kısmen otomatik yollarla toplanır.
</p>`,
    `<h2>İşleme Amaçları ve Hukuki Sebepler</h2>
<ul>
<li><strong>Siparişin alınması, ödemenin yürütülmesi ve teslimat:</strong> Sözleşmenin kurulması ve ifası (m.5/2-c).</li>
<li><strong>Üyelik hesabının açılması ve girişin sağlanması (Google ile giriş dahil):</strong> Sözleşmenin kurulması ve ifası (m.5/2-c).</li>
<li><strong>Fatura, muhasebe ve yasal kayıtlar:</strong> Hukuki yükümlülüğün yerine getirilmesi (m.5/2-ç).</li>
<li><strong>Kurumsal fatura bilgileri (firma unvanı, vergi dairesi, vergi numarası):</strong> Yalnız kurumsal fatura talep eden müşterilerde, faturanın düzenlenmesi amacıyla; hukuki yükümlülüğün yerine getirilmesi (m.5/2-ç). Bu bilgiler yalnız fatura için kullanılır, pazarlama amacıyla işlenmez.</li>
<li><strong>Müşteri destek talepleri ve iade/değişim süreçleri:</strong> Sözleşmenin ifası ve meşru menfaat (m.5/2-c, m.5/2-f).</li>
<li><strong>Site güvenliği ve kötüye kullanımın önlenmesi:</strong> Meşru menfaat (m.5/2-f).</li>
<li><strong>Bülten ve tanıtım iletileri:</strong> Açık rıza (m.5/1).</li>
<li><strong>Gelişmiş site içi ölçüm (kalıcı ziyaretçi numarası):</strong> Açık rıza (m.5/1).</li>
<li><strong>Üyelerin site içi hareketlerinin üyelik hesabıyla ilişkilendirilmesi:</strong> Hizmetin iyileştirilmesi, ürün ve koleksiyon kararlarının verilerle alınması amacıyla açık rıza (m.5/1); çerez tercihlerinde gelişmiş analitiğe izin vermediyseniz yapılmaz.</li>
</ul>`,
    `<h2>Site İçi Ölçüm</h2>
<p>
Sitemizde üçüncü taraf analitik hizmeti (ör. reklam ağları, harici izleyiciler)
<strong>kullanılmamaktadır</strong>. Sayfa görüntülemelerini kendi sunucumuzda sayarız; bu temel
sayımda tarayıcınıza çerez yazılmaz, IP adresiniz saklanmaz ve kimliğinizi belirlemeye yarayan
bir kayıt tutulmaz. Tekrar gelen ziyaretçileri tanıyabilmemizi sağlayan kalıcı ziyaretçi numarası
yalnızca açık rızanızla oluşturulur ve rızanızı geri aldığınızda silinir.
</p>
<p>
<strong>Üyeler için:</strong> Üye girişi yaptıysanız ve çerez tercihlerinde gelişmiş analitiğe
izin verdiyseniz, yukarıda sayılan site içi hareketleriniz (görüntülediğiniz ve favorilediğiniz
ürünler, sepet hareketleri, arama sorguları) üyelik hesabınızla ilişkilendirilerek kaydedilir.
İzin vermediyseniz hesabınıza hareket kaydı düşülmez. Bu kayıtlar <strong>13 ay</strong> saklanır ve süre
sonunda otomatik olarak silinir. <strong>Hesabınızı sildiğinizde bu kayıtlar da silinir.</strong>
Dilediğiniz zaman bize yazarak, hesabınızı silmeden yalnızca bu hareket kayıtlarının silinmesini
de isteyebilirsiniz. Bu ilişkilendirme reklam amacıyla kullanılmaz ve üçüncü taraflarla
paylaşılmaz. Ayrıntılar için
<a href="/cerez-politikasi">Çerez Politikası</a> sayfamıza bakabilirsiniz.
</p>`,
    `<h2>Kişisel Verilerin Aktarıldığı Taraflar</h2>
<ul>
<li><strong>Aköde Elektronik Para ve Ödeme Hizmetleri A.Ş. (Tosla):</strong> Kartla ödeme seçeneği sunulduğunda kartla ödemenin alınması, doğrulanması ve olası iadenin yapılması; tarafımızdan yalnız sipariş numarası ve tutar iletilir (yurt içi).</li>
<li><strong>Bankalar:</strong> Havale/EFT ödemesinin alınması ve olası iadenin yapılması (yurt içi).</li>
<li><strong>Kargonomi (kargo yönetim yazılımı) ve anlaşmalı kargo firmaları:</strong> Gönderinin açılması, takibi ve teslim edilmesi; yalnız ad, adres ve telefon bilgisi (yurt içi).</li>
<li><strong>Barındırma, veritabanı, e-posta ve hata izleme hizmet sağlayıcıları:</strong> Sitenin ve bildirim e-postalarının çalışabilmesi (aşağıdaki bölüme bakınız).</li>
<li><strong>Google:</strong> Yalnız Google ile girişi seçerseniz, girişte kimliğinizin doğrulanması (aşağıdaki bölüme bakınız).</li>
<li><strong>Yetkili kamu kurum ve kuruluşları:</strong> Mevzuattan doğan talep hâlinde.</li>
</ul>`,
    YURTDISI_HTML,
    `<h2>Saklama Süreleri</h2>
<p>
Kişisel verileriniz, işlenme amacının gerektirdiği süre boyunca ve ilgili mevzuatın öngördüğü
zamanaşımı süreleri kadar saklanır. Sipariş ve fatura kayıtları Türk Ticaret Kanunu ile Vergi Usul
Kanunu uyarınca <strong>10 yıl</strong>; site içi ölçüm kayıtları <strong>13 ay</strong>; çerez
tercihi (rıza) kayıtları rızanın geri alınmasından itibaren <strong>10 yıl</strong> süreyle tutulur.
Süre sonunda verileriniz silinir, yok edilir veya anonim hâle getirilir. Silinen kayıtların
haftalık yedeklerdeki kopyaları en geç <strong>8 hafta</strong> içinde kendiliğinden silinir.
</p>`,
    HAKLAR_HTML,
    hesapSilmeBlok,
    basvuruHtml(kunye.eposta, kunye.kep, kunye.adres),
    surumBloguHtml(
      KVKK_SURUMU,
      { surum: surumSatiri.kvkk_surum, yururluk: surumSatiri.kvkk_yururluk },
      'Metin güncellendiğinde bu tarih değişir; hangi sürüme tabi olduğunuzu buradan görebilirsiniz.'
    ),
  ].join('\n')

  return (
    <LegalPageLayout eyebrow="Hukuk" title="KVKK Aydınlatma Metni" path="/kvkk" aciklama="6698 sayılı Kanun kapsamında kişisel verilerin hangi amaçla işlendiği, kimlere aktarıldığı, saklama süreleri ve veri sahibinin başvuru yolları.">
      <div dangerouslySetInnerHTML={{ __html: govde }} />
    </LegalPageLayout>
  )
}
