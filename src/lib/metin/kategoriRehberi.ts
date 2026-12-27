import { FREE_SHIPPING_LABEL, TESLIM_CUMLESI } from '@/lib/shipping'
import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'

/**
 * Kategori ve malzeme sayfalarının rehber bölümü (21 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: "çelik kolye", "çelik bileklik", "çelik küpe" gibi ticari
 * aramalarda ilk sayfadaki sitelerin hepsinde aramayla birebir aynı adlı bir
 * liste sayfası var (başlık + H1 + adres aynı ifade) ve çoğunda listenin
 * altında malzeme, ölçü, bakım ve sık sorulan sorular bölümü bulunuyor.
 * Bizim kategori sayfalarımızda H1 tek kelimeydi ("Kolye"), sayfada ürün
 * adlarından başka metin yoktu; 3 ayda ticari sorgulardan toplam ~550
 * gösterim alındı (bilgi sorgularından ~10.800).
 *
 * Kurallar (docs/marka-sesi.md): ünlem yok, "en iyi / eşsiz / şık / zarif"
 * yok, renk ya da kararmama garantisi yok, rakip adı yok. Malzeme bilgisi
 * yalnız veride olan ayrımdan gelir (316L çelik / kaplama pirinç); ölçü ve
 * süreler tek kaynaktan (lib/shipping, lib/legal/sozlesme).
 *
 * Bağlantı yazımı: [görünen metin](/site-içi-yol). Yalnız "/" ile başlayan
 * site içi yollar bağlantıya çevrilir (KategoriRehberi bileşeni).
 */

export type RehberBolumu = { baslik: string; paragraflar: string[] }
export type RehberSorusu = { soru: string; cevap: string }

export type KategoriRehberi = {
  /** Sayfanın H1'i (menü adı ayrı kalır). */
  h1: string
  /** site_content'te tanıtım yoksa H1 altında görünen cümle. */
  giris?: string
  /** H1 altındaki kısa bağlantılar (malzeme sayfası, ilgili rehber). */
  baglantilar?: { href: string; label: string }[]
  /** Listenin altında, yalnız ilk sayfada basılır. */
  baslik: string
  bolumler: RehberBolumu[]
  sss: RehberSorusu[]
}

/*
 * 22 Ara 2026: "Her ürün sayfasında zincir uzunluğu yazar" deniyordu; ölçü 78
 * çelik kolyenin 42'sinde, 32 çelik bilekliğin 8'inde var. SSS cevapları arama
 * motoruna da bildirildiği için söz yalnız bilinen ölçü için verilir.
 */
const ZINCIR_OLCUSU = 'Zincir uzunluğu bilinen ürünlerde ölçü ürün sayfasında yazar; yazmıyorsa WhatsApp’tan sorabilirsiniz.'
const BILEKLIK_OLCUSU =
  'Uzunluğu bilinen bilekliklerde ölçü ürün sayfasında yazar; yazmıyorsa sipariş vermeden önce WhatsApp’tan sorabilirsiniz.'

const KARGO_IADE = `${FREE_SHIPPING_LABEL}. ${TESLIM_CUMLESI} Her sipariş hediye kutusunda gönderilir. Teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde gerekçe göstermeden iade edebilirsiniz.`

const CELIK_316L =
  'Bu sayfada yalnız 316L paslanmaz çelikten ürünler listelenir; kaplama pirinç modeller burada yer almaz. 316L; krom, nikel ve molibden içeren, karbonu düşük bir paslanmaz çelik türüdür (Avrupa standardındaki numarası 1.4404). Krom, yüzeyde ince ve kendini yenileyen bir oksit katmanı oluşturur. Çeliğin pasa ve kararmaya karşı direnci bu katmandan gelir.'

const CELIK_SECKISI = 'Çelik kolye, bileklik, küpe ve piercingler [316L Çelik Takılar](/koleksiyon/316l-celik-takilar) seçkisinde bir arada.'

const RENK_KAPLAMA =
  'Gümüş renkli çelik modellerde renk genellikle çeliğin kendi parlatılmış yüzeyidir. Altın renkli modellerde renk, çelik gövdenin üzerindeki yüzey kaplamasından gelir; kaplama parfüm, ter ve sürtünmeyle zamanla incelebilir. Kaplama türlerinin farkını [Altın Kaplama Takı Kararır mı?](/blog/premium-kaplama-taki-nedir) rehberinde anlattık.'

const BAKIM =
  'Takıyı duş, havuz ve deniz öncesinde çıkarmanızı öneririz; klor ve tuz uzun temasta yüzeyi, en çok da kaplamayı yıpratır. Parfüm ve kremi takıyı takmadan önce sürün. Yumuşak bir bezle silip kendi kutusunda saklamak yüzeyi çizilmeden korur. Temizliğin adımları [Kararan Takı Nasıl Temizlenir?](/blog/kararan-taki-nasil-temizlenir) rehberinde.'

const KARARIR_MI_CELIK =
  '316L paslanmaz çelik, yüzeyindeki krom oksit katmanı sayesinde pirinç ya da çinko alaşımından yapılan takılara göre kolay kararmaz. Altın renkli modellerde kaplama zamanla incelebilir; bu nedenle altın renginde süre garantisi vermiyoruz; sayfasında garanti yazan gümüş renkli modeller ise kararmaya karşı garanti kapsamındadır ([koşullar](/kargo-ve-iade)). Ayrıntılar [Çelik Takı Kararır mı?](/blog/celik-taki-kararir-mi) rehberinde.'

const ALERJI_CELIK =
  "316L çelikte nikel bulunur ama alaşımın içinde bağlıdır. Avrupa Birliği'nin cilde uzun süre temas eden takılar için koyduğu nikel salımı sınırı haftada 0,5 µg/cm², delinmiş bölgeye takılan parçalar için 0,2 µg/cm²'dir. Nikel alerjiniz varsa kullanmadan önce dermatoloğunuza danışmanızı öneririz. Ayrıntılar [Çelik Takı Zararlı mı?](/blog/celik-taki-saglikli-mi) rehberinde."

const SUYA_DAYANIKLI =
  '316L çelik gündelik su temasında paslanmaya karşı dirençlidir; el yıkarken çıkarmanız gerekmez. Duş, deniz ve havuzdan önce çıkarmanızı öneririz: klor, tuz ve sabun kalıntısı uzun temasta yüzeyi, özellikle kaplamayı yıpratabilir. Ayrıntılar [Suya Dayanıklı Takılar](/blog/en-iyi-suya-dayanikli-takilar) rehberinde.'

/** Zincir adları üç sayfada geçiyor (zincir kolye, erkek kolye, erkek bileklik); tarif tek yerde. */
const GURMET_FIGARO =
  'Gurmet zincirde yassı halkalar birbirinin üzerine yatar ve zincir düz oturur. Figaro zincirde birkaç küçük halkayı uzun bir halka izler; dizilim zincir boyunca tekrarlanır.'

const PIERCING_GOVDE =
  "Bu sayfadaki piercinglerin gövdesi 316L paslanmaz çeliktir. Avrupa Birliği'nin delinmiş bölgeye takılan parçalar için koyduğu nikel salımı sınırı haftada 0,2 µg/cm²'dir. Malzemenin ayrıntıları [Paslanmaz Çelik Takı Nedir?](/blog/paslanmaz-celik-taki-nedir) rehberinde."

const ILK_PIERCING =
  'Yeni deldirdiğiniz bir bölge için ilk takıyı, deliği açan uzmanın önerisine göre seçmenizi öneririz.'

const PIERCING_IADE: RehberSorusu = {
  soru: 'Piercing iade edilebilir mi?',
  cevap: `Evet. Piercing ve küpe dahil bütün ürünler teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edilebilir; yalnız kişiye özel hazırlanan ürünler bunun dışındadır.`,
}

export const KATEGORI_REHBERLERI: Record<string, KategoriRehberi> = {
  'celik-kolye': {
    h1: 'Çelik Kolye Modelleri',
    giris: '316L paslanmaz çelik kolyeler: zincir, taşlı ve figürlü modeller, altın ve gümüş renkte.',
    baglantilar: [
      { href: '/kategori/kolye', label: 'Tüm kolyeler' },
      { href: '/blog/kolye-zinciri-kac-santim-olmali', label: 'Zincir uzunluğu rehberi' },
      { href: '/blog/celik-kolye-nasil-parlatilir', label: 'Çelik nasıl parlatılır?' },
      { href: '/koleksiyon/erkek-celik-takilar', label: 'Erkek çelik takılar' },
      { href: '/blog/katmanli-kolye-nasil-takilir', label: 'Katmanlı kolye nasıl takılır?' },
      { href: '/blog/kolye-nasil-kisaltilir', label: 'Uzun kolye nasıl kısaltılır?' },
      { href: '/blog/takilar-nasil-saklanir', label: 'Takılar nasıl saklanır?' },
      { href: '/blog/choker-kolye-nedir', label: 'Choker kolye kaç cm?' },
    ],
    baslik: 'Çelik kolye seçerken',
    bolumler: [
      {
        baslik: '316L çelik kolye nedir?',
        paragraflar: [
          CELIK_316L,
          `Malzemenin ayrıntıları [Paslanmaz Çelik Takı Nedir?](/blog/paslanmaz-celik-taki-nedir) rehberinde. Kaplama pirinç takılarla farkını [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında karşılaştırdık. ${CELIK_SECKISI}`,
        ],
      },
      { baslik: 'Altın ve gümüş renkli çelik kolyeler', paragraflar: [RENK_KAPLAMA] },
      {
        baslik: 'Zincir uzunluğu nasıl seçilir?',
        paragraflar: [
          `${ZINCIR_OLCUSU} 40–45 cm zincir boyun dibine yakın durur. 50–60 cm zincir göğüs hizasına iner ve katmanlı kullanımda alttaki kolye olur. Ölçü tablosu [Kolye Zinciri Kaç cm Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde.`,
        ],
      },
      { baslik: 'Bakım', paragraflar: [BAKIM] },
    ],
    sss: [
      { soru: 'Çelik kolye kararır mı?', cevap: KARARIR_MI_CELIK },
      { soru: 'Çelik kolye alerji yapar mı?', cevap: ALERJI_CELIK },
      { soru: 'Çelik kolye suya dayanıklı mı?', cevap: SUYA_DAYANIKLI },
      {
        soru: 'Kolyenin malzemesi nerede yazıyor?',
        cevap: "Her ürün kartında ve ürün sayfasında malzeme yazar: 316L çelik ya da kaplama pirinç. Bu sayfada yalnız 316L çelik kolyeler var; bütün kolyeler [Kolye Modelleri](/kategori/kolye) sayfasında.",
      },
      {
        soru: 'Erkek çelik kolye var mı?',
        cevap: 'Evet. Erkeklere yönelik 316L çelik zincir kolyeler [Erkek Kolye Modelleri](/kategori/erkek-kolye) sayfasında bir arada.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  'celik-bileklik': {
    h1: 'Çelik Bileklik Modelleri',
    giris: '316L paslanmaz çelik bileklikler: zincir ve charm modelleri, altın ve gümüş renkte.',
    baglantilar: [
      { href: '/kategori/bileklik', label: 'Tüm bileklikler' },
      { href: '/koleksiyon/charm-bileklikler', label: 'Charm bileklikler' },
      { href: '/blog/celik-bileklik-nasil-secilir', label: 'Bileklik seçme rehberi' },
      { href: '/blog/italyan-bileklik-nasil-takilir', label: 'İtalyan bileklik nasıl açılır?' },
      { href: '/blog/bileklik-cesitleri-ve-isimleri', label: 'Bileklik çeşitleri ve isimleri' },
      { href: '/blog/su-yolu-bileklik-nedir', label: 'Su yolu ve samanyolu farkı' },
      { href: '/blog/bileklik-tek-elle-nasil-takilir', label: 'Tek elle nasıl takılır?' },
      { href: '/blog/kunye-bileklik-nedir', label: 'Künye bileklik nedir?' },
      { href: '/blog/celik-mi-gumus-mu', label: 'Çelik mi gümüş mü?' },
    ],
    baslik: 'Çelik bileklik seçerken',
    bolumler: [
      {
        baslik: '316L çelik bileklik nedir?',
        paragraflar: [
          CELIK_316L,
          `Kaplama pirinç takılarla farkını [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında karşılaştırdık. ${CELIK_SECKISI}`,
        ],
      },
      {
        baslik: 'Bilek ölçüsü',
        paragraflar: [
          `Bileğinizi mezurayla ölçüp 1,5–2 cm ekleyin; bu pay bilekliğin bileğe oturmasını ama sıkmamasını sağlar. ${BILEKLIK_OLCUSU} Ayrıntılar [Bileklik Ölçüsü Nasıl Alınır?](/blog/celik-bileklik-nasil-secilir) rehberinde.`,
        ],
      },
      {
        baslik: 'Charm ve İtalyan bileklik',
        paragraflar: [
          'Charm bileklikte zincire kalp, yıldız, yonca gibi figürler asılır. İtalyan charm bileklik birbirine geçen küçük halkalardan oluşur ve halkaları değiştirilebilir; “İtalyan Zincir Bileklik” modellerimiz ise yassı zincirdir, halkaları değiştirilmez. Charm modelleri [Charm Bileklikler](/koleksiyon/charm-bileklikler) seçkisinde bir arada; İtalyan bilekliğin anlamını [İtalyan Bileklik Anlamı](/blog/italyan-bileklik-anlami-ne-demek-neyi-simgeler), halkasının nasıl açıldığını [İtalyan Bileklik Nasıl Açılır?](/blog/italyan-bileklik-nasil-takilir) yazısında anlattık.',
        ],
      },
      { baslik: 'Renk ve bakım', paragraflar: [RENK_KAPLAMA, BAKIM] },
    ],
    sss: [
      { soru: 'Çelik bileklik kararır mı?', cevap: KARARIR_MI_CELIK },
      { soru: 'Çelik bileklik alerji yapar mı?', cevap: ALERJI_CELIK },
      { soru: 'Çelik bileklikle duş alınır mı?', cevap: SUYA_DAYANIKLI },
      {
        soru: 'Bileklik bileğime olur mu?',
        cevap: `Bileğinizin çevresine 1,5–2 cm ekleyin. Ürün sayfasında uzunluk yazıyorsa bununla karşılaştırın, yazmıyorsa WhatsApp’tan sorabilirsiniz. Olmazsa teslimden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edebilirsiniz.`,
      },
      {
        soru: 'Erkek çelik bileklik var mı?',
        cevap: 'Evet. Erkeklere yönelik 316L çelik zincir bileklikler [Erkek Bileklik Modelleri](/kategori/erkek-bileklik) sayfasında bir arada.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  'celik-kupe': {
    h1: 'Çelik Küpe Modelleri',
    giris: '316L paslanmaz çelik küpeler: halka, çivi ve sallantılı modeller, altın ve gümüş renkte.',
    baglantilar: [
      { href: '/kategori/kupe', label: 'Tüm küpeler' },
      { href: '/kategori/piercing', label: 'Çelik piercing' },
      { href: '/blog/celik-kupe-nasil-secilir', label: 'Küpe seçme rehberi' },
      { href: '/blog/kupe-cesitleri-ve-isimleri', label: 'Küpe çeşitleri ve arkaları' },
      { href: '/blog/taki-alerjisi', label: 'Takı alerjisi belirtileri' },
      { href: '/blog/kupe-deligi-iltihabi', label: 'Küpe deliği iltihaplandıysa' },
      { href: '/blog/yuz-sekline-gore-kupe', label: 'Hangi yüze hangi küpe?' },
      { href: '/blog/deliksiz-kupe-ear-cuff', label: 'Deliksiz küpe nasıl takılır?' },
    ],
    baslik: 'Çelik küpe seçerken',
    bolumler: [
      {
        baslik: '316L çelik küpe nedir?',
        paragraflar: [
          CELIK_316L,
          `Küpede kulak deliğinden geçen çubuk tenle sürekli temastadır; bu yüzden malzeme küpede ayrıca önemlidir. Malzemenin ayrıntıları [Paslanmaz Çelik Takı Nedir?](/blog/paslanmaz-celik-taki-nedir) rehberinde. ${CELIK_SECKISI}`,
        ],
      },
      {
        baslik: 'Halka, çivi ve sallantılı küpe',
        paragraflar: [
          'Halka küpe kulak memesini çevreler ve kendi kilidiyle kapanır. Çivi küpe kulak memesine düz oturur, arkadan tıpayla sabitlenir. Sallantılı küpede uç kısım kancadan ya da halkadan aşağı sarkar. Hangisinin size uyduğunu [Çelik Küpe Nasıl Seçilir?](/blog/celik-kupe-nasil-secilir) rehberinde anlattık.',
        ],
      },
      { baslik: 'Renk ve bakım', paragraflar: [RENK_KAPLAMA, BAKIM] },
    ],
    sss: [
      { soru: 'Çelik küpe kararır mı?', cevap: KARARIR_MI_CELIK },
      { soru: 'Çelik küpe alerji yapar mı?', cevap: ALERJI_CELIK },
      {
        soru: 'Küpe iade edilebilir mi?',
        cevap: `Evet. Küpe ve piercing dahil bütün ürünler teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edilebilir; yalnız kişiye özel hazırlanan ürünler bunun dışındadır.`,
      },
      {
        soru: 'Çelik küpe ile piercing arasındaki fark nedir?',
        cevap: 'Küpe kulak memesi için yapılır. Piercing kulak kıkırdağı, dudak ya da göbek gibi bölgeler içindir; gövdesi ince bir çubuktur ve vida ya da düz kapamayla sabitlenir. Modeller [Çelik Piercing](/kategori/piercing) sayfasında.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  kolye: {
    h1: 'Kolye Modelleri',
    baglantilar: [
      { href: '/kategori/celik-kolye', label: '316L çelik kolyeler' },
      { href: '/kategori/zincir-kolye', label: 'Zincir kolye' },
      { href: '/kategori/inci-kolye', label: 'İnci kolye' },
      { href: '/kategori/tasli-kolye', label: 'Taşlı kolye' },
      { href: '/kategori/kalp-kolye', label: 'Kalpli kolye' },
      { href: '/koleksiyon/harf-kolye', label: 'Harf kolye' },
      { href: '/kategori/erkek-kolye', label: 'Erkek kolye' },
      { href: '/blog/kolye-zinciri-kac-santim-olmali', label: 'Zincir uzunluğu rehberi' },
      { href: '/blog/hangi-yakaya-hangi-kolye', label: 'Hangi yakaya hangi kolye?' },
      { href: '/blog/taki-sembolleri-ve-anlamlari', label: 'Sembollerin anlamı' },
      { href: '/blog/kolye-cesitleri-ve-isimleri', label: 'Kolye çeşitleri ve isimleri' },
      { href: '/blog/cicek-ve-hayvan-sembolleri-anlami', label: 'Çiçek ve hayvan figürleri' },
      { href: '/blog/altin-mi-gumus-mu-yakisir', label: 'Altın mı gümüş mü yakışır?' },
      { href: '/blog/choker-kolye-nedir', label: 'Choker kolye kaç cm?' },
      { href: '/blog/elbise-rengine-gore-taki', label: 'Elbise rengine göre takı' },
    ],
    baslik: 'Kolye seçerken',
    bolumler: [
      {
        baslik: 'Çelik mi, kaplama mı?',
        paragraflar: [
          "Bu sayfada iki malzemeden kolye var: 316L paslanmaz çelik ve kaplama pirinç. Her kartta malzeme yazar; Filtrele bölümünden listeyi daraltabilirsiniz. Yalnız çelik kolyeleri [Çelik Kolye Modelleri](/kategori/celik-kolye) sayfasında topladık. İki malzemenin farkı [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında.",
        ],
      },
      {
        baslik: 'Zincir uzunluğu',
        paragraflar: [
          `${ZINCIR_OLCUSU} 40–45 cm zincir boyun dibine yakın durur, 50–60 cm zincir göğüs hizasına iner. Ayrıntılar [Kolye Zinciri Kaç cm Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde; elbisenize göre seçim [Hangi Yakaya Hangi Kolye?](/blog/hangi-yakaya-hangi-kolye) yazısında.`,
        ],
      },
      {
        baslik: 'Kolye ucundaki figürler ne anlatır?',
        paragraflar: [
          'Hediye alırken figürün anlamına da bakılır. Kuğu figürünün hikâyesini [Kuğu Kolye Anlamı](/blog/kugu-kolye-anlami) yazısında, kalp figürünü [Kalpli Kolye Modelleri](/kategori/kalp-kolye) sayfasında anlattık. İsim baş harfi arıyorsanız [Harf Kolye](/koleksiyon/harf-kolye) seçkisine, ay ve yıldız arıyorsanız [Ay, Yıldız ve Güneş Takıları](/koleksiyon/ay-yildiz-gunes-takilari) seçkisine bakabilirsiniz. Yonca, kelebek, lotus ve öbür figürlerin anlamı [Takı Sembolleri](/blog/taki-sembolleri-ve-anlamlari) rehberinde.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Kolyeler kararır mı?',
        cevap: '316L çelik kolyeler kolay kararmaz; kaplama pirinç kolyelerde kaplama zamanla incelebilir. Kararmaya karşı garanti yalnız sayfasında garanti yazan gümüş renkli çelik ürünlerde vardır; koşulları [Kargo, İade ve Değişim](/kargo-ve-iade) sayfasında. Ayrıntılar [Kararmayan Takı Nasıl Anlaşılır?](/blog/kararmayan-taki-nasil-anlasilir) rehberinde.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  bileklik: {
    h1: 'Bileklik Modelleri',
    baglantilar: [
      { href: '/kategori/celik-bileklik', label: '316L çelik bileklikler' },
      { href: '/koleksiyon/charm-bileklikler', label: 'Charm bileklikler' },
      { href: '/kategori/sahmeran-bileklik', label: 'Şahmeran bileklik' },
      { href: '/kategori/kelepce-bileklik', label: 'Kelepçe bileklik' },
      { href: '/kategori/erkek-bileklik', label: 'Erkek bileklik' },
      { href: '/kategori/halhal', label: 'Halhal modelleri' },
      { href: '/blog/italyan-bileklik-nasil-takilir', label: 'İtalyan bileklik nasıl açılır?' },
      { href: '/blog/bileklik-cesitleri-ve-isimleri', label: 'Bileklik çeşitleri ve isimleri' },
      { href: '/blog/bileklik-hangi-kola-takilir', label: 'Hangi kola takılır?' },
      { href: '/blog/kirmizi-ip-bileklik-anlami', label: 'Kırmızı ip bilekliğin anlamı' },
      { href: '/blog/bileklik-tek-elle-nasil-takilir', label: 'Tek elle nasıl takılır?' },
      { href: '/blog/kunye-bileklik-nedir', label: 'Künye bileklik nedir?' },
      { href: '/blog/mors-alfabesi-bileklik', label: 'Mors alfabesi bileklik' },
    ],
    baslik: 'Bileklik seçerken',
    bolumler: [
      {
        baslik: 'Çelik mi, kaplama mı?',
        paragraflar: [
          'Bu sayfada 316L paslanmaz çelik, kaplama pirinç ve boncuklu bileklikler bir arada. Her kartta malzeme yazar; Filtrele bölümünden listeyi daraltabilirsiniz. Yalnız çelik bileklikleri [Çelik Bileklik Modelleri](/kategori/celik-bileklik) sayfasında topladık.',
        ],
      },
      {
        baslik: 'Bilek ölçüsü',
        paragraflar: [
          `Bileğinizi mezurayla ölçüp 1,5–2 cm ekleyin. ${BILEKLIK_OLCUSU} Ayrıntılar [Bileklik Ölçüsü Nasıl Alınır?](/blog/celik-bileklik-nasil-secilir) ve [Charm Bileklik Nedir?](/blog/charm-bileklik-nedir) rehberlerinde.`,
        ],
      },
    ],
    sss: [
      {
        soru: 'Bileklikler kararır mı?',
        cevap: '316L çelik bileklikler kolay kararmaz; kaplama pirinç bilekliklerde kaplama zamanla incelebilir. Kararmaya karşı garanti yalnız sayfasında garanti yazan gümüş renkli çelik ürünlerde vardır; koşulları [Kargo, İade ve Değişim](/kargo-ve-iade) sayfasında. Ayrıntılar [Çelik Takı Kararır mı?](/blog/celik-taki-kararir-mi) rehberinde.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  kupe: {
    h1: 'Küpe Modelleri',
    baglantilar: [
      { href: '/kategori/halka-kupe', label: 'Halka küpe' },
      { href: '/kategori/vintage-kupe', label: 'Vintage küpe' },
      { href: '/kategori/celik-kupe', label: '316L çelik küpeler' },
      { href: '/kategori/tragus-piercing', label: 'Tragus küpe' },
      { href: '/blog/celik-kupe-nasil-secilir', label: 'Küpe seçme rehberi' },
      { href: '/blog/kupe-cesitleri-ve-isimleri', label: 'Küpe çeşitleri ve arkaları' },
      { href: '/blog/vintage-kupe-nedir', label: 'Vintage küpe nedir?' },
      { href: '/blog/kupe-deligi-iltihabi', label: 'Küpe deliği iltihaplandıysa' },
      { href: '/blog/yuz-sekline-gore-kupe', label: 'Hangi yüze hangi küpe?' },
      { href: '/blog/kulak-deldirme', label: 'Kulak deldirme' },
      { href: '/blog/deliksiz-kupe-ear-cuff', label: 'Deliksiz küpe nasıl takılır?' },
    ],
    baslik: 'Küpe seçerken',
    bolumler: [
      {
        baslik: 'Çelik mi, kaplama mı?',
        paragraflar: [
          'Bu sayfada 316L paslanmaz çelik ve kaplama pirinç küpeler bir arada. Her kartta malzeme yazar; Filtrele bölümünden listeyi daraltabilirsiniz. Yalnız çelik küpeleri [Çelik Küpe Modelleri](/kategori/celik-kupe) sayfasında topladık. Kulak kıkırdağı, dudak ve göbek için modeller [Çelik Piercing](/kategori/piercing) sayfasında.',
        ],
      },
      {
        baslik: 'Halka, çivi, sallantılı ve kıkırdak küpe',
        paragraflar: [
          'Halka küpe kulak memesini çevreler; ince, kalın ve taşlı modelleri [Halka Küpe](/kategori/halka-kupe) sayfasında bir arada. Çivi küpe kulağa düz oturur ve arkadan tıpayla kapanır. Sallantılı küpede uç kısım aşağı sarkar, saça ve atkıya daha çok değer. Kıkırdak küpe kulağın üst kenarına takılır; sağ ve sol kulak için ayrı biçimde olabilir, ürün adına bakın. Küpe türleri ve küpe arkaları [Küpe Çeşitleri ve İsimleri](/blog/kupe-cesitleri-ve-isimleri) rehberinde çizimle.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Küpe iade edilebilir mi?',
        cevap: `Evet. Küpe ve piercing dahil bütün ürünler teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edilebilir; yalnız kişiye özel hazırlanan ürünler bunun dışındadır.`,
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  piercing: {
    h1: 'Çelik Piercing Modelleri',
    baglantilar: [
      { href: '/kategori/gobek-piercing', label: 'Göbek piercing' },
      { href: '/kategori/tragus-piercing', label: 'Tragus piercing' },
      { href: '/kategori/celik-kupe', label: '316L çelik küpeler' },
      { href: '/blog/kulak-piercing-cesitleri', label: 'Kulak piercing haritası' },
      { href: '/blog/piercing-bakimi', label: 'Piercing bakımı' },
      { href: '/blog/piercing-nasil-cikarilir', label: 'Piercing nasıl çıkarılır?' },
      { href: '/blog/conch-daith-rook-piercing', label: 'Conch, daith ve rook' },
      { href: '/blog/burun-piercing-hizma', label: 'Burun piercing ve hızma' },
      { href: '/blog/kas-dudak-dil-piercing', label: 'Kaş, dudak ve dil piercing' },
      { href: '/blog/piercing-yaptirmadan-once', label: 'Yaptırmadan önce' },
      { href: '/blog/piercing-takilari-ve-olculeri', label: 'Piercing kaç mm olmalı?' },
      { href: '/blog/titanyum-mu-celik-mi', label: 'Titanyum mu çelik mi?' },
    ],
    baslik: 'Piercing seçerken',
    bolumler: [
      {
        baslik: 'Gövde malzemesi',
        paragraflar: [
          PIERCING_GOVDE,
          `${ILK_PIERCING} Altın renkli modellerde renk yüzey kaplamasından gelir ve zamanla incelebilir. Bölgelerin adı [Kulak Piercing Çeşitleri](/blog/kulak-piercing-cesitleri), temizlik ve iltihap soruları [Piercing Bakımı](/blog/piercing-bakimi) rehberinde.`,
        ],
      },
    ],
    sss: [PIERCING_IADE, { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE }],
  },

  'gobek-piercing': {
    h1: 'Göbek Piercing Modelleri',
    giris: '316L paslanmaz çelik göbek piercing modelleri: kelebek, yıldız, çiçek ve sallantılı.',
    baglantilar: [
      { href: '/kategori/piercing', label: 'Tüm piercingler' },
      { href: '/blog/gobek-piercing', label: 'Göbek piercing rehberi' },
      { href: '/blog/piercing-bakimi', label: 'Piercing bakımı' },
      { href: '/blog/piercing-yaptirmadan-once', label: 'Yaptırmadan önce' },
      { href: '/blog/piercing-takilari-ve-olculeri', label: 'Piercing kaç mm olmalı?' },
    ],
    baslik: 'Göbek piercing seçerken',
    bolumler: [
      { baslik: 'Gövde malzemesi', paragraflar: [PIERCING_GOVDE, ILK_PIERCING] },
      {
        baslik: 'Model ve ölçü',
        paragraflar: [
          'Sallantılı modellerde figür aşağı sarkar, ötekilerde gövdenin ucunda sabit durur. Renk ve taş bilgisi ürün sayfasında yazar. Çubuğun uzunluğu ya da kalınlığı yazmıyorsa sipariş vermeden önce WhatsApp’tan sorabilirsiniz. Yaygın ölçüler, iyileşme süresi ve deniz sorusu [Göbek Piercing](/blog/gobek-piercing) rehberinde.',
        ],
      },
    ],
    sss: [PIERCING_IADE, { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE }],
  },

  yuzuk: {
    h1: 'Kadın Yüzük Modelleri',
    baglantilar: [
      { href: '/blog/yuzuk-olcusu-nasil-belirlenir', label: 'Yüzük ölçer ve ölçü tablosu' },
      { href: '/blog/hangi-parmaga-yuzuk-takilir', label: 'Hangi parmağa takılır?' },
      { href: '/blog/yuzuk-cesitleri-ve-isimleri', label: 'Yüzük çeşitleri ve isimleri' },
      { href: '/blog/parmaga-sikisan-yuzuk-nasil-cikarilir', label: 'Sıkışan yüzük nasıl çıkar?' },
      { href: '/blog/altin-mi-gumus-mu-yakisir', label: 'Altın mı gümüş mü yakışır?' },
      { href: '/blog/tas-kesimleri-ve-isimleri', label: 'Taş kesimleri ve isimleri' },
    ],
    baslik: 'Yüzük seçerken',
    bolumler: [
      {
        baslik: 'Yüzük ölçüsü',
        paragraflar: [
          'Ölçülü modellerde numaranızı bilmeniz gerekir. Elinizdeki yüzüğü ekrana koyup numarasını okuyabilir ya da parmak çevrenizi ölçüp tablodan bakabilirsiniz: [Yüzük Ölçüsü Nasıl Alınır?](/blog/yuzuk-olcusu-nasil-belirlenir). Ölçüsünden emin değilseniz ayarlanabilir modelleri seçin. Yüzüğün hangi parmağa takıldığını ve anlamını [Hangi Parmağa Yüzük Takılır?](/blog/hangi-parmaga-yuzuk-takilir) yazısında anlattık.',
        ],
      },
      {
        baslik: 'Ayarlanabilir yüzük nasıl takılır?',
        paragraflar: [
          'Ayarlanabilir yüzüğün arkası açıktır. Parmağınıza geçirip iki ucu hafifçe birbirine yaklaştırın ya da açın; bir kez oturduktan sonra ayarı değiştirmeyin, sık açıp kapatmak metali yorar.',
        ],
      },
      {
        baslik: 'Malzeme ve bakım',
        paragraflar: [
          'Bu sayfada 316L paslanmaz çelik ve kaplama pirinç yüzükler bir arada; malzeme her kartta yazar. Yüzük suya, sabuna ve sürtünmeye en çok maruz kalan takıdır. Kaplama modelleri el yıkarken ve temizlik yaparken çıkarın. Farkını [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında karşılaştırdık.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Yüzük parmakta iz bırakır mı?',
        cevap: 'Kaplama pirinç yüzüklerde kaplama aşındığında alttaki pirinç ter ve kremle tepkimeye girip ciltte yeşilimsi bir iz bırakabilir; iz sabunla çıkar. 316L çelikte bu beklenmez. Ayrıntılar [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında.',
      },
      {
        soru: 'Yüzük ölçüsü bilinmeden hediye alınır mı?',
        cevap: 'Ayarlanabilir bir model seçerseniz alınır. Ölçülü model için kişinin taktığı bir yüzüğün iç çapını ölçmeniz yeterlidir; çapa göre numara tablosu [Yüzük Ölçüsü Nasıl Alınır?](/blog/yuzuk-olcusu-nasil-belirlenir) rehberinde.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  halhal: {
    h1: 'Halhal Modelleri',
    giris: 'Boncuklu halhallar: deniz yıldızı, deniz kabuğu, balık ve göz figürlü ayak bileklikleri.',
    baglantilar: [
      { href: '/kategori/bileklik', label: 'Tüm bileklikler' },
      { href: '/blog/halhal-hangi-ayaga-takilir', label: 'Halhal hangi ayağa takılır?' },
      { href: '/blog/nazar-boncugu-takisi', label: 'Nazar boncuğu nereye takılır?' },
    ],
    baslik: 'Halhal seçerken',
    bolumler: [
      {
        baslik: 'Ölçü ve malzeme',
        paragraflar: [
          'Halhal ayak bileğine takılır; ayak bilekliği olarak da geçer. Ölçü ürün sayfasında yazmıyorsa sipariş vermeden önce WhatsApp’tan sorabilirsiniz. Her kartta malzeme yazar. Bilek ölçüsünün nasıl alındığı [Halhal Hangi Ayağa Takılır?](/blog/halhal-hangi-ayaga-takilir) rehberinde.',
          'Boncuk ve doğal taş yüzeyler suyla uzun temasta matlaşabilir. Deniz ve havuzdan önce çıkarmanızı, kuru bir bezle silmenizi öneririz.',
        ],
      },
    ],
    sss: [{ soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE }],
  },

  erkek: {
    h1: 'Erkek Takı Modelleri',
    baglantilar: [
      { href: '/kategori/erkek-bileklik', label: 'Erkek bileklik' },
      { href: '/kategori/erkek-kolye', label: 'Erkek kolye' },
      { href: '/koleksiyon/erkek-celik-takilar', label: 'Erkek çelik takılar seçkisi' },
      { href: '/blog/kolye-zinciri-kac-santim-olmali', label: 'Zincir uzunluğu rehberi' },
      { href: '/blog/erkek-kolye-bileklik-olcusu', label: 'Erkek kolye ve bileklik ölçüsü' },
      { href: '/blog/erkek-kupe-hangi-kulaga-takilir', label: 'Erkek küpe hangi kulağa?' },
      { href: '/blog/erkek-taki-nasil-kombinlenir', label: 'Erkek takı nasıl kombinlenir?' },
    ],
    baslik: 'Erkek takısı seçerken',
    bolumler: [
      {
        // Satıştaki 31 erkek ürününün verisiyle denetlendi (22 Ara 2026).
        baslik: 'Ölçü ve malzeme',
        paragraflar: [
          'Bu sayfadaki bütün modeller 316L paslanmaz çeliktir. Bilekliklerin uzunluğu 19 cm, kolyelerin zinciri 60 cm’dir. Küpeler sıkıştırmalıdır ve çift olarak gönderilir.',
        ],
      },
    ],
    sss: [
      { soru: 'Çelik takı kararır mı?', cevap: KARARIR_MI_CELIK },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  /*
   * 22 Ara 2026 — çok aranan altı sayfa (lib/catalog/categories CIP_SAYFALARI,
   * ERKEK_SAYFALARI). Ölçü ve malzeme cümleleri satıştaki ürünlerin verisiyle
   * denetlendi: 11 erkek bileklik 19 cm, 20 erkek kolye 60 cm, hepsi 316L çelik;
   * 7 şahmeran bileklik kaplama pirinç; 7 tragus modeli 316L çelik.
   */
  'erkek-bileklik': {
    h1: 'Erkek Bileklik Modelleri',
    giris: '316L paslanmaz çelik erkek bileklikler: gurmet, figaro, örgü ve halka zincir, 19 cm.',
    baglantilar: [
      { href: '/kategori/erkek-kolye', label: 'Erkek kolye' },
      { href: '/kategori/erkek', label: 'Tüm erkek takıları' },
      { href: '/blog/celik-bileklik-nasil-secilir', label: 'Bilek ölçüsü rehberi' },
      { href: '/blog/erkek-kolye-bileklik-olcusu', label: 'Erkek kolye ve bileklik ölçüsü' },
      { href: '/blog/erkek-taki-nasil-kombinlenir', label: 'Erkek takı nasıl kombinlenir?' },
    ],
    baslik: 'Erkek bileklik seçerken',
    bolumler: [
      {
        baslik: 'Zincir türleri',
        paragraflar: [
          `${GURMET_FIGARO} Halka zincirde yuvarlak ya da oval halkalar aynı boyda sıralanır; burgulu modelde halkaların yüzeyi bükümlüdür. İnce örgü zincirde halkalar sık dizilir ve bileklik bilekte ip gibi durur.`,
        ],
      },
      {
        baslik: 'Bilek ölçüsü',
        paragraflar: [
          'Bileğinizi mezurayla ölçüp 1,5–2 cm ekleyin. Bu sayfadaki modeller 19 cm’dir; bu boy, çevresi 17–17,5 cm olan bileğe rahat oturur. Bileğiniz bundan kalınsa sipariş vermeden önce WhatsApp’tan sorabilirsiniz. Ölçümün adımları [Bileklik Ölçüsü Nasıl Alınır?](/blog/celik-bileklik-nasil-secilir) rehberinde.',
        ],
      },
      {
        baslik: 'Malzeme ve bakım',
        paragraflar: [
          `Bu sayfadaki bilekliklerin hepsi 316L paslanmaz çeliktir. Gümüş renkli çelik modellerde renk genellikle çeliğin kendi parlatılmış yüzeyidir. Malzemenin ayrıntıları [Paslanmaz Çelik Takı Nedir?](/blog/paslanmaz-celik-taki-nedir) rehberinde.`,
          BAKIM,
        ],
      },
    ],
    sss: [
      { soru: 'Erkek çelik bileklik kararır mı?', cevap: KARARIR_MI_CELIK },
      {
        soru: 'Erkek bileklik hangi kola takılır?',
        cevap:
          'Bağlayıcı bir kural yoktur. Saat takıyorsanız bilekliği öteki kola takmak iki çelik yüzeyin birbirine sürtünmesini önler. Yazı yazdığınız kolda bileklik masaya daha sık değer; bu sizi rahatsız ederse öteki kolu seçebilirsiniz.',
      },
      {
        soru: 'Erkek bileklik kaç cm olmalı?',
        cevap: 'Bilek çevrenize 1,5–2 cm ekleyin. Çevresi 17 cm olan bilek için 18,5–19 cm, 18 cm olan bilek için 19,5–20 cm uygundur. Bu sayfadaki modeller 19 cm’dir.',
      },
      {
        soru: 'Bilekliğin takımı olan kolye var mı?',
        cevap: 'Gurmet, figaro, örgü ve halka zincirlerin kolyeleri de var; hepsi [Erkek Kolye Modelleri](/kategori/erkek-kolye) sayfasında.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  'erkek-kolye': {
    h1: 'Erkek Kolye Modelleri',
    giris: '316L paslanmaz çelik erkek kolyeler: gurmet, figaro, başak ve halka zincir, 60 cm.',
    baglantilar: [
      { href: '/kategori/erkek-bileklik', label: 'Erkek bileklik' },
      { href: '/kategori/erkek', label: 'Tüm erkek takıları' },
      { href: '/blog/kolye-zinciri-kac-santim-olmali', label: 'Zincir uzunluğu rehberi' },
      { href: '/blog/zincir-modelleri-ve-isimleri', label: 'Zincir modelleri ve isimleri' },
      { href: '/blog/erkek-kolye-bileklik-olcusu', label: 'Erkek kolye ve bileklik ölçüsü' },
      { href: '/blog/erkek-taki-nasil-kombinlenir', label: 'Erkek takı nasıl kombinlenir?' },
    ],
    baslik: 'Erkek kolye seçerken',
    bolumler: [
      {
        baslik: 'Zincir türleri',
        paragraflar: [
          `${GURMET_FIGARO} Başak zincirde halkalar buğday başağı gibi iç içe örülür ve zincir yuvarlak durur. Halka zincirde oval ya da burgulu halkalar aynı boyda sıralanır.`,
          'Erkek zincir seçerken önce kalınlığa bakın: ince örgü ve ince başak zincir gömleğin altında az yer kaplar, kalın gurmet ve kalın başak giysinin üstünde de görünür.',
        ],
      },
      {
        baslik: '60 cm zincir nerede durur?',
        paragraflar: [
          'Bu sayfadaki kolyelerin zinciri 60 cm’dir ve göğüs hizasına iner. Boynunuz kalınsa aynı zincir biraz daha yukarıda durur. Boylar arasındaki farkı [Kolye Zinciri Kaç cm Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde tabloyla anlattık.',
        ],
      },
      {
        baslik: 'Malzeme ve bakım',
        paragraflar: [
          'Bu sayfadaki kolyelerin hepsi 316L paslanmaz çeliktir. Gümüş renkli çelik modellerde renk genellikle çeliğin kendi parlatılmış yüzeyidir. Malzemenin ayrıntıları [Paslanmaz Çelik Takı Nedir?](/blog/paslanmaz-celik-taki-nedir) rehberinde.',
          BAKIM,
        ],
      },
    ],
    sss: [
      { soru: 'Erkek çelik kolye kararır mı?', cevap: KARARIR_MI_CELIK },
      {
        soru: 'Erkek kolye kaç cm olmalı?',
        cevap: '50 cm zincir köprücük kemiğinin altında, 60 cm zincir göğüs hizasında durur. Yakası açık giysilerde 50 cm de görünür; gömlek ve kazak üstüne takılacaksa 60 cm daha rahattır. Bu sayfadaki modeller 60 cm’dir.',
      },
      { soru: 'Çelik kolye alerji yapar mı?', cevap: ALERJI_CELIK },
      { soru: 'Çelik kolye suya dayanıklı mı?', cevap: SUYA_DAYANIKLI },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  'zincir-kolye': {
    h1: 'Zincir Kolye Modelleri',
    giris: 'Uçsuz ve ince uçlu zincir kolyeler: İtalyan, yılan, arpa, gurmet ve figaro.',
    baglantilar: [
      { href: '/kategori/kolye', label: 'Tüm kolyeler' },
      { href: '/kategori/erkek-kolye', label: 'Erkek kolye' },
      { href: '/blog/kolye-zinciri-kac-santim-olmali', label: 'Zincir uzunluğu rehberi' },
      { href: '/blog/zincir-modelleri-ve-isimleri', label: 'Zincir modelleri ve isimleri' },
      { href: '/blog/kolye-dugumu-nasil-acilir', label: 'Kolye düğümü nasıl açılır?' },
      { href: '/blog/katmanli-kolye-nasil-takilir', label: 'Katmanlı kolye nasıl takılır?' },
      { href: '/blog/kolye-nasil-kisaltilir', label: 'Uzun kolye nasıl kısaltılır?' },
      { href: '/blog/choker-kolye-nedir', label: 'Choker kolye kaç cm?' },
    ],
    baslik: 'Zincir kolye seçerken',
    bolumler: [
      {
        baslik: 'Zincir türleri',
        paragraflar: [
          'İtalyan zincir yassıdır; sık dizilmiş ince halkalar şerit gibi düz durur ve ışığı yansıtır. Yılan zincir yuvarlak ve pürüzsüzdür, halkaları dışarıdan ayırt edilmez. Arpa zincirde kısa, dolgun halkalar iç içe örülür. On iki türün çizimi [Zincir Modelleri ve İsimleri](/blog/zincir-modelleri-ve-isimleri) rehberinde.',
          `${GURMET_FIGARO} Bu iki tür ağırlıkla erkek modellerinde.`,
        ],
      },
      {
        baslik: 'Uzunluk ve katmanlı kullanım',
        paragraflar: [
          `${ZINCIR_OLCUSU} 45 cm zincir çoğu kişide köprücük kemiğinin altına iner; 55–60 cm göğüs hizasında durur. İki zinciri üst üste takacaksanız aralarında en az 5 cm bırakın, yoksa birbirine dolanır. Dolandıysa: [Kolye Düğümü Nasıl Açılır?](/blog/kolye-dugumu-nasil-acilir)`,
        ],
      },
      {
        baslik: 'Yassı zincirin bakımı',
        paragraflar: [
          `İtalyan zincir ve öteki yassı zincirler sert bükülürse iz kalabilir. Katlamadan, düz ya da geniş bir halka hâlinde saklayın; uyurken çıkarın. ${BAKIM}`,
        ],
      },
    ],
    sss: [
      {
        soru: 'Zincir kolye kararır mı?',
        cevap: 'Malzemeye bağlıdır. 316L çelik zincir kolay kararmaz; altın renkli modellerde yüzey kaplaması zamanla incelebilir. Malzeme her ürünün kartında ve sayfasında yazar. Ayrıntılar [Çelik Takı Kararır mı?](/blog/celik-taki-kararir-mi) rehberinde.',
      },
      {
        soru: 'İtalyan zincir kolye nedir?',
        cevap: 'Yassı ve esnek bir zincir türüdür. İnce halkalar o kadar sık dizilir ki kolye ince bir metal şerit gibi görünür. Adı zincirin biçimini anlatır; ürünün İtalya’da yapıldığı anlamına gelmez.',
      },
      {
        soru: 'Zincir kolyeye uç takılır mı?',
        cevap: 'Yılan ve ince zincirlere, halkası zincirden geçecek genişlikteki uçlar takılabilir. Yassı İtalyan zincir uçsuz kullanım içindir; ağır bir uç zinciri büker.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  'kalp-kolye': {
    h1: 'Kalpli Kolye Modelleri',
    giris: 'Kalpli kolyeler: taşlı, kanatlı, inci detaylı ve üzerinde harf olan modeller.',
    baglantilar: [
      { href: '/kategori/kolye', label: 'Tüm kolyeler' },
      { href: '/koleksiyon/sevgiliye-hediye-taki', label: 'Sevgiliye hediye takılar' },
      { href: '/koleksiyon/harf-kolye', label: 'Harf kolye' },
      { href: '/blog/taki-sembolleri-ve-anlamlari', label: 'Sembollerin anlamı' },
    ],
    baslik: 'Kalpli kolye seçerken',
    bolumler: [
      {
        baslik: 'Kalp figürü ne anlatır?',
        paragraflar: [
          'Kalp, sevginin en bilinen simgesidir. Kalpli kolye çoğunlukla sevgiliye ya da eşe alınır; anneye, kardeşe ve arkadaşa verildiğinde de aynı duyguyu taşır. Ölçü bilmeniz gerekmediği için hediye olarak yüzükten daha kolay seçilir.',
        ],
      },
      {
        baslik: 'Malzeme',
        paragraflar: [
          'Bu sayfada 316L paslanmaz çelik ve kaplama pirinç modeller bir arada olabilir; malzeme her kartta yazar. İki malzemenin farkı [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında. Zirkon taşlı modellerde taş gerçek pırlanta değildir.',
        ],
      },
      {
        baslik: 'Zincir uzunluğu',
        paragraflar: [
          `${ZINCIR_OLCUSU} 45 cm zincirde kalp köprücük kemiğinin altında durur. Ölçüler [Kolye Zinciri Kaç cm Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde.`,
        ],
      },
    ],
    sss: [
      {
        soru: 'Kalpli kolye kime hediye edilir?',
        cevap: 'Sevgiliye ve eşe olduğu kadar anneye, kız kardeşe ve yakın arkadaşa da verilir. Hediye için derlediğimiz modeller [Sevgiliye Hediye Takılar](/koleksiyon/sevgiliye-hediye-taki) seçkisinde.',
      },
      {
        soru: 'Kalpli kolyede harf olur mu?',
        cevap: 'Kalp harf kolyelerde harf kalbin üzerindedir. Harfler hazır seçeneklerdir, isim yazımı yapılmaz. Bütün harfler [Harf Kolye](/koleksiyon/harf-kolye) seçkisinde.',
      },
      {
        soru: 'Hediye notu eklenebilir mi?',
        cevap: 'Evet. Ödeme adımındaki "Hediye Notu" alanına yazdığınız not paketin içine konur; ücretsizdir. Her sipariş hediye kutusunda gönderilir.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  'sahmeran-bileklik': {
    h1: 'Şahmeran Bileklik Modelleri',
    giris: 'Şahmeran bileklikler: bilekten parmağa uzanan yüzüklü el zinciri modelleri.',
    baglantilar: [
      { href: '/kategori/bileklik', label: 'Tüm bileklikler' },
      { href: '/blog/sahmeran-bileklik-nedir', label: 'Şahmeran bileklik rehberi' },
    ],
    baslik: 'Şahmeran bileklik seçerken',
    bolumler: [
      {
        baslik: 'Şahmeran bileklik nedir?',
        paragraflar: [
          'Bilekteki zincirin elin üstünden geçip parmağa bağlandığı bilekliktir; yüzüklü bileklik, el zinciri ve el üstü bileklik adlarıyla da satılır. Adını, belden yukarısı kadın, aşağısı yılan olarak anlatılan Şahmeran’dan alır. Efsanenin en bilinen anlatımlarından biri Mersin’in Tarsus ilçesinde geçer; mağazamız da Mersin’de. Hikâyesini ve takının anlamını [Şahmeran Bileklik Nedir?](/blog/sahmeran-bileklik-nedir) rehberinde yazdık.',
        ],
      },
      {
        baslik: 'Nasıl takılır?',
        paragraflar: [
          'Önce yüzüğü ya da zincir halkayı parmağınıza geçirin, sonra bilekliği bileğinizde kapatın. Elinizi yumruk yapın: zincir parmağı çekmiyorsa boyu doğrudur, elin üstünde sarkıyorsa bilekteki ayar zincirini bir halka daraltın.',
          'Zincirin uzunluğu ve yüzüğün ölçüsü ürün sayfasında yazmıyorsa sipariş vermeden önce WhatsApp’tan sorabilirsiniz.',
        ],
      },
      {
        baslik: 'Malzeme ve bakım',
        paragraflar: [
          'Bu sayfadaki modeller kaplama pirinçtir (bijuteri); altın ya da gümüş değildir. İnce zincir giysiye ve saça takılabildiği için uyurken ve spor yaparken çıkarmanızı öneririz. Su, parfüm ve krem kaplamayı yıpratır; takıyı kuru bir bezle silip kutusunda saklayın.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Şahmeran bileklik hangi parmağa takılır?',
        cevap: 'Çoğunlukla orta parmağa takılır; zincir böylece elin üstünde ortada durur. Yüzüğün ölçüsü uygunsa yüzük parmağı da olur. Bağlayıcı bir kural yoktur.',
      },
      {
        soru: 'Şahmeran takmak ne anlama gelir?',
        cevap: 'Şahmeran efsanelerde bilginin ve şifanın sahibi olarak anlatılır. Takının kendisine yüklenmiş tek bir anlam yoktur: bilgelik simgesi olarak da, yalnız el üstünü süslediği için de takılır. Efsanenin özeti [Şahmeran Bileklik Nedir?](/blog/sahmeran-bileklik-nedir) rehberinde.',
      },
      {
        soru: 'Çelik şahmeran bileklik var mı?',
        cevap: 'Bu sayfadaki şahmeran modelleri kaplama pirinçtir. Yalnız çelik bileklik arıyorsanız [Çelik Bileklik Modelleri](/kategori/celik-bileklik) sayfasına bakabilirsiniz.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  'inci-kolye': {
    h1: 'İnci Kolye Modelleri',
    giris: 'İnci detaylı kolyeler: inci dizili, tek incili ve mineli çiçek modelleri, 316L çelik zincir.',
    baglantilar: [
      { href: '/kategori/kolye', label: 'Tüm kolyeler' },
      { href: '/kategori/tasli-kolye', label: 'Taşlı kolye' },
      { href: '/kategori/kalp-kolye', label: 'Kalpli kolye' },
      { href: '/blog/kolye-zinciri-kac-santim-olmali', label: 'Zincir uzunluğu rehberi' },
      { href: '/blog/hangi-yakaya-hangi-kolye', label: 'Hangi yakaya hangi kolye?' },
      { href: '/blog/gercek-inci-nasil-anlasilir', label: 'Gerçek inci nasıl anlaşılır?' },
    ],
    baslik: 'İnci kolye seçerken',
    bolumler: [
      {
        baslik: 'Bu sayfadaki modeller',
        paragraflar: [
          'İki sıralı modellerde üstte küçük inci dizisi, altta nazar boncuklu ve taşlı zincir durur. Kilitli ve asimetrik zincir modellerinde inci, sarkan ince zincirin ucundadır. Mineli çiçek modellerinde inciler madalyonun üzerinde küçük bir ayrıntıdır; tek incili modelde ince zincirin ortasında bir inci bulunur.',
        ],
      },
      {
        baslik: 'Doğal inci, kültür incisi, takı incisi',
        paragraflar: [
          'Doğal inci istiridyenin kendiliğinden oluşturduğu incidir ve çok az bulunur. Kültür incisi istiridye çiftliklerinde yetiştirilir. Takı incisi ise cam ya da reçine boncuğun sedef görünümlü kaplanmasıyla yapılır. Sitemizdeki inciler takı incisidir; doğal ya da kültür incisi olarak satılmaz.',
        ],
      },
      {
        baslik: 'İnci kolyenin bakımı',
        paragraflar: [
          'İncinin yüzeyi metalden yumuşaktır; parfüm, saç spreyi ve krem onu matlaştırır. Kolyeyi en son takın, ilk çıkarın. Nemli yumuşak bezle silip kurulayın, duş, deniz ve havuzdan önce çıkarın. Sert taşlı takılarla aynı kutuya koymayın, inci çizilebilir.',
        ],
      },
    ],
    sss: [
      {
        soru: 'İnci kolye kaç cm olmalı?',
        cevap: 'Zincir uzunluğu yazan inci kolyelerimiz 45 cm’dir ve köprücük kemiğinin altında durur. Boyların karşılaştırması [Kolye Zinciri Kaç cm Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde.',
      },
      {
        soru: 'İnci kolye kararır mı?',
        cevap: 'Zincir 316L paslanmaz çeliktir ve kolay kararmaz. Takı incisinin yüzeyi ise parfüm, krem ve terle zamanla matlaşabilir ya da sararabilir. Takmadan önce parfümün kurumasını beklemek bunu geciktirir.',
      },
      {
        soru: 'İnci kolye nasıl kombinlenir?',
        cevap: 'Tek incili ince kolye V yakayla ve askılı giysiyle, inci dizili iki sıralı kolye düz renk ve sade yakayla kullanılır. İnci dizisini ince bir zincir kolyeyle birlikte takacaksanız boylar arasında en az 5 cm bırakın.',
      },
      {
        soru: 'İnci kolye kime hediye edilir?',
        cevap: 'Anneye, eşe, kız kardeşe ve mezun olan bir arkadaşa verilir. İnci, haziran ayının doğum taşı sayılır; haziran doğumlular için de seçilir. Her sipariş hediye kutusunda gönderilir.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },
  'halka-kupe': {
    h1: 'Halka Küpe Modelleri',
    giris: 'Halka küpeler: ince, kalın, üçlü, taşlı ve set modeller; 316L çelik ve kaplama pirinç.',
    baglantilar: [
      { href: '/kategori/kupe', label: 'Tüm küpeler' },
      { href: '/koleksiyon/celik-halka-kupe', label: 'Çelik halka küpe' },
      { href: '/kategori/vintage-kupe', label: 'Vintage küpe' },
      { href: '/blog/celik-kupe-nasil-secilir', label: 'Küpe seçme rehberi' },
      { href: '/blog/kupe-cesitleri-ve-isimleri', label: 'Küpe çeşitleri ve arkaları' },
      { href: '/blog/vintage-kupe-nedir', label: 'Vintage küpe nedir?' },
      { href: '/blog/yuz-sekline-gore-kupe', label: 'Hangi yüze hangi küpe?' },
    ],
    baslik: 'Halka küpe seçerken',
    bolumler: [
      {
        baslik: 'Halka çapı nasıl seçilir?',
        paragraflar: [
          '10–12 mm çevresindeki küçük halkalar kulak memesine yakın durur ve saça az dolanır. 15–20 mm, her gün takılan ama görünen bir aralıktır. 30 mm ve üzeri halkalar yakaya, atkıya ve saça daha çok değer.',
          'Alışkın olduğunuz çapı bulmak için elinizdeki bir halkayı düz bir yere koyup dış kenardan dış kenara ölçün. Çapı ürün sayfasında yazmayan modeli WhatsApp’tan sorabilirsiniz.',
        ],
      },
      {
        baslik: 'İnce, kalın, üçlü ve set modeller',
        paragraflar: [
          'İnce halka hafiftir; aynı çapta kalın halka kulakta daha ağır durur. Üçlü modelde üç halka tek küpede birleşir, tek delikle birkaç küpe takılmış gibi görünür. Setlerde birden çok parça bulunur; kulağında iki ya da üç delik olanlar parçaları birlikte takabilir.',
        ],
      },
      {
        baslik: 'Malzeme ve kilit',
        paragraflar: [
          'Bu sayfada 316L paslanmaz çelik ve kaplama pirinç modeller bir arada; malzeme her kartta yazar. Yalnız çelik olanlar [Çelik Halka Küpe](/koleksiyon/celik-halka-kupe) seçkisinde. Kulak deliğinden geçen çubuk tenle sürekli temastadır, alerjiniz varsa malzemeye ayrıca bakın: [Çelik Takı Zararlı mı?](/blog/celik-taki-saglikli-mi). Kilit türlerini [Çelik Küpe Nasıl Seçilir?](/blog/celik-kupe-nasil-secilir) rehberinde karşılaştırdık.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Halka küpe kaç mm olmalı?',
        cevap: 'Her gün takmak için 10–20 mm, uzaktan da görünmesi için 30 mm ve üzeri seçilir. Kulak memeniz kısaysa küçük çaplı halka memeye daha düzgün oturur.',
      },
      {
        soru: 'Halka küpeyle uyunur mu?',
        cevap: 'Çıkarmanızı öneririz. Halka yastığa ve saça takılabilir, kilidi uykuda açılabilir. Çıkarmak istemiyorsanız küçük çaplı ve sıkı kapanan bir model seçin.',
      },
      {
        soru: 'Kulağı delik olmayanlar için halka küpe var mı?',
        cevap: 'Sıkıştırmalı halka küpe kulak memesini iki yandan tutar, delik gerektirmez. Bu tipte erkek modellerimiz var: gümüş renkli ve siyah, 316L paslanmaz çelik. [Erkek](/kategori/erkek) sayfasında da görebilirsiniz.',
      },
      {
        soru: 'Küpe iade edilebilir mi?',
        cevap: `Evet. Küpe ve piercing dahil bütün ürünler teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edilebilir; yalnız kişiye özel hazırlanan ürünler bunun dışındadır.`,
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },
  'vintage-kupe': {
    h1: 'Vintage Küpe Modelleri',
    giris: 'Vintage görünümlü küpeler: kruvasan, sarmal, oval taşlı ve inci görünümlü modeller.',
    baglantilar: [
      { href: '/kategori/kupe', label: 'Tüm küpeler' },
      { href: '/kategori/halka-kupe', label: 'Halka küpe' },
      { href: '/blog/vintage-kupe-nedir', label: 'Vintage küpe nedir?' },
      { href: '/blog/yuz-sekline-gore-kupe', label: 'Hangi yüze hangi küpe?' },
      { href: '/blog/elbise-rengine-gore-taki', label: 'Elbise rengine göre takı' },
      { href: '/koleksiyon/hediye-favorileri', label: 'Hediye takılar' },
    ],
    baslik: 'Vintage küpe seçerken',
    bolumler: [
      {
        baslik: 'Yeni üretim, eski dönem biçimi',
        paragraflar: [
          'Buradaki küpeler vintage görünümlüdür: yeni üretimdir, ikinci el değildir. Kruvasan model çizgili ve bombeli bir yarım halkadır. Sarmal modelde metal kendi üzerine dolanır. Oval modellerde ortada tek renkli bir taş, çevresinde işlemeli bir çerçeve bulunur; inci görünümlü modelde taşın yerini iri bir yarım inci görünümü alır. Dönemlerin farkı [Vintage Küpe Nedir?](/blog/vintage-kupe-nedir) yazısında çizimle.',
        ],
      },
      {
        baslik: 'Büyük küpe neyle takılır?',
        paragraflar: [
          'İri küpe saçın altında kaybolur; saçı toplamak ya da kulağın arkasına almak yeter. Yakayı sade tutun, yanına iri kolye yerine ince bir zincir ya da yalnız bir yüzük takın. Kot ve beyaz tişört günlük kullanım için kolay bir başlangıçtır. Akşam için bordo ve siyah taşlı modeller düz renk elbiseyle dengelenir.',
          'Büyük modeli birkaç saat takıp çıkarmanızı öneririz; uzun süre takılan ağır küpe kulak deliğini aşağı uzatabilir.',
        ],
      },
      {
        baslik: 'Malzeme ve bakım',
        paragraflar: [
          'Malzeme her kartta yazar. Bu biçimdeki küpeler çoğunlukla kaplama pirinçtir; kaplama zamanla incelebilir. Parfümü ve kremi küpeyi takmadan önce sürün, çıkarınca kuru bezle silip kutusunda saklayın. İşlemeli çerçevenin oyuklarını kuru ve yumuşak bir fırçayla alabilirsiniz. Kaplamanın ömrü [Pirinç Takı Nedir?](/blog/pirinc-taki-nedir) yazısında, çelik modeller [Çelik Küpe](/kategori/celik-kupe) sayfasında.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Vintage küpe ne demek?',
        cevap: 'Eski bir dönemde yapılmış küpe demektir. Bugün mağazalarda satılanların çoğu vintage görünümlüdür: yeni üretilmiştir, eski dönemlerin iri, bombeli ve taşlı biçimini taşır. Bu sayfadaki modeller de yeni üretimdir.',
      },
      {
        soru: 'Vintage küpe hediye olarak alınır mı?',
        cevap: 'Küpede ölçü bilmeniz gerekmez, kulağın delik olduğunu bilmeniz yeter. Her sipariş hediye kutusunda gönderilir; ödeme adımında yazdığınız notu kutuya ekliyoruz.',
      },
      {
        soru: 'Büyük küpe kulağı ağrıtır mı?',
        cevap: 'Ağır küpe uzun süre takıldığında kulak memesini çekebilir. Geniş diskli silikon arka kullanmak ve küpeyi birkaç saat sonra çıkarmak yükü azaltır. Delikte ağrı ya da kızarıklık varsa ara verin.',
      },
      {
        soru: 'Küpe iade edilebilir mi?',
        cevap: `Evet. Küpe ve piercing dahil bütün ürünler teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edilebilir; yalnız kişiye özel hazırlanan ürünler bunun dışındadır.`,
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },
  'tasli-kolye': {
    h1: 'Taşlı Kolye Modelleri',
    giris: 'Zirkon taşlı kolyeler: kalp, yonca, damla, güneş ve kelebek; 316L çelik ve kaplama pirinç.',
    baglantilar: [
      { href: '/kategori/kolye', label: 'Tüm kolyeler' },
      { href: '/kategori/inci-kolye', label: 'İnci kolye' },
      { href: '/kategori/kalp-kolye', label: 'Kalpli kolye' },
      { href: '/koleksiyon/ay-yildiz-gunes-takilari', label: 'Ay, yıldız ve güneş' },
      { href: '/blog/zirkon-tas-nedir', label: 'Zirkon taş nedir?' },
      { href: '/blog/dogum-taslari', label: 'Aylara göre doğum taşları' },
      { href: '/blog/tas-kesimleri-ve-isimleri', label: 'Taş kesimleri ve isimleri' },
    ],
    baslik: 'Taşlı kolye seçerken',
    bolumler: [
      {
        baslik: 'Zirkon taş nedir?',
        paragraflar: [
          'Takıda zirkon adıyla satılan taş, laboratuvarda üretilen kübik zirkonyadır. Saydamdır ve ışığı pırlantaya benzer biçimde kırar, ama pırlanta değildir. Doğada bulunan zirkon minerali ise başka bir taştır. Bu sayfadaki ürünlerin hiçbirinde pırlanta yoktur.',
        ],
      },
      {
        baslik: 'Gövde malzemesi',
        paragraflar: [
          'Bu sayfada 316L paslanmaz çelik ve kaplama pirinç modeller bir arada; malzeme her kartta yazar. Kolyenin ne kadar dayanacağını taştan çok gövde belirler: çelik gövde pasa ve tere dayanıklıdır, pirinç gövdede kaplama zamanla incelebilir. Farkını [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında karşılaştırdık.',
        ],
      },
      {
        baslik: 'Taşlı kolyenin bakımı',
        paragraflar: [
          'Zirkonun parlaklığını en çok krem, sabun ve ten yağı azaltır. Ilık suyla nemlendirdiğiniz yumuşak bezle silip kurulayın. Diş macunu, karbonat ve sirke kaplamayı çizer ya da matlaştırır, kullanmayın. Taşlar küçük tırnaklarla tutulur; kolyeyi ucundan çekerek çıkarmayın.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Zirkon ile pırlanta arasındaki fark nedir?',
        cevap: 'Pırlanta kesilmiş elmastır ve bilinen en sert mineraldir. Takıda kullanılan kübik zirkonya laboratuvarda üretilir, elmastan yumuşaktır ve yıllar içinde çizilebilir. Görünüşleri benzer, fiyatları çok farklıdır.',
      },
      {
        soru: 'Zirkon taşlı kolye kararır mı?',
        cevap: 'Taşın kendisi kolay kararmaz; üzerinde biriken krem ve yağ parlaklığını azaltır, silince açılır. Renk değişimi çoğunlukla gövdededir: kaplama pirinçte kaplama incelebilir, 316L çelik kolay kararmaz.',
      },
      {
        soru: 'Taşlı kolye her gün takılır mı?',
        cevap: 'Çelik gövdeli, taşı yüzeye yakın duran modeller her gün takılabilir. Sallantılı ve çok taşlı modeller giysiye daha kolay takılır; duştan ve uykudan önce çıkarın.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },
  'kelepce-bileklik': {
    h1: 'Kelepçe Bileklik Modelleri',
    giris: 'Kelepçe bileklikler: düz, dalgalı, mineli ve kelebek figürlü; 316L çelik ve kaplama pirinç.',
    baglantilar: [
      { href: '/kategori/bileklik', label: 'Tüm bileklikler' },
      { href: '/kategori/celik-bileklik', label: '316L çelik bileklikler' },
      { href: '/blog/celik-bileklik-nasil-secilir', label: 'Bilek ölçüsü rehberi' },
      { href: '/blog/bileklik-cesitleri-ve-isimleri', label: 'Bileklik çeşitleri ve isimleri' },
      { href: '/blog/bileklik-tek-elle-nasil-takilir', label: 'Tek elle nasıl takılır?' },
      { href: '/blog/kunye-bileklik-nedir', label: 'Künye bileklik nedir?' },
    ],
    baslik: 'Kelepçe bileklik seçerken',
    bolumler: [
      {
        baslik: 'Kelepçe bileklik nedir?',
        paragraflar: [
          'Kelepçe, zinciri olmayan sert bilekliktir. Ucu açık modeller bileğe yandan takılır. Menteşeli modeller açılır ve bilekte kapanır. Kapalı halka biçimindeki bilezikler ise elden geçirilir. Zincir bileklikten farkı, bilekte dönse de biçimini korumasıdır.',
        ],
      },
      {
        baslik: 'Ölçü nasıl okunur?',
        paragraflar: [
          'Kelepçe ve bilezikte mm ile verilen ölçü iç çaptır. 60 mm iç çap 18,8 cm, 65 mm iç çap 20,4 cm iç çevre demektir. Ucu açık ve menteşeli modelde bilek çevrenize 1,5–2 cm ekleyip bu sayıyla karşılaştırın. Kapalı bilezikte bilek değil, elin en geniş yeri ölçülür: [Bileklik Ölçüsü Nasıl Alınır?](/blog/celik-bileklik-nasil-secilir)',
        ],
      },
      {
        baslik: 'Malzeme ve bakım',
        paragraflar: [
          `Bu sayfada 316L paslanmaz çelik ve kaplama pirinç modeller bir arada; malzeme her kartta yazar. Mineli yüzey sert darbede çatlayabilir, mineli modeli spor yaparken ve temizlikte çıkarın. ${BAKIM}`,
        ],
      },
    ],
    sss: [
      {
        soru: 'Kelepçe ile bilezik arasındaki fark nedir?',
        cevap: 'Bilezik kapalı bir halkadır ve elden geçirilerek takılır. Kelepçenin ucu açıktır ya da menteşesi vardır, bileğe doğrudan takılır. Günlük dilde iki ad birbirinin yerine de kullanılır.',
      },
      {
        soru: 'Kelepçe bileklik bileği sıkar mı?',
        cevap: 'İç çevresi bilek çevrenizden 1,5–2 cm geniş olan model sıkmaz. Ucu açık modeller hafifçe açılıp kapanarak oturur; ayarı bir kez yapıp öyle bırakın, sık sık bükmek metali yorar.',
      },
      {
        soru: 'Birkaç kelepçe birlikte takılır mı?',
        cevap: 'Takılır. Metal yüzeyler birbirine sürtündüğü için kaplama modellerde kaplama daha çabuk incelir. Çelik ve kaplama modeli ayrı kollara takabilirsiniz.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },
  'tragus-piercing': {
    h1: 'Tragus Piercing Modelleri',
    giris: '316L paslanmaz çelik tragus piercing ve küpe modelleri: çiçek, kedi, çengelli iğne.',
    baglantilar: [
      { href: '/kategori/piercing', label: 'Tüm piercingler' },
      { href: '/kategori/gobek-piercing', label: 'Göbek piercing' },
      { href: '/blog/tragus-piercing', label: 'Tragus piercing rehberi' },
      { href: '/blog/piercing-bakimi', label: 'Piercing bakımı' },
      { href: '/blog/conch-daith-rook-piercing', label: 'Conch, daith ve rook' },
      { href: '/blog/piercing-yaptirmadan-once', label: 'Yaptırmadan önce' },
      { href: '/blog/piercing-takilari-ve-olculeri', label: 'Piercing kaç mm olmalı?' },
    ],
    baslik: 'Tragus piercing seçerken',
    bolumler: [
      {
        baslik: 'Tragus nedir?',
        paragraflar: [
          'Tragus, kulak kanalının önünde duran küçük kıkırdak çıkıntıdır. Alan dar olduğu için burada küçük figürlü ve kulağa düz oturan takılar kullanılır. Tragus küpe ile tragus piercing aynı takının iki adıdır. Acısı, iyileşme süresi, ölçüsü ve kulaklık soruları [Tragus Piercing](/blog/tragus-piercing) rehberinde.',
        ],
      },
      { baslik: 'Gövde malzemesi', paragraflar: [PIERCING_GOVDE, ILK_PIERCING] },
      {
        baslik: 'Ölçü ve bakım',
        paragraflar: [
          `Çubuğun uzunluğu ya da kalınlığı ürün sayfasında yazmıyorsa sipariş vermeden önce WhatsApp’tan sorabilirsiniz. ${BAKIM}`,
        ],
      },
    ],
    sss: [
      {
        soru: 'Tragus küpe ile piercing aynı şey mi?',
        cevap: 'Evet, ikisi de tragusa takılan takı için kullanılır. Kulak memesi küpesinden farkı gövdesinin ince ve kısa olması, arkasının düz ya da vidalı kapanmasıdır.',
      },
      PIERCING_IADE,
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  setler: {
    h1: 'Takı Setleri',
    baglantilar: [
      { href: '/koleksiyon/hediye-favorileri', label: 'Hediye Favorileri seçkisi' },
      { href: '/koleksiyon/sevgiliye-hediye-taki', label: 'Sevgiliye hediye takılar' },
      { href: '/koleksiyon/arkadasa-hediye-taki', label: 'Arkadaşa hediye takılar' },
      { href: '/blog/hangi-yakaya-hangi-kolye', label: 'Hangi yakaya hangi kolye?' },
      { href: '/blog/dogum-taslari', label: 'Aylara göre doğum taşları' },
      { href: '/blog/taki-seti-nasil-secilir', label: 'Takı seti nasıl seçilir?' },
      { href: '/blog/altin-mi-gumus-mu-yakisir', label: 'Altın mı gümüş mü yakışır?' },
      { href: '/blog/takilar-nasil-saklanir', label: 'Takılar nasıl saklanır?' },
      { href: '/blog/taki-hediyesi-nasil-secilir', label: 'Takı hediyesi nasıl seçilir?' },
      { href: '/blog/elbise-rengine-gore-taki', label: 'Elbise rengine göre takı' },
    ],
    baslik: 'Takı seti seçerken',
    bolumler: [
      {
        baslik: 'Hediye setlerinde ne var?',
        paragraflar: [
          'Hediye setlerinde kolye, bileklik ve küpe bir arada gelir. Parçalar birlikte ya da ayrı ayrı takılabilir; her parça kendi kutusunda gönderilir. Setlerde 316L çelik ve kaplama pirinç parçalar bir arada bulunabilir; parçaların malzemesi ürün sayfasında yazar.',
        ],
      },
      {
        baslik: 'Figüre göre set seçimi',
        paragraflar: [
          'Üç parçalı setlerde kolye, bileklik ve küpe aynı temayı taşır: ay ve yıldız, ay ve güneş, hilal ve yıldız, kanatlı figür, mektup ve tüy, arı ve çiçek. Kişinin sevdiği figürü biliyorsanız ondan başlayın; bilmiyorsanız altın mı gümüş renk mi taktığına bakıp rengi seçin.',
        ],
      },
      {
        baslik: 'Küpe ve yüzük setleri',
        paragraflar: [
          'Küpe setinde birden çok parça aynı kutuda gelir; ikinci ya da üçüncü kulak deliği olanlar birlikte takabilir. Yüzük setinde birkaç ince yüzük üst üste ya da farklı parmaklara takılır. Parça sayısı ürün adında ya da açıklamasında yazar.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Takı seti kime hediye edilir?',
        cevap: 'Sevgiliye, eşe, anneye, kız kardeşe ve yakın arkadaşa verilir. Kolye, bileklik ve küpeden oluşan sette yüzük bulunmadığı için ölçü bilmeniz gerekmez.',
      },
      {
        soru: 'Setteki parçalar ayrı ayrı takılır mı?',
        cevap: 'Takılır. Parçalar birbirine bağlı değildir; kolyeyi bir gün, bileklik ve küpeyi başka bir gün takabilirsiniz.',
      },
      {
        soru: 'Siparişe hediye notu eklenebilir mi?',
        cevap: 'Evet. Ödeme adımındaki "Hediye Notu" alanına yazdığınız not paketin içine konur; ücretsizdir.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },
}

export function kategoriRehberi(slug: string): KategoriRehberi | undefined {
  return KATEGORI_REHBERLERI[slug]
}

/** [metin](/yol) bağlantı yazımını düz metne çevirir (şema ve meta için). */
export function rehberDuzMetin(metin: string): string {
  return metin.replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, '$1')
}
