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

const KARGO_IADE = `${FREE_SHIPPING_LABEL}. ${TESLIM_CUMLESI} Her sipariş hediye kutusunda gönderilir. Teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde gerekçe göstermeden iade edebilirsiniz.`

const CELIK_316L =
  'Bu sayfada yalnız 316L paslanmaz çelikten ürünler listelenir; kaplama pirinç modeller burada yer almaz. 316L; krom, nikel ve molibden içeren, karbonu düşük bir paslanmaz çelik türüdür (Avrupa standardındaki numarası 1.4404). Krom, yüzeyde ince ve kendini yenileyen bir oksit katmanı oluşturur. Çeliğin pasa ve kararmaya karşı direnci bu katmandan gelir.'

const RENK_KAPLAMA =
  'Gümüş renkli çelik modellerde renk genellikle çeliğin kendi parlatılmış yüzeyidir. Altın renkli modellerde renk, çelik gövdenin üzerindeki yüzey kaplamasından gelir; kaplama parfüm, ter ve sürtünmeyle zamanla incelebilir. Kaplama türlerinin farkını [Altın Kaplama Takı Kararır mı?](/blog/premium-kaplama-taki-nedir) rehberinde anlattık.'

const BAKIM =
  'Takıyı duş, havuz ve deniz öncesinde çıkarmanızı öneririz; klor ve tuz uzun temasta yüzeyi, en çok da kaplamayı yıpratır. Parfüm ve kremi takıyı takmadan önce sürün. Yumuşak bir bezle silip kendi kutusunda saklamak yüzeyi çizilmeden korur.'

const KARARIR_MI_CELIK =
  '316L paslanmaz çelik, yüzeyindeki krom oksit katmanı sayesinde pirinç ya da çinko alaşımından yapılan takılara göre kolay kararmaz. Altın renkli modellerde kaplama zamanla incelebilir; bu nedenle renk için süre garantisi vermiyoruz. Ayrıntılar [Çelik Takı Kararır mı?](/blog/celik-taki-kararir-mi) rehberinde.'

const ALERJI_CELIK =
  "316L çelikte nikel bulunur ama alaşımın içinde bağlıdır. Avrupa Birliği'nin cilde uzun süre temas eden takılar için koyduğu nikel salınımı sınırı haftada 0,5 µg/cm², delinmiş bölgeye takılan parçalar için 0,2 µg/cm²'dir. Nikele duyarlılığınız biliniyorsa takıyı önce kısa süre deneyerek başlamanızı öneririz. Ayrıntılar [Çelik Takı Zararlı mı?](/blog/celik-taki-saglikli-mi) rehberinde."

const SUYA_DAYANIKLI =
  '316L çelik gündelik su temasında paslanmaya karşı dirençlidir; el yıkarken çıkarmanız gerekmez. Havuz, deniz ve kaplıca suyundaki klor ve tuz uzun temasta yüzeyi, özellikle kaplamayı yıpratabilir. Ayrıntılar [Suya Dayanıklı Takılar](/blog/en-iyi-suya-dayanikli-takilar) rehberinde.'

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
          'Malzemenin ayrıntıları [Paslanmaz Çelik Takı Nedir?](/blog/paslanmaz-celik-taki-nedir) rehberinde. Kaplama pirinç takılarla farkını [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında karşılaştırdık.',
        ],
      },
      { baslik: 'Altın ve gümüş renkli çelik kolyeler', paragraflar: [RENK_KAPLAMA] },
      {
        baslik: 'Zincir uzunluğu nasıl seçilir?',
        paragraflar: [
          'Her ürün sayfasında zincir uzunluğu yazar. 40–45 cm zincir boyun dibine yakın durur. 50–60 cm zincir göğüs hizasına iner ve katmanlı kullanımda alttaki kolye olur. Ölçü tablosu [Kolye Zinciri Kaç Santim Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde.',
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
          'Kaplama pirinç takılarla farkını [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında karşılaştırdık.',
        ],
      },
      {
        baslik: 'Bilek ölçüsü',
        paragraflar: [
          'Bileğinizi mezurayla ölçüp 1,5–2 cm ekleyin; bu pay bilekliğin bileğe oturmasını ama sıkmamasını sağlar. Ürün sayfasında bilekliğin uzunluğu ve varsa uzatma zinciri yazar. Ayrıntılar [Çelik Bileklik Nasıl Seçilir?](/blog/celik-bileklik-nasil-secilir) rehberinde.',
        ],
      },
      {
        baslik: 'Charm ve İtalyan bileklik',
        paragraflar: [
          'Charm bileklikte zincire kalp, yıldız, yonca gibi figürler asılır. İtalyan bileklik birbirine geçen küçük halkalardan oluşur ve halkalar tek tek değiştirilebilir. Charm modelleri [Charm Bileklikler](/koleksiyon/charm-bileklikler) seçkisinde bir arada; İtalyan bilekliğin anlamını [İtalyan Bileklik Anlamı](/blog/italyan-bileklik-anlami-ne-demek-neyi-simgeler) yazısında anlattık.',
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
        cevap: 'Bileğinizin çevresine 1,5–2 cm ekleyip ürün sayfasındaki uzunlukla karşılaştırın. Olmazsa teslimden itibaren ' + CAYMA_SURESI_GUN + ' gün içinde iade edebilirsiniz.',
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
          'Küpede kulak deliğinden geçen çubuk tenle sürekli temastadır; bu yüzden malzeme küpede ayrıca önemlidir. Malzemenin ayrıntıları [Paslanmaz Çelik Takı Nedir?](/blog/paslanmaz-celik-taki-nedir) rehberinde.',
        ],
      },
      {
        baslik: 'Halka, çivi ve sallantılı küpe',
        paragraflar: [
          'Halka küpe kulak memesini çevreler ve kendi kilidiyle kapanır. Çivi küpe memeye düz oturur, arkadan tıpayla sabitlenir. Sallantılı küpede uç kısım kancadan ya da halkadan aşağı sarkar. Hangisinin size uyduğunu [Çelik Küpe Nasıl Seçilir?](/blog/celik-kupe-nasil-secilir) rehberinde anlattık.',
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
          "Bu sayfada iki malzemeden kolye var: 316L paslanmaz çelik ve kaplama pirinç. Her kartta malzeme yazar; soldaki süzgeçle listeyi daraltabilirsiniz. Yalnız çelik kolyeleri [Çelik Kolye Modelleri](/kategori/celik-kolye) sayfasında topladık. İki malzemenin farkı [Bijuteri Nedir?](/blog/bijuteri-ile-celik-taki-farki) yazısında.",
        ],
      },
      {
        baslik: 'Zincir uzunluğu',
        paragraflar: [
          'Her ürün sayfasında zincir uzunluğu yazar. 40–45 cm zincir boyun dibine yakın durur, 50–60 cm zincir göğüs hizasına iner. Ayrıntılar [Kolye Zinciri Kaç Santim Olmalı?](/blog/kolye-zinciri-kac-santim-olmali) rehberinde.',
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
    ],
    baslik: 'Bileklik seçerken',
    bolumler: [
      {
        baslik: 'Çelik mi, kaplama mı?',
        paragraflar: [
          'Bu sayfada 316L paslanmaz çelik, kaplama pirinç ve boncuklu bileklikler bir arada. Her kartta malzeme yazar; soldaki süzgeçle listeyi daraltabilirsiniz. Yalnız çelik bileklikleri [Çelik Bileklik Modelleri](/kategori/celik-bileklik) sayfasında topladık.',
        ],
      },
      {
        baslik: 'Bilek ölçüsü',
        paragraflar: [
          'Bileğinizi mezurayla ölçüp 1,5–2 cm ekleyin. Ürün sayfasında bilekliğin uzunluğu ve varsa uzatma zinciri yazar. Ayrıntılar [Çelik Bileklik Nasıl Seçilir?](/blog/celik-bileklik-nasil-secilir) ve [Charm Bileklik Nedir?](/blog/charm-bileklik-nedir) rehberlerinde.',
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
          'Bu sayfada 316L paslanmaz çelik ve kaplama pirinç küpeler bir arada. Her kartta malzeme yazar; soldaki süzgeçle listeyi daraltabilirsiniz. Yalnız çelik küpeleri [Çelik Küpe Modelleri](/kategori/celik-kupe) sayfasında topladık. Kulak kıkırdağı, dudak ve göbek için modeller [Çelik Piercing](/kategori/piercing) sayfasında.',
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
    baglantilar: [{ href: '/kategori/celik-kupe', label: '316L çelik küpeler' }],
    baslik: 'Piercing seçerken',
    bolumler: [
      {
        baslik: 'Gövde malzemesi',
        paragraflar: [
          "Bu sayfadaki piercinglerin gövdesi 316L paslanmaz çeliktir. Avrupa Birliği'nin delinmiş bölgeye takılan parçalar için koyduğu nikel salınımı sınırı haftada 0,2 µg/cm²'dir. Malzemenin ayrıntıları [Paslanmaz Çelik Takı Nedir?](/blog/paslanmaz-celik-taki-nedir) rehberinde.",
          'Yeni deldirdiğiniz bir bölge için ilk takıyı, deliği açan uzmanın önerisine göre seçmenizi öneririz. Altın renkli modellerde renk yüzey kaplamasından gelir ve zamanla incelebilir.',
        ],
      },
    ],
    sss: [
      {
        soru: 'Piercing iade edilebilir mi?',
        cevap: `Evet. Piercing ve küpe dahil bütün ürünler teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edilebilir; yalnız kişiye özel hazırlanan ürünler bunun dışındadır.`,
      },
      { soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE },
    ],
  },

  yuzuk: {
    h1: 'Yüzük Modelleri',
    baglantilar: [{ href: '/blog/yuzuk-olcusu-nasil-belirlenir', label: 'Yüzük ölçüsü rehberi' }],
    baslik: 'Yüzük seçerken',
    bolumler: [
      {
        baslik: 'Ölçü ve malzeme',
        paragraflar: [
          'Ölçüsünden emin değilseniz ayarlanabilir modellere bakabilirsiniz. Ölçülü modellerde parmağınızın ölçüsünü evde ip ve cetvelle çıkarabilirsiniz: [Yüzük Ölçüsü Nasıl Belirlenir?](/blog/yuzuk-olcusu-nasil-belirlenir). Her kartta malzeme yazar: 316L çelik ya da kaplama pirinç.',
        ],
      },
    ],
    sss: [{ soru: 'Kargo ve iade nasıl işliyor?', cevap: KARGO_IADE }],
  },
}

export function kategoriRehberi(slug: string): KategoriRehberi | undefined {
  return KATEGORI_REHBERLERI[slug]
}

/** [metin](/yol) bağlantı yazımını düz metne çevirir (şema ve meta için). */
export function rehberDuzMetin(metin: string): string {
  return metin.replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, '$1')
}
