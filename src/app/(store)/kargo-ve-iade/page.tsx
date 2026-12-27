import type { Metadata } from 'next'
import Link from 'next/link'
import LegalPageLayout from '@/components/store/LegalPageLayout'
import { getSiteContent } from '@/lib/supabase/content'
import { AYIP_ISPAT_AY, AYIP_ZAMANASIMI_YIL, AZAMI_TESLIM_GUN, BANKA_YANSIMA_LABEL, CAYMA_SURESI_GUN, GERI_GONDERME_GUN, GERI_ODEME_GUN, HAKEM_HEYETI_SINIRI_TL, HAKEM_HEYETI_YILI, ONARIM_DEGISIM_IS_GUNU, SOZLESME_YOLLARI } from '@/lib/legal/sozlesme'
import { RENK_GARANTISI_ANAHTARI, RENK_GARANTISI_AY, RENK_GARANTISI_SATIRI, renkGarantisiKodlari, renkGarantisiMaddeleri } from '@/lib/legal/renkGarantisi'
import { FREE_SHIPPING_LABEL, HAZIRLIK_LABEL, TASIMA_LABEL, TESLIM_CUMLESI } from '@/lib/shipping'
import { IADE_TASIYICI_LISTESI } from '@/lib/shipping/firmalar'
import { ORG_EMAIL, sayfaUstVerisi } from '@/lib/seo'
import { WHATSAPP_URL } from '@/lib/contact'

export const metadata: Metadata = sayfaUstVerisi({
  baslik: 'Kargo, İade ve Değişim',
  aciklama: 'Ücretsiz kargo, hazırlık ve taşıma süreleri, 14 gün cayma (iade) hakkı, iade ve değişim adımları.',
  yol: '/kargo-ve-iade',
})
export const revalidate = 86400

/**
 * Kargo ve iade sayfası — Faz 20'de yeniden yazıldı.
 *
 * Eski metin üç yerde mevzuata aykırıydı: (1) "İade kargo ücreti alıcıya
 * aittir" — yönetmelikte tüketiciye iade masrafı yükleyen hüküm YOK ve bu
 * cümle kendi ön bilgilendirme formumuzla da çelişiyordu; (2) "5-10 iş günü
 * içinde ödeme iadesi" — yasal sayaç farklı ve üst sınır 14 gün; (3) "48 saat
 * içinde bildirin" — 6502'de ayıp ihbarı için hak düşürücü süre yok, böyle bir
 * süre dayatmak haksız şart.
 *
 * Süreler lib/legal/sozlesme.ts'ten gelir; sayfada elle sayı yazılmaz.
 *
 * TASLAKTIR: avukat onayı alınmadan nihai sayılmamalıdır.
 */
export default async function KargoVeIadePage() {
  const icerik = await getSiteContent()
  const yanitSuresi = (icerik.yanit_suresi_taahhudu ?? '').trim()
  const garantiVar = renkGarantisiKodlari(icerik[RENK_GARANTISI_ANAHTARI]).size > 0
  // Garanti verenin adı ve iletişimi metinde yazmak zorunda (6502 m.57/3).
  const garantiVeren = ['unvan', 'adres', 'telefon'].map((k) => (icerik[`veri_sorumlusu_${k}`] ?? '').trim()).filter(Boolean)
  const iadeFirmasi = (icerik.iade_kargo_firmasi ?? '').trim()

  return (
    <LegalPageLayout eyebrow="Yardım" title="Kargo, İade ve Değişim" path="/kargo-ve-iade" aciklama="Ücretsiz kargo, hazırlık ve taşıma süreleri, 14 gün cayma (iade) hakkı, iade ve değişim adımları.">
      <h2>Kargo</h2>

      {/* İki süre ART ARDA işler; tek bir toplam gibi okunmasın diye tablodan
          önce açıkça yazılır (Faz 11F kapanış — yeni vaat değil, netleşme). */}
      <p>
        <strong>{TESLIM_CUMLESI}</strong> Bu iki süre birbirini izler.
      </p>

      {/* 24 Kas 2026 tasarım denetimi: üç sütunlu tablo 390 px'te ekrandan
          taşıyor, üçüncü sütun kesiliyordu. Telefonda satır = ad + değer,
          altında not; geniş ekranda üç sütun. */}
      <dl className="not-prose my-6 divide-y divide-line border-y border-line font-body">
        {[
          ['Kargo ücreti', <strong key="k">{FREE_SHIPPING_LABEL}</strong>, 'Alt sınır yoktur.'],
          ['Hazırlık süresi', HAZIRLIK_LABEL, 'Ödeme onayından sonra kargoya verilir.'],
          [
            'Kargo taşıma süresi',
            TASIMA_LABEL,
            'Kargoya verildikten sonra başlar, hazırlık süresine eklenir.',
          ],
          ['Yasal azami süre', `${AZAMI_TESLIM_GUN} gün`, 'Aşılırsa sözleşmeyi feshedebilirsiniz.'],
          ['Takip', 'E-posta ile', 'Takip numarası hazır olunca gönderilir.'],
        ].map(([ad, deger, not]) => (
          <div
            key={String(ad)}
            className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 py-3 sm:grid-cols-[180px_220px_minmax(0,1fr)] sm:gap-x-6"
          >
            <dt className="text-[14px] text-ink-soft">{ad}</dt>
            <dd className="text-right text-[14px] font-medium text-ink sm:text-left">{deger}</dd>
            <dd className="col-span-2 text-[13px] text-muted sm:col-span-1">{not}</dd>
          </div>
        ))}
      </dl>

      <p>
        Siparişinizi <Link prefetch={false} href="/kargo-takip">kargo takip sayfasından</Link> üye olmadan da
        izleyebilirsiniz. Ürünün stokta bulunmaması siparişinizin tek taraflı iptal edilmesi
        sonucunu doğurmaz; böyle bir durumda sizinle iletişime geçeriz.
      </p>

      {/* Sipariş iptali ayrı başlık: Tosla sanal POS şartı (iptal ve iade sayfasında
          sipariş iptali süreci net anlatılmalı, 13 Kas 2026). Teslimden önce cayma
          MSY m.9/2; iade süresi sozlesme.ts'ten. */}
      <h2>Sipariş İptali</h2>
      <p>
        Siparişinizi kargoya verilmeden önce iptal etmek isterseniz{' '}
        <Link prefetch={false} href="/kargo-takip">kargo takip sayfasında</Link> sipariş numaranız ve
        e-posta adresinizle sorgulayıp &quot;İptal talebi oluştur&quot; düğmesine basın; üyeyseniz
        Hesabım → Siparişlerim ekranını da kullanabilirsiniz. Dilerseniz {ORG_EMAIL} adresine ya da{' '}
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
          WhatsApp hattımıza
        </a>{' '}
        sipariş numaranızla yazmanız da yeterlidir; gerekçe göstermeniz gerekmez. Talebinizi
        aldığımızı size bildiririz ve siparişiniz kargoya verilmez. Ödeme yaptıysanız tahsil
        edilen tutarın tamamı, talebinizin bize ulaştığı tarihten itibaren en geç{' '}
        <strong>{GERI_ODEME_GUN} gün</strong> içinde ödeme yaptığınız yönteme tek seferde iade
        edilir. Siparişiniz kargoya verildiyse aşağıdaki cayma hakkı adımları geçerlidir.
      </p>

      <h2>Cayma Hakkı (14 Gün İçinde İade)</h2>
      <p>
        Ürünü teslim aldığınız günden itibaren <strong>{CAYMA_SURESI_GUN} gün</strong>{' '}
        içinde, hiçbir gerekçe göstermeden ve cezai şart ödemeden siparişinizden
        cayabilirsiniz.
      </p>
      <p>
        <strong>Nasıl yapılır?</strong> <Link prefetch={false} href="/kargo-takip">Kargo takip sayfasından</Link>{' '}
        sipariş numaranız ve e-posta adresinizle siparişinizi sorgulayın; teslim edilmiş
        siparişlerde &quot;İade talebi oluştur&quot; düğmesi orada çıkar. Üye olmanız
        gerekmez. Üyeyseniz Hesabım → Siparişlerim ekranından da oluşturabilirsiniz.
        Dilerseniz <Link prefetch={false} href={SOZLESME_YOLLARI.caymaFormu}>örnek cayma formunu</Link>{' '}
        gönderin ya da {ORG_EMAIL} adresine sipariş numaranızla bir e-posta yazın — form
        doldurmak zorunlu değildir. Talebiniz bize ulaştığında size derhâl teyit bildirimi
        gönderilir.
      </p>
      <p>
        <strong>Ürünü geri gönderme.</strong> Cayma bildiriminizi gönderdiğiniz tarihten
        itibaren <strong>{GERI_GONDERME_GUN} gün</strong> içinde ürünü bildirdiğimiz kargoya verin.
        Ürünü, işleyişini ve özelliklerini anlamak için makul ölçüde inceleyebilirsiniz;
        bu incelemeden doğan değişikliklerden sorumlu tutulmazsınız.{' '}
        <strong>Ambalajı açmanız cayma hakkınızı ortadan kaldırmaz.</strong>
      </p>
      <p>
        <strong>İade kargo ücreti tarafımıza aittir.</strong>{' '}
        {iadeFirmasi ? (
          <>İade gönderileriniz <strong>{iadeFirmasi}</strong> ile yapılır; kargo firmasını ve iade kodunu talebiniz onaylandığında e-posta ile bildiririz.</>
        ) : (
          <>İade gönderiniz için {IADE_TASIYICI_LISTESI} kullanılır; hangisiyle göndereceğinizi ve iade kodunu talebiniz onaylandığında e-posta ile bildiririz. Bulunduğunuz yerde şubesi yoksa ürünü ek ücret almadan adresinizden aldırırız.</>
        )}
      </p>
      <p>
        <strong>Geri ödeme.</strong> Ürünü iade kargosuna teslim ettiğiniz tarihten itibaren
        en geç <strong>{GERI_ODEME_GUN} gün</strong> içinde, varsa teslimat masrafları dâhil
        tahsil edilen tüm tutarı ödeme yaptığınız yönteme tek seferde iade ederiz. Kredi
        kartı ile ödediyseniz bankanız, kendisine ulaşan tutarı kullanılabilir limitinize
        tek seferde eklemekle yükümlüdür;{' '}
        <strong>kartınıza yansıması bankanıza bağlı olarak {BANKA_YANSIMA_LABEL} sürebilir</strong> ve
        bu süre bizim kontrolümüzde değildir. Havale/EFT ile ödediyseniz tutar, ödemeyi
        gönderdiğiniz hesaba havale ile iade edilir.
      </p>

      {/* 25 Kas 2026 (BB kararı): küpe/piercing istisnası kaldırıldı. Eski metin
          "koruyucu bant/mühürle gönderilir" diyordu; mühür hiç kullanılmadı,
          ürünler kapalı hediye kutusunda gidiyor. Ürün sayfalarındaki "14 gün
          içinde sebep göstermeden iade" vaadiyle de çelişiyordu. Tek istisna
          kişiye özel hazırlanan ürünler (MSY m.15/1-b); bu cümleler
          lib/legal/__testler__/iadeMetni.test.mts ile korunur. */}
      <h2>Cayma Hakkının Kullanılamadığı Ürünler</h2>
      <p>Cayma hakkı yalnızca bir durumda kullanılamaz:</p>
      <ul>
        <li>
          <strong>Kişiye özel hazırlanan ürünler</strong> — isim, harf veya tarih
          yazdırılan, ya da özel ölçüye göre üretilen ürünler.
        </li>
      </ul>
      <p>
        Harf kolye ve harf küpelerimiz hazır üründür, kişiye özel sayılmaz; iade
        edebilirsiniz. Küpe ve piercing dâhil diğer tüm ürünlerde ambalajı açmanız
        iade hakkınızı etkilemez.
      </p>

      <h2>Değişim</h2>
      <p>
        Beden ya da model değişimi istiyorsanız, cayma hakkınızı kullanıp iade oluşturmanız
        ve yeni ürünü ayrıca sipariş etmeniz en hızlı yoldur — böylece yeni ürün stoktan
        ayrılır ve beklemezsiniz. Değişimde de kargo ücreti tarafımıza aittir. Ayıplı bir
        ürün söz konusuysa aşağıdaki haklarınız geçerlidir.
      </p>

      <h2>Ayıplı, Hasarlı veya Yanlış Ürün</h2>
      <p>
        Kargo sürecinde hasar gören, eksik, kırık ya da siparişinizden farklı bir ürün
        ulaştıysa {ORG_EMAIL} adresine ürünün ve kargo paketinin fotoğraflarıyla birlikte
        yazın. <strong>Bildirim için tarafımızca dayatılan bir süre yoktur.</strong>
      </p>
      <p>
        6502 sayılı Kanun m.11 uyarınca şu haklardan <strong>dilediğinizi</strong>{' '}
        kullanabilirsiniz: sözleşmeden dönme (bedel iadesi), ayıp oranında bedelden indirim,
        ücretsiz onarım veya ayıpsız misli ile değiştirilme. Seçtiğiniz talebi yerine
        getirmekle yükümlüyüz; onarım ve değişim talepleri en geç{' '}
        <strong>{ONARIM_DEGISIM_IS_GUNU} iş günü</strong> içinde karşılanır. Tüm masraflar
        (kargo dâhil) bize aittir.
      </p>
      <p>
        Teslimden itibaren <strong>{AYIP_ISPAT_AY} ay</strong> içinde ortaya çıkan ayıpların
        teslim anında var olduğu kabul edilir; aksini ispat bize düşer. Ayıplı maldan
        sorumluluğumuz <strong>{AYIP_ZAMANASIMI_YIL} yıl</strong> sürer.
      </p>
      <p>
        <strong>Üretim toleransı ayıp değildir:</strong> bu ürün grubunda renk tonu,
        taş yerleşimi ve simetride ürünler arasında küçük farklılıklar olabilir. Kırık,
        eksik parça veya yanlış ürün gibi gerçek kusurlarda yukarıdaki haklarınız aynen
        saklıdır.
      </p>

      {garantiVar && (
        <>
          <h2 id="renk-garantisi" className="scroll-mt-24">
            Kararmaya Karşı {RENK_GARANTISI_AY} Ay Garanti
          </h2>
          <p>
            Sayfasında &quot;{RENK_GARANTISI_SATIRI}&quot; yazan gümüş renkli 316L çelik
            ürünlerde, bu siteden verilen siparişler için geçerlidir. Altın renkli ve siyah
            ürünler, kaplama pirinç ürünler ve sayfasında bu satır bulunmayan ürünler kapsamda
            değildir.
          </p>
          <ul>
            {renkGarantisiMaddeleri(ORG_EMAIL).map((m) => (
              <li key={m.ad}>
                <strong>{m.ad}:</strong> {m.metin}
              </li>
            ))}
            <li>
              <strong>Garanti veren:</strong> {[...garantiVeren, ORG_EMAIL].join(' · ')}
            </li>
          </ul>
          <p>Garanti şartları, kapsamdaki ürünün sipariş e-postasında da yazılı olarak gönderilir.</p>
        </>
      )}

      <h2>Uyuşmazlık Çözümü</h2>
      <p>
        Anlaşamazsak, değeri{' '}
        <strong>{HAKEM_HEYETI_SINIRI_TL.toLocaleString('tr-TR')} TL&apos;nin altındaki</strong>{' '}
        uyuşmazlıklarda <strong>yerleşim yerinizin</strong> veya işlemin yapıldığı yerin İl
        ya da İlçe <strong>Tüketici Hakem Heyetine</strong> başvurabilirsiniz
        ({HAKEM_HEYETI_YILI} yılı sınırı; her yıl güncellenir). Başvuru e-Devlet üzerinden{' '}
        <strong>TÜBİS</strong> ile ya da heyete şahsen/posta yoluyla yapılır. Bu tutarın
        üzerinde, dava açmadan önce <strong>arabulucuya</strong> başvurmanız dava şartıdır;
        ardından Tüketici Mahkemesine gidebilirsiniz.
      </p>

      <h2>İletişim</h2>
      <p>
        Kargo ve iade süreçleri için {ORG_EMAIL} adresinden ya da{' '}
        <Link prefetch={false} href="/iletisim">iletişim sayfamızdan</Link> bize ulaşabilirsiniz.
        {yanitSuresi ? ` Mesajlarınıza en geç ${yanitSuresi} içinde dönüyoruz.` : ''}
      </p>
      <p className="text-[12px]">
        Ayrıntılı yasal metinler:{' '}
        <Link prefetch={false} href={SOZLESME_YOLLARI.onBilgilendirme}>Ön Bilgilendirme Formu</Link> ·{' '}
        <Link prefetch={false} href={SOZLESME_YOLLARI.mesafeliSatis}>Mesafeli Satış Sözleşmesi</Link> ·{' '}
        <Link prefetch={false} href={SOZLESME_YOLLARI.caymaFormu}>Örnek Cayma Formu</Link>
      </p>
    </LegalPageLayout>
  )
}
