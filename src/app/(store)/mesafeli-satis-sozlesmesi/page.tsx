import type { Metadata } from 'next'
import LegalPageLayout from '@/components/store/LegalPageLayout'
import Link from 'next/link'
import {
  GERI_GONDERME_GUN,
  GERI_ODEME_GUN,
  HAKEM_HEYETI_SINIRI_TL,
  HAKEM_HEYETI_YILI,
  SOZLESME_KOPYASI,
  SOZLESME_YOLLARI,
} from '@/lib/legal/sozlesme'
import { ORG_EMAIL, sayfaUstVerisi } from '@/lib/seo'
import { HAZIRLIK_LABEL, TASIMA_LABEL } from '@/lib/shipping'
import { IADE_TASIYICI_LISTESI } from '@/lib/shipping/firmalar'
import SaticiKunyesi from '@/components/store/SaticiKunyesi'
import { kunyeGetir } from '@/lib/legal/veriSorumlusu'
import { createServiceClient } from '@/lib/supabase/service'
import { MESAFELI_SURUMU, surumBloguHtml } from '@/lib/legal/surum'

export const metadata: Metadata = sayfaUstVerisi({
  baslik: 'Mesafeli Satış Sözleşmesi',
  aciklama: 'Satıcı ve alıcı bilgileri, sipariş konusu, ödeme, teslimat ve cayma hakkı koşullarını içeren mesafeli satış sözleşmesi.',
  yol: '/mesafeli-satis-sozlesmesi',
})
export const revalidate = 86400

export default async function MesafeliSatisSozlesmesiPage() {
  // Satıcı bilgileri tek kaynaktan (panel → Site Metinleri künyesi).
  const supabase = createServiceClient()
  const [kunye, surumSatiri] = await Promise.all([
    kunyeGetir(),
    // Faz 26: sürüm ve yürürlük tarihi bu sayfada HİÇ yoktu. Müşterinin
    // onayladığı sözleşmenin hangi sürüm olduğu siparişe yazılıyor ama
    // sayfada görünmüyordu.
    supabase
      .from('site_content')
      .select('key, value')
      .in('key', ['mesafeli_surum', 'mesafeli_yururluk'])
      .then(({ data }) => Object.fromEntries((data || []).map((r: any) => [r.key, (r.value || '').trim()]))),
  ])
  return (
    <LegalPageLayout eyebrow="Hukuk" title="Mesafeli Satış Sözleşmesi" path="/mesafeli-satis-sozlesmesi" aciklama="Satıcı ve alıcı bilgileri, sipariş konusu, ödeme, teslimat ve cayma hakkı koşullarını içeren mesafeli satış sözleşmesi.">
      <h2>1. Taraflar</h2>
      <p><strong>SATICI:</strong></p>
      <SaticiKunyesi kunye={kunye} baslikYok />
      <p>
        <strong>ALICI:</strong><br />
        Sipariş sırasında beyan edilen ad, soyad, adres, e-posta ve telefon bilgileri geçerlidir.
      </p>

      <h2>2. Sözleşmenin Konusu</h2>
      <p>
        İşbu sözleşme, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler
        Yönetmeliği hükümleri uyarınca, ALICI'nın SATICI'ya ait www.nbsteelora.com internet
        sitesinden elektronik ortamda sipariş verdiği ürünlerin satışı ve teslimi ile ilgili
        tarafların hak ve yükümlülüklerini düzenler.
      </p>

      <h2>3. Ürün Bilgileri</h2>
      <p>
        Satışa konu ürünlerin cinsi, miktarı, fiyatı ve temel nitelikleri sipariş onay
        sayfasında ve e-posta ile gönderilen sipariş özetinde belirtilmiştir. Fotoğraflar
        satılan ürünü gösterir; ekran farklılıklarından kaynaklanan küçük renk ve boyut
        sapmaları olabilir. Yapay zekâ ile üretilen görseller, görselin üzerinde ayrıca
        belirtilir.
      </p>

      <h2>4. Fiyat ve Ödeme</h2>
      {/* 12 Kas 2026 · ESASA İLİŞKİN: kartla ödeme (Tosla) eklendi. Metin, kart
          seçeneği açık da kapalı da olsa doğru kalacak biçimde yazıldı. */}
      <p>
        Tüm fiyatlar Türk Lirası (TRY) cinsindendir ve KDV dahildir. Ödeme, ödeme adımında
        ALICI&apos;ya sunulan yöntemlerden biriyle yapılır; yalnız belirli bir ödeme yöntemine
        tanınan indirim, o yöntem seçildiğinde uygulanır.
      </p>
      <ul>
        <li>
          <strong>Kredi veya banka kartı:</strong> Bu yöntem sunulduğunda ödeme, elektronik para
          kuruluşu Aköde Elektronik Para ve Ödeme Hizmetleri A.Ş.&apos;nin (Tosla) güvenli ödeme
          sayfasında, 3D Secure doğrulamasıyla ve tek çekim olarak alınır; kart numarasının
          tamamı ve güvenlik kodu SATICI&apos;ya iletilmez. Sipariş, ödeme onaylandığında kesinleşir.
        </li>
        <li>
          <strong>Havale/EFT:</strong> Ödeme, sipariş onayından sonra ALICI&apos;ya ekranda ve
          e-postayla bildirilen SATICI hesabına yapılır; sipariş, ödeme SATICI hesabına
          ulaştığında onaylanır. Ödemesi iki gün içinde ulaşmayan siparişi SATICI iptal edebilir.
        </li>
      </ul>
      {/* 22 Ara 2026 · ESASA İLİŞKİN: "sipariş onaylanmadan önce fiyat değişikliği yapma
          hakkı" cümlesi kalktı. Havalede sipariş para ulaşınca onaylandığı için, para
          yoldayken fiyat artırılabilir anlamı çıkıyordu (haksız şart). */}
      <p>
        Sipariş verildiği anda ekranda gösterilen toplam tutar geçerlidir; SATICI, verilmiş
        siparişin fiyatını değiştirmez.
      </p>

      <h2>5. Teslimat</h2>
      <ul>
        {/* "Sipariş onayından itibaren 1-5 iş günü" 1–5'i TOPLAM gibi sunuyordu;
            oysa 1–5 taşıyıcının süresidir ve hazırlığın ARDINDAN başlar. Aynı
            listede "kargoya verme 1-2 iş günü" yazdığı için metin kendi içinde
            de çelişiyordu. Sayılar değişmedi, sıra netleşti (Faz 11F kapanış). */}
        <li>Kargoya verme (hazırlık): Ödeme onayından sonra {HAZIRLIK_LABEL} içinde</li>
        <li>
          Kargo taşıma süresi: Kargoya verildikten sonra {TASIMA_LABEL} (kargo firmasının
          teslim süresine bağlıdır)
        </li>
        <li>Tüm siparişlerde kargo ücreti SATICI tarafından karşılanır; ALICI'dan kargo bedeli tahsil edilmez</li>
        <li>Teslimat, ALICI'nın sipariş sırasında belirttiği adrese yapılır</li>
        <li>Kargo takip numarası e-posta ile bildirilir</li>
      </ul>

      <h2>6. Cayma Hakkı</h2>
      <p>
        ALICI, ürünü teslim aldığı tarihten itibaren 14 (on dört) gün içinde herhangi bir
        gerekçe göstermeksizin ve cezai şart ödemeksizin cayma hakkını kullanabilir.
      </p>
      <p>Cayma hakkının kullanılmasına ilişkin esaslar:</p>
      <ul>
        <li>
          ALICI, üye olmadan{' '}
          <Link prefetch={false} href="/kargo-takip">kargo takip sayfasından</Link> (sipariş numarası ve
          e-posta adresiyle) ya da üyeyse Hesabım → Siparişlerim ekranından iade talebi
          oluşturabilir,{' '}
          <Link prefetch={false} href={SOZLESME_YOLLARI.caymaFormu}>örnek cayma formunu</Link> gönderebilir
          ya da açık bir cayma beyanını {ORG_EMAIL} adresine iletebilir. Form kullanmak
          zorunlu değildir; talep SATICI'ya ulaştığında derhâl teyit bildirimi gönderilir.
        </li>
        <li>
          ALICI, cayma bildirimini yönelttiği tarihten itibaren {GERI_GONDERME_GUN} gün
          içinde ürünü SATICI'ya geri gönderir (Yönetmelik m.13/1).
        </li>
        <li>
          <strong>İade kargo ücreti SATICI'ya aittir.</strong> İade gönderisi için{' '}
          {IADE_TASIYICI_LISTESI} kullanılır; hangisinin kullanılacağı ve iade kodu, talep
          onaylandığında e-posta ile bildirilir. ALICI'nın bulunduğu yerde bu firmanın şubesi
          yoksa ürün, ek ücret alınmadan adresinden aldırılır.
        </li>
        <li>
          ALICI, ürünü işleyişine, teknik özelliklerine ve kullanım talimatlarına uygun
          biçimde incelemesinden doğan değişikliklerden sorumlu değildir (m.13/2);
          ambalajın açılmış olması tek başına cayma hakkını ortadan kaldırmaz.
        </li>
        <li>
          Ürünün, iade için belirtilen taşıyıcıya teslim edildiği tarihten itibaren en geç{' '}
          {GERI_ODEME_GUN} gün içinde, varsa teslimat masrafları dâhil tahsil edilen tüm
          ödemeler, ALICI'nın kullandığı ödeme aracına uygun şekilde ve tek seferde iade
          edilir (m.12/1).
        </li>
      </ul>

      <h2>7. Cayma Hakkının Kullanılamayacağı Haller</h2>
      {/* 25 Kas 2026 (BB kararı): m.15/1(ç) bendi — küpe/piercing — metinden
          çıkarıldı; mühür kullanılmıyor, bu ürünler de iade edilir. Esasa ilişkin
          değişiklik: SOZLESME_SURUMU yükseltildi (lib/legal/sozlesme.ts). */}
      <p>SATICI, Yönetmelik m.15 kapsamındaki istisnalardan yalnızca aşağıdakini uygular:</p>
      <ul>
        <li>
          <strong>m.15/1(b)</strong> — ALICI'nın istekleri veya kişisel ihtiyaçları
          doğrultusunda hazırlanan ürünler (isim/harf/tarih yazdırılan ya da özel ölçüye
          göre üretilen ürünler; hazır harf kolye ve küpeler bu gruba girmez).
        </li>
      </ul>
      <p>
        Küpe ve piercing dâhil diğer tüm ürünlerde ambalajın açılmış olması cayma hakkını
        ortadan kaldırmaz.
      </p>

      <h2>8. Genel Hükümler</h2>
      <p>
        İşbu sözleşmeden doğan uyuşmazlıklarda ALICI, değeri{' '}
        {HAKEM_HEYETI_SINIRI_TL.toLocaleString('tr-TR')} TL'nin altındaki uyuşmazlıklar
        için <strong>kendi yerleşim yerinin bulunduğu veya işlemin yapıldığı yerdeki</strong>{' '}
        İl veya İlçe Tüketici Hakem Heyetine başvurabilir ({HAKEM_HEYETI_YILI} yılı parasal
        sınırı; her yıl yeniden değerleme oranında artar). Bu tutarın üzerindeki
        uyuşmazlıklarda 6502 sayılı Kanun m.73/A uyarınca dava açılmadan önce arabulucuya
        başvurulması dava şartıdır; ardından Tüketici Mahkemesine başvurulabilir. ALICI'nın
        tüketici sıfatından doğan yetkili merci seçme hakkı bu sözleşmeyle sınırlandırılamaz.
      </p>
      <p>
        İşbu sözleşme, ALICI tarafından elektronik ortamda onaylandığı tarihte yürürlüğe girer.
      </p>

      <div
        dangerouslySetInnerHTML={{
          __html: surumBloguHtml(
            MESAFELI_SURUMU,
            { surum: surumSatiri.mesafeli_surum, yururluk: surumSatiri.mesafeli_yururluk },
            `Siparişinizi onayladığınız anda geçerli olan sözleşme sürümü siparişinize kaydedilir. Bu sürümün <a href="${SOZLESME_KOPYASI}">değişmeyen kopyasını</a> dilediğiniz zaman açabilirsiniz.`
          ),
        }}
      />
    </LegalPageLayout>
  )
}
