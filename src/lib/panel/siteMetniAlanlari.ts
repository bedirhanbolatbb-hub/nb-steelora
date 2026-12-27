import { LISTE_SAYFALARI } from '@/lib/catalog/categories'
import { RENK_GARANTISI_AY, RENK_GARANTISI_ANAHTARI, RENK_GARANTISI_SATIRI } from '@/lib/legal/renkGarantisi'
import { HEDIYE_VARSAYILAN } from '@/lib/metin/hediyeMetni'
import {
  SATICI_PUANI_ALT_SINIR,
  SATICI_PUANI_ANAHTARLARI,
  SATICI_PUANI_EN_ESKI_GUN,
} from '@/lib/metin/saticiPuani'

/**
 * Site Metinleri ekranının alan listesi (22 Ara 2026'da ekrandan ayrıldı).
 *
 * TEK LİSTE, İKİ OKUYAN: ekran alanları buradan çizer, kayıt ucu
 * (api/panel/content) "bu anahtar oluşturulabilir mi" sorusunu buradan
 * cevaplar. Eskiden uçta ayrı bir liste vardı; tabloda satırı olmayan 9 alan
 * (üç çelik sayfasının tanıtımı, kare logo, sözleşme sürümleri…) ekranda
 * duruyor ama kaydedilirken "Anahtar bulunamadı" diyordu.
 */

export type Alan = {
  anahtar: string
  etiket: string
  yardim: string
  ornek?: string
  cokSatir?: boolean
  /** 'gorsel' → metin kutusu yerine yükleyici + önizleme (Faz 11B).
   *  'tarih' → takvim seçici; değer YYYY-AA-GG olarak saklanır (8 Kas 2026).
   *  'acKapa' → onay kutusu; açıkken 'evet', kapalıyken boş saklanır. */
  tur?: 'metin' | 'gorsel' | 'tarih' | 'acKapa'
}

export type Grup = {
  baslik: string
  neyiEtkiler: string
  alanlar: Alan[]
}

const KATEGORI_TANITIM_ALANLARI: Alan[] = [
  { anahtar: 'kategori_tanitim_tum-urunler', etiket: 'Tüm ürünler', yardim: 'Tüm ürünler sayfasının başlığı altındaki tanıtım cümlesi.' },
  // 21 Ara 2026: malzeme sayfaları (Çelik Kolye/Bileklik/Küpe) dahil — boş
  // bırakılırsa sayfa kendi varsayılan cümlesini basar (lib/metin/kategoriRehberi).
  ...LISTE_SAYFALARI.map((c) => ({
    anahtar: `kategori_tanitim_${c.slug}`,
    etiket: c.title,
    yardim: c.malzeme
      ? `${c.title} sayfasının (yalnız 316L çelik ürünler) başlığı altındaki tanıtım cümlesi.`
      : `${c.title} kategorisi sayfasının başlığı altındaki tanıtım cümlesi.`,
  })),
]

export const GRUPLAR: Grup[] = [
  {
    baslik: 'Ana sayfa — açılış bölümü',
    neyiEtkiler:
      'Ana sayfayı açan büyük fotoğrafın üzerindeki yazılar. Ziyaretçinin gördüğü ilk şey burasıdır.',
    alanlar: [
      {
        anahtar: 'hero_badge',
        etiket: 'Üst etiket',
        yardim: 'Başlığın üzerindeki küçük yazı. Boş bırakılabilir. Örnek: YENİ KOLEKSİYON',
      },
      { anahtar: 'hero_title_line1', etiket: 'Başlık — 1. satır', yardim: 'Büyük başlığın ilk satırı. Örnek: Yeni yıla' },
      { anahtar: 'hero_title_line2', etiket: 'Başlık — 2. satır', yardim: 'İkinci satır. Örnek: ışıltıyla' },
      { anahtar: 'hero_title_line3', etiket: 'Başlık — 3. satır', yardim: 'Üçüncü satır. Boş bırakılabilir.' },
      {
        anahtar: 'hero_description',
        etiket: 'Alt açıklama',
        yardim: 'Başlığın altındaki tek cümle. Örnek: 316L paslanmaz çelik ve kaplama takılar. Her ürünün malzemesi kendi sayfasında yazar.',
        cokSatir: true,
      },
      { anahtar: 'hero_cta', etiket: 'Düğme yazısı', yardim: 'Fotoğrafın üzerindeki düğme. Örnek: Koleksiyonu Keşfet' },
    ],
  },
  {
    baslik: 'Trendyol satıcı puanı',
    neyiEtkiler: `Ürün sayfasında, ana sayfadaki güvence şeridinde, sepette ve ödeme adımında "Trendyol satıcı puanımız" rozeti olarak görünür. Trendyol puanı her çarşamba gece yeniler; otomatik görev aynı sabah buraya işler. Puan boşsa, ${SATICI_PUANI_ALT_SINIR.toFixed(1).replace('.', ',')}'ın altındaysa ya da tarih ${SATICI_PUANI_EN_ESKI_GUN} günden eskiyse rozet hiçbir yerde görünmez.`,
    alanlar: [
      {
        anahtar: SATICI_PUANI_ANAHTARLARI.puan,
        etiket: 'Satıcı puanı',
        yardim: 'Trendyol mağaza sayfasında müşterinin gördüğü puan, 10 üzerinden. Örnek: 9,7',
      },
      {
        anahtar: SATICI_PUANI_ANAHTARLARI.takipci,
        etiket: 'Takipçi sayısı',
        yardim: 'Mağaza sayfasındaki takipçi sayısı. Boş bırakılırsa yazılmaz. Örnek: 2,3 bin',
      },
      {
        anahtar: SATICI_PUANI_ANAHTARLARI.tarih,
        etiket: 'Puanın tarihi',
        yardim: 'Puanın Trendyol\'da güncellendiği gün (çarşamba). Rozette "… itibarıyla" diye yazar; boşsa rozet basılmaz.',
        tur: 'tarih',
      },
    ],
  },
  {
    baslik: 'Kategori tanıtımları',
    neyiEtkiler:
      'Kategori sayfalarında başlığın hemen altında görünen tek cümle. Boş bırakırsanız o sayfada cümle hiç basılmaz.',
    alanlar: KATEGORI_TANITIM_ALANLARI,
  },
  {
    baslik: 'Kategori paylaşım görselleri',
    neyiEtkiler:
      'Kategori sayfasının bağlantısı WhatsApp ya da sosyal medyada paylaşıldığında ve Google sonucunun yanında görünen fotoğraf. Boş bırakılan sayfada marka kartı görünür. Takının net seçildiği, yatay ya da kare bir fotoğraf seçin.',
    alanlar: LISTE_SAYFALARI.map((c) => ({
      anahtar: `kategori_gorsel_${c.slug}`,
      etiket: c.title,
      yardim: '',
      tur: 'gorsel' as const,
    })),
  },
  {
    baslik: 'Görsel listeleri',
    neyiEtkiler:
      'Ürün fotoğrafları ve videolarıyla ilgili üç liste. Hepsi boş bırakılabilir; o zaman ürünün kendi fotoğrafları kullanılır, video düğmesi görünmez.',
    alanlar: [
      {
        anahtar: 'yz_gorselleri',
        etiket: 'Yapay zekâ ile üretilmiş görseller',
        yardim:
          'Her satıra bir görsel adresi. Bu kareler ürün sayfasında "Yapay zekâ ile üretilmiş görsel" notuyla görünür, Google ve Pinterest ürün listesine gönderilmez.',
        cokSatir: true,
      },
      {
        anahtar: 'besleme_gorselleri',
        etiket: 'Google ürün fotoğrafları',
        yardim:
          'Takının büyük göründüğü kare fotoğraflar. Her satıra ürün kodu ve görsel adresi, arada bir boşluk; aynı satıra ikinci bir görsel adresi de eklenebilir. Google ürün listesinde ve bağlantı paylaşıldığında ilk fotoğraf bu olur (Pinterest dikey fotoğraf istediği için ürünün kendi fotoğraflarını alır); ürün sayfasında "Ürün açıklaması" bölümünde "Yakından" başlığıyla görünür. Galerideki sıra değişmez. Örnek: NBB104 https://…/NBB104.jpg',
        cokSatir: true,
      },
      {
        anahtar: 'urun_videolari',
        etiket: 'Ürün videoları',
        yardim:
          'Her satıra ürün kodu, medya deposundaki video dosyası ve YouTube adresi; aralarında birer boşluk. Dosya yazılırsa ürün sayfasında fotoğrafın üstünde "Video" düğmesi çıkar; YouTube adresi yazılırsa video Google ürün listesine gider. Yalnız biri de yazılabilir. Örnek: NBB104 2026-12-24/kelebek-charm-bileklik-nbb104-x7k2ab.mp4 https://youtube.com/shorts/…',
        cokSatir: true,
      },
    ],
  },
  {
    baslik: 'İade ve iletişim',
    neyiEtkiler:
      'İade akışında müşteriye gönderilen e-postalarda ve kargo/iade sayfasında kullanılır.',
    alanlar: [
      {
        anahtar: 'iade_kargo_firmasi',
        etiket: 'İade kargo firması',
        yardim:
          'İsteğe bağlı. Boş bırakın: her iadede firma, siparişin gidiş gönderisinden önerilir ve panelden seçilir. Yalnız her iadede aynı firmayı kullanıyorsanız doldurun.',
      },
      {
        anahtar: 'iade_kargo_kodu',
        etiket: 'İade kargo kodu',
        yardim:
          'İsteğe bağlı. Kod firmaya göre değişir; her iade için Kargonomi panelinden üretilip onay ekranına girilir.',
      },
      {
        anahtar: 'yanit_suresi_taahhudu',
        etiket: 'Yanıt süresi',
        yardim: 'Kargo ve iade sayfasında yazar. Boş bırakırsanız cümle hiç basılmaz. Örnek: 1 iş günü',
      },
      { anahtar: 'bildirim_eposta', etiket: 'Bildirim adresi', yardim: 'Yeni sipariş, iade ve yorum bildirimleri bu adrese gider.' },
    ],
  },
  {
    baslik: 'Renk garantisi',
    neyiEtkiler: `Listedeki ürünlerin sayfasında "${RENK_GARANTISI_SATIRI}" satırı, sipariş e-postasında garanti şartları görünür. Liste boşsa garanti hiçbir yerde yazmaz. Listeden çıkarılan üründe daha önce verilmiş siparişlerin garantisi sürer.`,
    alanlar: [
      {
        anahtar: RENK_GARANTISI_ANAHTARI,
        etiket: 'Garantili ürünler',
        yardim: `Ürün kodları, aralarında boşluk ya da her satıra bir kod. Yalnız gümüş renkli 316L çelik ürün kabul edilir. Kararan ürünün aynısı ${RENK_GARANTISI_AY} ay boyunca ücretsiz gönderilir. Örnek: NBB026 NBK032`,
        cokSatir: true,
      },
    ],
  },
  {
    baslik: 'İlk sipariş kuponu',
    neyiEtkiler:
      'Otomatik bir indirim kampanyası YOKKEN duyuru şeridinde, sepette ve bülten teşekkürlerinde görünür. Kampanya varken hiç gösterilmez.',
    alanlar: [
      { anahtar: 'ilk_siparis_kupon_kodu', etiket: 'Kupon kodu', yardim: 'Duyurulacak kod. Örnek: HOSGELDIN10' },
      {
        anahtar: 'ilk_siparis_serit_metni',
        etiket: 'Duyuru şeridi yazısı',
        yardim: '{kod} ve {oran} yazdığınız yere gerçek değerler gelir. Örnek: İlk siparişinize özel %{oran} — kod: {kod}',
      },
      { anahtar: 'ilk_siparis_sepet_metni', etiket: 'Sepet hatırlatması', yardim: 'Kupon kutusunun altında görünür.', cokSatir: true },
      { anahtar: 'ilk_siparis_bulten_metni', etiket: 'Bülten teşekkürü', yardim: 'Bültene abone olan kişiye gösterilir.', cokSatir: true },
    ],
  },
  {
    baslik: 'Hediye setleri',
    neyiEtkiler:
      'Set sayfasında parçaları ve tek tek toplamlarını, parçanın sayfasında bulunduğu seti gösterir. Tutarlar parçaların o anki fiyatından hesaplanır; parçalardan biri satışta değilse yazılmaz.',
    alanlar: [
      {
        anahtar: 'set_parcalari',
        etiket: 'Set ve parçaları',
        yardim: 'Her satır bir set: önce setin, eşittir işaretinden sonra parçaların barkodları. Örnek: NBSET01 = NBK105, NBB137, NBKP084',
        cokSatir: true,
      },
    ],
  },
  {
    baslik: 'E-posta bülteni',
    neyiEtkiler:
      'Ana sayfanın sonundaki bülten kayıt bölümü. İYS kaydı tamamlanana kadar kapalı durmalı: İYS\'ye işlenmeyen ileti onayı geçersiz sayılıyor.',
    alanlar: [{ anahtar: 'bulten_acik', etiket: 'Bülten bölümü', yardim: 'Kapalıyken bölüm görünmez ve kayıt alınmaz.', tur: 'acKapa' }],
  },
  {
    baslik: 'Sosyal hesaplar',
    neyiEtkiler: 'Alt bilgide simge olarak görünür. Boş bıraktığınız hesap hiç basılmaz.',
    alanlar: [
      { anahtar: 'instagram_url', etiket: 'Instagram', yardim: 'Tam adres. Örnek: https://instagram.com/nbsteelora' },
      { anahtar: 'tiktok_url', etiket: 'TikTok', yardim: 'Tam adres. Örnek: https://www.tiktok.com/@nbsteelora' },
      { anahtar: 'youtube_url', etiket: 'YouTube', yardim: 'Kanalın tam adresi. Örnek: https://www.youtube.com/@nbsteelora' },
      { anahtar: 'pinterest_url', etiket: 'Pinterest', yardim: 'Tam adres. Örnek: https://tr.pinterest.com/nbsteelora' },
      {
        anahtar: 'pinterest_dogrulama',
        etiket: 'Pinterest doğrulama kodu',
        yardim:
          'Pinterest → Ayarlar → Sahiplenilen hesaplar → web sitesi → HTML etiketi seçeneğindeki content değeri (yalnız harf ve rakam). Sitenin sayfalarına görünmez bir etiket olarak eklenir.',
      },
      {
        anahtar: 'yandex_dogrulama',
        etiket: 'Yandex doğrulama kodu',
        yardim:
          'Yandex → site ekleme → meta etiketi seçeneğindeki content değeri (yalnız harf ve rakam). Sitenin sayfalarına görünmez bir etiket olarak eklenir.',
      },
      { anahtar: 'facebook_url', etiket: 'Facebook', yardim: 'Tam adres.' },
      { anahtar: 'x_url', etiket: 'X', yardim: 'Tam adres.' },
    ],
  },
  {
    baslik: 'Satıcı künyesi',
    neyiEtkiler:
      'Alt bilgide, mesafeli satış sözleşmesinde, ön bilgilendirme formunda ve cayma formunda basılır. Yasal olarak zorunludur.',
    alanlar: [
      { anahtar: 'veri_sorumlusu_unvan', etiket: 'Ticari unvan', yardim: 'Ticaret sicilindeki tam unvan.' },
      { anahtar: 'veri_sorumlusu_adres', etiket: 'Açık adres', yardim: 'İade gönderileri bu adrese yapılır.', cokSatir: true },
      { anahtar: 'veri_sorumlusu_eposta', etiket: 'E-posta', yardim: 'Müşterinin size ulaşacağı adres.' },
      { anahtar: 'veri_sorumlusu_telefon', etiket: 'Telefon', yardim: 'Yalnız iletişim bölümünde basılır.' },
      { anahtar: 'veri_sorumlusu_vergi_dairesi', etiket: 'Vergi dairesi', yardim: '' },
      { anahtar: 'veri_sorumlusu_vergi', etiket: 'Vergi numarası', yardim: '' },
      { anahtar: 'veri_sorumlusu_mersis', etiket: 'MERSİS numarası', yardim: '' },
      { anahtar: 'veri_sorumlusu_kep', etiket: 'KEP adresi', yardim: 'Kayıtlı elektronik posta. Varsa doldurun.' },
      {
        anahtar: 'veri_sorumlusu_oda',
        etiket: 'Meslek odası',
        yardim: 'Üye olduğunuz esnaf ya da ticaret odasının tam adı. Boşsa satır basılmaz.',
      },
      {
        anahtar: 'veri_sorumlusu_etbis',
        etiket: 'ETBİS doğrulama adresi',
        yardim:
          'https:// ile başlayan tam adres yazarsanız alt bilgide TIKLANABİLİR rozet olur. Örnek: https://etbis.eticaret.gov.tr/sitedogrulama/…',
      },
    ],
  },
  {
    baslik: 'Hukuki metinler',
    neyiEtkiler:
      'Çerez politikası, KVKK aydınlatma metni ve mesafeli satış sözleşmesi sayfalarının altındaki sürüm satırında görünür.',
    alanlar: [
      {
        anahtar: 'cerez_politikasi',
        etiket: 'Çerez politikası',
        yardim: 'Sayfanın giriş metni. Sürüm ve tarih kendiliğinden yazılır; çerez izniyle aynı sürümdür.',
        cokSatir: true,
      },
      {
        anahtar: 'kvkk_surum',
        etiket: 'KVKK metni sürümü',
        yardim: 'Boş bırakırsanız otomatik sürüm kullanılır.',
      },
      {
        anahtar: 'kvkk_yururluk',
        etiket: 'KVKK metni yürürlük tarihi',
        yardim: 'Boş bırakırsanız otomatik tarih kullanılır. Örnek: 2026-08-23',
      },
      {
        anahtar: 'mesafeli_surum',
        etiket: 'Mesafeli satış sözleşmesi sürümü',
        yardim:
          'Boş bırakırsanız otomatik sürüm kullanılır. Müşterinin onayladığı sürüm siparişe kaydedilir.',
      },
      {
        anahtar: 'mesafeli_yururluk',
        etiket: 'Mesafeli satış sözleşmesi yürürlük tarihi',
        yardim: 'Boş bırakırsanız otomatik tarih kullanılır. Örnek: 2026-08-23',
      },
      { anahtar: 'hesap_silme_metni', etiket: 'Hesap silme açıklaması', yardim: 'Hesabım ekranında silme bölümünde görünür.', cokSatir: true },
    ],
  },
  {
    baslik: 'Hediye kutusu',
    neyiEtkiler:
      'Ana sayfadaki hediye kutusu bandı, ürün sayfasındaki hediye satırı ve Hakkımızda\'daki "Kutusundan çıktığı an" bölümü — üçü de buradaki TEK fotoğrafı kullanır.',
    alanlar: [
      {
        anahtar: 'hakkimizda_gorsel_paket',
        etiket: 'Hediye kutusu fotoğrafı',
        yardim:
          'Kutunuzun kendi fotoğrafı. Boşsa stüdyo çekimi (varsayılan dosya) basılır. Yatay (4:3) kareler en iyi oturur.',
        tur: 'gorsel',
      },
      {
        anahtar: 'hediye_baslik',
        etiket: 'Bölüm başlığı',
        yardim: `Ana sayfadaki hediye kutusu bandının başlığı. Boşsa: "${HEDIYE_VARSAYILAN.baslik}"`,
      },
      {
        anahtar: 'hediye_metin',
        etiket: 'Bölüm metni',
        yardim: 'Başlığın altındaki açıklama. Tek mesaj: her sipariş ücretsiz hediye kutusunda gelir.',
        cokSatir: true,
      },
    ],
  },
  {
    baslik: 'Hakkımızda — fotoğraflar',
    neyiEtkiler:
      'Hakkımızda sayfasındaki atölye fotoğrafı. Boş bırakılırsa bölüm fotoğrafsız ama dengeli görünür; yer tutucu basılmaz.',
    alanlar: [
      {
        anahtar: 'hakkimizda_gorsel_atolye',
        etiket: 'Atölye / kurucu fotoğrafı',
        yardim: 'Marka anlatısının yanında, dikey durur. Dikey (4:5) kareler en iyi oturur.',
        tur: 'gorsel',
      },
    ],
  },
  {
    baslik: 'Marka logosu',
    neyiEtkiler:
      'Google bilgi panelinde ve arama sonucunda markanın yanında görünen KARE logo. Boş bırakılırsa site kendi ürettiği "NB STEELORA" işaretini kullanır — yer tutucu ya da bozuk görsel çıkmaz.',
    alanlar: [
      {
        anahtar: 'logo_kare_url',
        etiket: 'Kare logo (512×512)',
        yardim:
          'KARE olmalı: en az 112×112, önerilen 512×512 PNG. Logo tuvalin ortasında ve kenarlarda az boşlukla dursun; geniş (yatay) bir görsel yüklerseniz Google kırpar. Vitrinde hiçbir yerde basılmaz, yalnız yapısal veriye girer.',
        tur: 'gorsel',
      },
    ],
  },
  {
    baslik: 'Panel notları',
    neyiEtkiler: 'Yalnız sizin göreceğiniz not; vitrinde görünmez.',
    alanlar: [{ anahtar: 'analiz_notu', etiket: 'Analiz notu', yardim: 'Analiz ekranının başında görünür.', cokSatir: true }],
  },
]

/** Ekranda alanı olan bütün anahtarlar — kayıt ucu yalnız bunları oluşturur. */
export const SITE_METNI_ANAHTARLARI: ReadonlySet<string> = new Set(
  GRUPLAR.flatMap((g) => g.alanlar.map((a) => a.anahtar))
)
