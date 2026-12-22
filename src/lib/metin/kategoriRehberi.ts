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
  'Takıyı duş, havuz ve deniz öncesinde çıkarmanızı öneririz; klor ve tuz uzun temasta yüzeyi, en çok da kaplamayı yıpratır. Parfüm ve kremi takıyı takmadan önce sürün. Yumuşak bir bezle silip kendi kutusunda saklamak yüzeyi çizilmeden korur.'

const KARARIR_MI_CELIK =
  '316L paslanmaz çelik, yüzeyindeki krom oksit katmanı sayesinde pirinç ya da çinko alaşımından yapılan takılara göre kolay kararmaz. Altın renkli modellerde kaplama zamanla incelebilir; bu nedenle renk için süre garantisi vermiyoruz. Ayrıntılar [Çelik Takı Kararır mı?](/blog/celik-taki-kararir-mi) rehberinde.'

const ALERJI_CELIK =
  "316L çelikte nikel bulunur ama alaşımın içinde bağlıdır. Avrupa Birliği'nin cilde uzun süre temas eden takılar için koyduğu nikel salımı sınırı haftada 0,5 µg/cm², delinmiş bölgeye takılan parçalar için 0,2 µg/cm²'dir. Nikel alerjiniz varsa kullanmadan önce dermatoloğunuza danışmanızı öneririz. Ayrıntılar [Çelik Takı Zararlı mı?](/blog/celik-taki-saglikli-mi) rehberinde."

const SUYA_DAYANIKLI =
  '316L çelik gündelik su temasında paslanmaya karşı dirençlidir; el yıkarken çıkarmanız gerekmez. Duş, deniz ve havuzdan önce çıkarmanızı öneririz: klor, tuz ve sabun kalıntısı uzun temasta yüzeyi, özellikle kaplamayı yıpratabilir. Ayrıntılar [Suya Dayanıklı Takılar](/blog/en-iyi-suya-dayanikli-takilar) rehberinde.'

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
      { href: '/koleksiyon/erkek-celik-takilar', label: 'Erkek çelik takılar' },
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
          `${ZINCIR_OLCUSU} 40–45 cm zincir boyun dibine yakın durur. 50–60 cm zincir göğüs hizasına iner ve katmanlı kullanımda alttaki kolye olur. Ölçü tablosu [Kolye Zinciri Kaç Santim Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde.`,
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
        cevap: 'Erkeklere yönelik zincir kolyeler [Erkek Çelik Takılar](/koleksiyon/erkek-celik-takilar) seçkisinde bir arada.',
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
          `Bileğinizi mezurayla ölçüp 1,5–2 cm ekleyin; bu pay bilekliğin bileğe oturmasını ama sıkmamasını sağlar. ${BILEKLIK_OLCUSU} Ayrıntılar [Çelik Bileklik Nasıl Seçilir?](/blog/celik-bileklik-nasil-secilir) rehberinde.`,
        ],
      },
      {
        baslik: 'Charm ve İtalyan bileklik',
        paragraflar: [
          'Charm bileklikte zincire kalp, yıldız, yonca gibi figürler asılır. İtalyan charm bileklik birbirine geçen küçük halkalardan oluşur ve halkaları değiştirilebilir; “İtalyan Zincir Bileklik” modellerimiz ise yassı zincirdir, halkaları değiştirilmez. Charm modelleri [Charm Bileklikler](/koleksiyon/charm-bileklikler) seçkisinde bir arada; İtalyan bilekliğin anlamını [İtalyan Bileklik Anlamı](/blog/italyan-bileklik-anlami-ne-demek-neyi-simgeler) yazısında anlattık.',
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
        cevap: 'Erkeklere yönelik zincir bileklikler [Erkek Çelik Takılar](/koleksiyon/erkek-celik-takilar) seçkisinde bir arada.',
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
      { href: '/blog/kolye-zinciri-kac-santim-olmali', label: 'Zincir uzunluğu rehberi' },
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
          `${ZINCIR_OLCUSU} 40–45 cm zincir boyun dibine yakın durur, 50–60 cm zincir göğüs hizasına iner. Ayrıntılar [Kolye Zinciri Kaç Santim Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde.`,
        ],
      },
    ],
    sss: [
      {
        soru: 'Kolyeler kararır mı?',
        cevap: '316L çelik kolyeler kolay kararmaz; kaplama pirinç kolyelerde kaplama zamanla incelebilir. Renk için süre garantisi vermiyoruz. Ayrıntılar [Kararmayan Takı Nasıl Anlaşılır?](/blog/kararmayan-taki-nasil-anlasilir) rehberinde.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  bileklik: {
    h1: 'Bileklik Modelleri',
    baglantilar: [
      { href: '/kategori/celik-bileklik', label: '316L çelik bileklikler' },
      { href: '/koleksiyon/charm-bileklikler', label: 'Charm bileklikler' },
      { href: '/kategori/halhal', label: 'Halhal modelleri' },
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
          `Bileğinizi mezurayla ölçüp 1,5–2 cm ekleyin. ${BILEKLIK_OLCUSU} Ayrıntılar [Çelik Bileklik Nasıl Seçilir?](/blog/celik-bileklik-nasil-secilir) ve [Charm Bileklik Nedir?](/blog/charm-bileklik-nedir) rehberlerinde.`,
        ],
      },
    ],
    sss: [
      {
        soru: 'Bileklikler kararır mı?',
        cevap: '316L çelik bileklikler kolay kararmaz; kaplama pirinç bilekliklerde kaplama zamanla incelebilir. Renk için süre garantisi vermiyoruz. Ayrıntılar [Çelik Takı Kararır mı?](/blog/celik-taki-kararir-mi) rehberinde.',
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  kupe: {
    h1: 'Küpe Modelleri',
    baglantilar: [
      { href: '/kategori/celik-kupe', label: '316L çelik küpeler' },
      { href: '/blog/celik-kupe-nasil-secilir', label: 'Küpe seçme rehberi' },
    ],
    baslik: 'Küpe seçerken',
    bolumler: [
      {
        baslik: 'Çelik mi, kaplama mı?',
        paragraflar: [
          'Bu sayfada 316L paslanmaz çelik ve kaplama pirinç küpeler bir arada. Her kartta malzeme yazar; Filtrele bölümünden listeyi daraltabilirsiniz. Yalnız çelik küpeleri [Çelik Küpe Modelleri](/kategori/celik-kupe) sayfasında topladık. Kulak kıkırdağı, dudak ve göbek için modeller [Çelik Piercing](/kategori/piercing) sayfasında.',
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
      { href: '/kategori/celik-kupe', label: '316L çelik küpeler' },
    ],
    baslik: 'Piercing seçerken',
    bolumler: [
      {
        baslik: 'Gövde malzemesi',
        paragraflar: [
          PIERCING_GOVDE,
          `${ILK_PIERCING} Altın renkli modellerde renk yüzey kaplamasından gelir ve zamanla incelebilir.`,
        ],
      },
    ],
    sss: [PIERCING_IADE, { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE }],
  },

  'gobek-piercing': {
    h1: 'Göbek Piercing Modelleri',
    giris: '316L paslanmaz çelik göbek piercing modelleri: kelebek, yıldız, çiçek ve sallantılı.',
    baglantilar: [{ href: '/kategori/piercing', label: 'Tüm piercingler' }],
    baslik: 'Göbek piercing seçerken',
    bolumler: [
      { baslik: 'Gövde malzemesi', paragraflar: [PIERCING_GOVDE, ILK_PIERCING] },
      {
        baslik: 'Model ve ölçü',
        paragraflar: [
          'Sallantılı modellerde figür aşağı sarkar, ötekilerde gövdenin ucunda sabit durur. Renk ve taş bilgisi ürün sayfasında yazar. Çubuğun uzunluğu ya da kalınlığı yazmıyorsa sipariş vermeden önce WhatsApp’tan sorabilirsiniz.',
        ],
      },
    ],
    sss: [PIERCING_IADE, { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE }],
  },

  yuzuk: {
    h1: 'Yüzük Modelleri',
    baglantilar: [{ href: '/blog/yuzuk-olcusu-nasil-belirlenir', label: 'Yüzük ölçüsü rehberi' }],
    baslik: 'Yüzük seçerken',
    bolumler: [
      {
        baslik: 'Ölçü ve malzeme',
        paragraflar: [
          'Ölçüsünden emin değilseniz ayarlanabilir modellere bakabilirsiniz. Ölçülü modellerde parmağınızın ölçüsünü evde kâğıt şerit ve cetvelle çıkarabilirsiniz: [Yüzük Ölçüsü Nasıl Belirlenir?](/blog/yuzuk-olcusu-nasil-belirlenir). Her kartta malzeme yazar: 316L çelik ya da kaplama pirinç.',
        ],
      },
    ],
    sss: [{ soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE }],
  },

  halhal: {
    h1: 'Halhal Modelleri',
    giris: 'Boncuklu halhallar: deniz yıldızı, deniz kabuğu, balık ve göz figürlü ayak bileklikleri.',
    baglantilar: [{ href: '/kategori/bileklik', label: 'Tüm bileklikler' }],
    baslik: 'Halhal seçerken',
    bolumler: [
      {
        baslik: 'Ölçü ve malzeme',
        paragraflar: [
          'Halhal ayak bileğine takılır; ayak bilekliği olarak da geçer. Ölçü ürün sayfasında yazmıyorsa sipariş vermeden önce WhatsApp’tan sorabilirsiniz. Her kartta malzeme yazar.',
          'Boncuk ve doğal taş yüzeyler suyla uzun temasta matlaşabilir. Deniz ve havuzdan önce çıkarmanızı, kuru bir bezle silmenizi öneririz.',
        ],
      },
    ],
    sss: [{ soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE }],
  },

  erkek: {
    h1: 'Erkek Takı Modelleri',
    baglantilar: [
      { href: '/koleksiyon/erkek-celik-takilar', label: 'Erkek çelik takılar seçkisi' },
      { href: '/blog/kolye-zinciri-kac-santim-olmali', label: 'Zincir uzunluğu rehberi' },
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

  setler: {
    h1: 'Takı Setleri',
    baglantilar: [{ href: '/koleksiyon/hediye-favorileri', label: 'Hediye Favorileri seçkisi' }],
    baslik: 'Set seçerken',
    bolumler: [
      {
        baslik: 'Hediye setlerinde ne var?',
        paragraflar: [
          'Hediye setlerinde kolye, bileklik ve küpe bir arada gelir. Parçalar birlikte ya da ayrı ayrı takılabilir; her parça kendi kutusunda gönderilir. Setlerde 316L çelik ve kaplama pirinç parçalar bir arada bulunabilir; parçaların malzemesi ürün sayfasında yazar.',
        ],
      },
    ],
    sss: [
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
