import { cogulBulunma } from './ekler'

/**
 * Kategori ve koleksiyon tanıtım cümleleri (Faz 21, Faz 25'te genişletildi).
 *
 * Ürünün kendisi hakkında iddia üretilmez: cümleler malzeme ve kullanım
 * çerçevesinde kalır. Kategoriye özel bir metin yoksa genel kalıba düşülür —
 * uydurma bir özellik yazılmaz.
 *
 * Faz 25: her kategoride yalnız ÜÇ cümle vardı; panelin "Başka öner" düğmesi
 * üç seçenek gösterdiği için havuz hiç dönmüyor, her tıklamada aynı üçlü
 * geliyordu. Havuzlar 8–10 cümleye çıkarıldı. Pencereyi MetinOner kaydırır;
 * burası TÜM adayları döndürür.
 *
 * Yeni cümleler docs/marka-sesi.md ölçütüyle denetlendi: kanıtlanamaz iddia
 * ("hafif", "en dayanıklı"), izin verilmeyen malzeme ("taş detaylı" — taş
 * ürüne göre değişen bir veri, sabit kategori metnine yazılamaz) ve değişken
 * bilgi ("geniş seçki") elendi.
 */

const KATEGORI_METINLERI: Record<string, string[]> = {
  kolye: [
    'İnce zincirlerden belirgin uçlara, günlük kullanıma uygun kolyeler.',
    'Tek başına ya da katmanlı kullanılabilen kolye seçkisi.',
    'Gündelik kullanıma ve özel günlere uygun sade kolyeler.',
    '316L paslanmaz çelik ve bijuteri seçenekleriyle kolyeler.',
    'İnce zincirlerle katmanlı kullanıma uygun kolye seçkisi.',
    'Belirgin uçlu kolyeler, sade bir kombini toparlamak için.',
    'Gümüş ve altın rengi seçenekleriyle çelik kolyeler.',
    'Tek parça takmayı sevenler için sade zincir kolyeler.',
    'Özel günlerde de taşınabilen, sade formlu kolyeler.',
  ],
  kupe: [
    'Halka, çivi ve sallantılı modelleriyle küpe seçkisi.',
    'Sade formlardan belirgin tasarımlara küpeler.',
    'Çelik ve bijuteri seçenekleriyle küpe modelleri.',
    '316L paslanmaz çelik seçenekleriyle günlük kullanıma uygun küpeler.',
    'Altın ve gümüş rengi seçenekleriyle küpe modelleri.',
    'Sade formlarıyla günlük kullanıma uygun küpe modelleri.',
    'Tek başına ya da diğer küpelerle birlikte taşınabilen modeller.',
    'Sade halkalardan detaylı sallantılara uzanan bir küpe seçkisi.',
    'Gündelik kombinler ve özel günler için küpe modelleri.',
  ],
  bileklik: [
    'Zincir ve charm detaylarıyla günlük kullanıma uygun bileklikler.',
    'Tek başına ya da birlikte kullanılabilen bileklik seçkisi.',
    'Çelik ve bijuteri seçenekleriyle günlük kullanıma uygun bileklikler.',
    'Zincir kalınlığı ve charm detayı değişen bileklik seçkisi.',
    '316L paslanmaz çelik seçenekleriyle bileklikler, günlük kullanıma uygun.',
    'İnce zincirlerden belirgin charm detaylarına bileklik modelleri.',
    'Tek başına sade, birlikte taşındığında belirgin bileklikler.',
    'Altın ve gümüş rengi seçenekleriyle zincir bileklikler.',
    'Boncuk ve charm detaylı bileklikler, kombinlemeye uygun.',
    'Gündelik kullanım ve özel günler için bileklik seçkisi.',
  ],
  yuzuk: [
    'Ayarlanabilir modelleriyle, günlük kullanıma uygun yüzükler.',
    'Sade formlardan belirgin tasarımlara yüzükler.',
    'Tek başına ya da birlikte taşınabilen yüzükler.',
    'Günlük kullanıma uygun, ince bantlı yüzük seçkisi.',
    '316L paslanmaz çelik seçenekleriyle, gündelik kullanıma uygun yüzükler.',
    'Ölçüsünden emin olmayanlar için ayarlanabilir modeller.',
    'Diğer parçalarla kombinlemeye açık, sade formlu yüzükler.',
    'Çelik ve bijuteri seçenekleriyle yüzük modelleri.',
    'İnce bantlardan belirgin formlara uzanan yüzük seçkisi.',
  ],
  piercing: [
    // 25 Kas 2026: "hijyen mührüyle gönderilir" diyen iki cümle çıkarıldı —
    // mühür kullanılmıyor, ürünler kapalı hediye kutusunda gidiyor.
    'Vücut takıları için çelik gövdeli piercing seçkisi.',
    'Çelik gövdeli, günlük kullanıma uygun piercing seçkisi.',
    '316L paslanmaz çelik gövdeleriyle günlük kullanıma uygun piercingler.',
    'Çelik gövdeli modeller, hediye kutusunda gönderilir.',
    'Çelik gövdeli, sade formlu piercing modelleri.',
    'Tek başına ya da birlikte taşınabilen piercing seçkisi.',
    'Günlük kullanım ve özel günler için çelik piercingler.',
    'İnce formlardan belirgin modellere uzanan piercing seçkisi.',
    'Altın ve gümüş rengi seçenekleriyle çelik gövdeli piercingler.',
    'Kombinlemeye uygun, sade çelik piercing modelleri.',
  ],
  erkek: [
    'Erkek modellerinde sade formlar ve çelik gövde.',
    'Günlük kullanıma uygun, sade formlu erkek takıları.',
    '316L paslanmaz çelik seçenekleriyle erkek takı seçkisi.',
    'Çelik gövdeli, günlük kullanıma uygun erkek modelleri.',
    'Tek başına ya da birlikte taşınabilen erkek parçaları.',
    'Gündelik kombinlere uyan, abartısız erkek takıları.',
    'Sade formlardan belirgin tasarımlara erkek takıları.',
    'Özel gün ve gündelik kullanım için erkek parçaları.',
  ],
  // 22 Ara 2026: halhal kendi sayfasında; ilk cümle varsayılan tanıtımıdır.
  halhal: [
    'Boncuklu halhallar: deniz yıldızı, deniz kabuğu, balık ve göz figürlü ayak bileklikleri.',
    'Boncuk ve figür detaylı halhal modelleri.',
    'Ayak bileğine takılan boncuklu halhal seçkisi.',
    'Deniz temalı, boncuklu halhal modelleri.',
  ],
  'gobek-piercing': [
    '316L paslanmaz çelik göbek piercing modelleri: kelebek, yıldız, çiçek ve sallantılı.',
    'Çelik gövdeli göbek piercing seçkisi: taşlı, figürlü ve sallantılı modeller.',
    'Zirkon taşlı ve sallantılı göbek piercing modelleri, gövdesi 316L paslanmaz çelik.',
  ],
  // 22 Ara 2026: çok aranan modellerin sayfaları (CIP_SAYFALARI, ERKEK_SAYFALARI). İlk
  // cümle rehberdeki girişle aynıdır (lib/metin/kategoriRehberi).
  'erkek-bileklik': [
    '316L paslanmaz çelik erkek bileklikler: gurmet, figaro, örgü ve halka zincir, 19 cm.',
    'Gümüş renkli 316L çelik zincirden erkek bileklik modelleri.',
    'İnce örgüden kalın gurmete, çelik erkek bileklikler.',
  ],
  'erkek-kolye': [
    '316L paslanmaz çelik erkek kolyeler: gurmet, figaro, başak ve halka zincir, 60 cm.',
    'Gümüş renkli 316L çelik zincirden erkek kolye modelleri.',
    'İnce örgüden kalın gurmete, 60 cm çelik erkek kolyeler.',
  ],
  'zincir-kolye': [
    'Uçsuz ve ince uçlu zincir kolyeler: İtalyan, yılan, arpa, gurmet ve figaro.',
    'Tek başına ya da katmanlı takılan zincir kolye modelleri.',
    'Yassı İtalyan zincirden yılan zincire, kadın ve erkek modelleri.',
  ],
  'kalp-kolye': [
    'Kalpli kolyeler: taşlı, kanatlı, inci detaylı ve üzerinde harf olan modeller.',
    'Kalp figürlü kolye modelleri, altın ve gümüş renk seçenekleriyle.',
    'Sevgiliye, anneye ya da arkadaşa hediye edilebilen kalpli kolyeler.',
  ],
  'sahmeran-bileklik': [
    'Şahmeran bileklikler: bilekten parmağa uzanan yüzüklü el zinciri modelleri.',
    'Yüzüklü bileklik ve el zinciri modelleri, altın ve gümüş renkte.',
    'Taşlı, kelebekli ve ince zincirli şahmeran bileklik modelleri.',
  ],
  'inci-kolye': [
    'İnci detaylı kolyeler: inci dizili, tek incili ve mineli çiçek modelleri, 316L çelik zincir.',
    'İnci dizili ve inci uçlu kolye modelleri, zinciri 316L paslanmaz çelik.',
    'Tek inciden çift sıralı dizilere, inci detaylı çelik kolyeler.',
  ],
  'halka-kupe': [
    'Halka küpeler: ince, kalın, üçlü, taşlı ve set modeller; 316L çelik ve kaplama pirinç.',
    'İnce halkadan kalın halkaya, altın ve gümüş renkte halka küpe modelleri.',
    'Küçük ve büyük boy halka küpeler, tek çift ya da set olarak.',
  ],
  'vintage-kupe': [
    'Vintage görünümlü küpeler: kruvasan, sarmal, oval taşlı ve inci görünümlü modeller.',
    'İri, bombeli ve taşlı vintage görünümlü küpeler, altın ve gümüş renkte.',
    'Yeni üretim, eski dönem biçimli küpeler; malzemesi her kartta yazar.',
  ],
  'tasli-kolye': [
    'Zirkon taşlı kolyeler: kalp, yonca, damla, güneş ve kelebek; 316L çelik ve kaplama pirinç.',
    'Zirkon taş detaylı kolye modelleri, altın ve gümüş renk seçenekleriyle.',
    'Taşlı uçlu ve sallantılı kolye modelleri.',
  ],
  'kelepce-bileklik': [
    'Kelepçe bileklikler: düz, dalgalı, mineli ve kelebek figürlü; 316L çelik ve kaplama pirinç.',
    'Zincirsiz, sert formlu kelepçe bileklik ve bilezik modelleri.',
    'Ucu açık, menteşeli ve kapalı kelepçe bileklik modelleri.',
  ],
  'tragus-piercing': [
    '316L paslanmaz çelik tragus piercing ve küpe modelleri: çiçek, kedi, çengelli iğne.',
    'Çelik gövdeli, küçük figürlü tragus piercing modelleri.',
    'Zirkon taşlı ve figürlü tragus küpe modelleri, gövdesi 316L paslanmaz çelik.',
  ],
  // 21 Ara 2026: malzeme sayfaları (lib/catalog/categories MALZEME_SAYFALARI).
  // İlk cümle sayfanın varsayılan tanıtımıdır; meta açıklamaya hizmet cümlesiyle
  // birlikte sığması için 95 karakteri geçmez.
  'celik-kolye': [
    '316L paslanmaz çelik kolyeler: zincir, taşlı ve figürlü modeller, altın ve gümüş renkte.',
    'Yalnız 316L paslanmaz çelikten kolyeler; kaplama pirinç modeller bu listede yok.',
    'Altın ve gümüş renk seçenekleriyle 316L çelik zincir ve uçlu kolyeler.',
    'Günlük kullanıma uygun 316L paslanmaz çelik kolye seçkisi.',
  ],
  'celik-bileklik': [
    '316L paslanmaz çelik bileklikler: zincir ve charm modelleri, altın ve gümüş renkte.',
    'Yalnız 316L paslanmaz çelikten bileklikler; kaplama pirinç modeller bu listede yok.',
    'Altın ve gümüş renk seçenekleriyle 316L çelik zincir ve charm bileklikler.',
    'Günlük kullanıma uygun 316L paslanmaz çelik bileklik seçkisi.',
  ],
  'celik-kupe': [
    '316L paslanmaz çelik küpeler: halka, çivi ve sallantılı modeller, altın ve gümüş renkte.',
    'Yalnız 316L paslanmaz çelikten küpeler; kaplama pirinç modeller bu listede yok.',
    'Altın ve gümüş renk seçenekleriyle 316L çelik halka ve çivi küpeler.',
    'Günlük kullanıma uygun 316L paslanmaz çelik küpe seçkisi.',
  ],
  setler: [
    'Birlikte taşınmak üzere bir araya getirilmiş parçalar.',
    'Kombin yapmayı kolaylaştıran, bir arada sunulan set seçkisi.',
    'Bir arada sunulan parçalar, tek başına da taşınabilir.',
    'Birlikte kullanılmak üzere bir arada sunulan parçalar.',
    'Çelik ve bijuteri seçenekleriyle hazırlanan set seçkisi.',
    'Gündelik kullanım ve özel günler için hazırlanan setler.',
    'Setteki parçalar birlikte de, ayrı ayrı da taşınabilir.',
    'Katmanlı taşımaya uygun parçaların bir arada sunulduğu setler.',
  ],
}

/**
 * Kategori sayfasının arama başlığı — marka soneki HARİÇ (Kasım 2026).
 *
 * ÖLÇÜLEN KUSUR: tek kalıp "Çelik {Kategori} Modelleri" idi; erkek ve setler
 * için "Çelik Erkek Modelleri / Çelik Setler Modelleri" gibi bozuk başlık
 * üretiyordu. Bileklik başlığında en çok aranan "charm bileklik" ifadesi
 * geçmiyordu. "ve Fiyatları" Türkçe alışveriş aramalarının yaygın kalıbı.
 * Yalnız sattığımız ürün türleri yazılır; listede olmayan tür eklenmez.
 */
const KATEGORI_SEO_BASLIKLARI: Record<string, string> = {
  // 21 Ara 2026: "Çelik …" başlıkları malzeme sayfalarına taşındı. Kolye,
  // küpe ve yüzük kategorileri kaplama pirinci de listeliyor; başlıkta
  // "çelik" yazması hem yanlış beyan riskiydi hem de aynı aramada iki
  // sayfamızı birbirine rakip yapıyordu.
  // 22 Ara 2026: "kadın kolye", "kadın bileklik" ve "kadın yüzük" Google'da türün
  // kendisi kadar sık aranıyor; başlıkta hiç geçmiyordu. Yüzüklerin hepsi kadın modeli.
  kolye: 'Kolye Modelleri ve Fiyatları: Kadın ve Erkek',
  kupe: 'Küpe Modelleri: Halka, Çivi, Sallantılı, Vintage',
  bileklik: 'Bileklik Modelleri ve Fiyatları: Kadın ve Erkek',
  yuzuk: 'Kadın Yüzük Modelleri ve Fiyatları',
  piercing: 'Çelik Piercing Modelleri: Göbek, Tragus, Labret',
  'gobek-piercing': 'Göbek Piercing Modelleri: 316L Çelik',
  'tragus-piercing': 'Tragus Piercing ve Tragus Küpe Modelleri',
  'sahmeran-bileklik': 'Şahmeran Bileklik Modelleri: Yüzüklü Bileklik',
  'zincir-kolye': 'Zincir Kolye Modelleri: İtalyan, Yılan, Gurmet',
  'kalp-kolye': 'Kalpli Kolye Modelleri ve Fiyatları',
  'inci-kolye': 'İnci Kolye Modelleri: 316L Çelik Zincir',
  'halka-kupe': 'Halka Küpe Modelleri: İnce, Kalın, Taşlı, Set',
  'vintage-kupe': 'Vintage Küpe Modelleri: Büyük, Taşlı, Kruvasan',
  'tasli-kolye': 'Taşlı Kolye Modelleri: Zirkon Taşlı Kolye',
  'kelepce-bileklik': 'Kelepçe Bileklik Modelleri ve Fiyatları',
  'erkek-bileklik': 'Erkek Bileklik Modelleri: 316L Çelik Zincir',
  // "Erkek zincir" ayrı bir arama; aynı ürünler.
  'erkek-kolye': 'Erkek Kolye ve Zincir Modelleri: 316L Çelik',
  // Çelik kolye, bileklik ve küpe araması erkek seçkisinin (/koleksiyon/erkek-celik-takilar).
  erkek: 'Erkek Takı Modelleri ve Fiyatları',
  halhal: 'Halhal Modelleri: Boncuklu Ayak Bilekliği',
  setler: 'Takı Setleri: Kolye, Bileklik ve Küpe Seti',
  'celik-kolye': 'Çelik Kolye Modelleri ve Fiyatları',
  'celik-bileklik': 'Çelik Bileklik Modelleri ve Fiyatları',
  'celik-kupe': 'Çelik Küpe Modelleri ve Fiyatları',
}

export function kategoriSeoBasligi(slug: string, baslik: string): string {
  return KATEGORI_SEO_BASLIKLARI[slug] ?? `${baslik} Modelleri`
}

/**
 * Kategori meta açıklaması: sayfanın kendi tanıtım cümlesi + hizmet cümlesi.
 * Önceden yalnız tanıtım cümlesi basılıyordu ("Zincir ve charm detaylı
 * bileklikler." — 36 karakter); arama sonucunda alanın üçte biri boş kalıyordu.
 * Hizmet cümlesi çağırandan gelir (kargo/iade tek kaynaktan okunur).
 */
export function kategoriMetaAciklamasi(tanitim: string, hizmet: string): string {
  const t = tanitim.trim()
  const birlesik = `${t}${/[.!?…]$/.test(t) ? '' : '.'} ${hizmet}`.trim()
  return birlesik.length <= 160 ? birlesik : t.slice(0, 158)
}

/** Kategori tanıtımı — slug'a özel metin yoksa genel kalıp. TÜM adaylar döner. */
export function kategoriTanitimi(slug: string, baslik: string, adet?: number): string[] {
  const ozel = KATEGORI_METINLERI[slug]
  if (ozel) return ozel

  const tekil = baslik.toLocaleLowerCase('tr-TR')
  const konum = cogulBulunma(baslik).toLocaleLowerCase('tr-TR')
  return [
    `316L paslanmaz çelik ve kaplama pirinç seçenekleriyle ${tekil} seçkisi.`,
    `Günlük kullanıma uygun ${tekil} modelleri.`,
    `Sade formlardan belirgin tasarımlara, ${konum} bir seçki.`,
    `Tek başına ya da birlikte taşınabilen ${tekil} modelleri.`,
    `Çelik ve bijuteri seçenekleriyle ${tekil} seçkisi.`,
    `Gündelik kullanım ve özel günler için ${tekil} modelleri.`,
    `Kombinlemeye uygun, sade formlu ${tekil} seçkisi.`,
    `Altın ve gümüş rengi seçenekleriyle ${tekil} modelleri.`,
    ...(adet ? [`${adet} farklı model arasından seçin.`] : []),
  ]
}

/**
 * Koleksiyon tanıtım şablonları.
 *
 * `{ad}` koleksiyon adı, `{adet}` ürün sayısıdır. Şablonlar bilerek EK
 * GEREKTİRMEZ ("{ad} için", "{ad} seçkisi"): koleksiyon adının son sesi
 * bilinemeyeceği için "{ad}'e / {ad}'a" gibi ekler yanlış düşerdi.
 */
const KOLEKSIYON_SABLONLARI: string[] = [
  '{ad} seçkisinde birbirini tamamlayan parçalar yer alıyor.',
  '{ad} başlığı altında toplanan {adet} parçalık bir seçki.',
  '{ad} için seçilmiş parçalar tek bir sayfada toplandı.',
  '{ad}: gündelik ve özel günler arasında gidip gelen bir seçki.',
  '{ad} seçkisi, kombinlemeyi kolaylaştıran parçalardan oluşuyor.',
  '{ad} için sade ve belirgin formlar bir arada duruyor.',
  '{ad} seçkisindeki {adet} parça aynı çizgide buluşuyor.',
  '{ad} seçkisi, katmanlı ya da tek başına taşımaya uygun.',
  '{ad} temasıyla bir araya gelen parçaları tek listede topladık.',
  '{ad} için hazırlanan seçkide günlük kullanıma uygun parçalar var.',
]

/** Koleksiyon tanıtımı — koleksiyon adı ve ürün sayısından. TÜM adaylar döner. */
export function koleksiyonTanitimi(ad: string, adet?: number): string[] {
  const temiz = ad.trim()
  if (!temiz) return []
  return KOLEKSIYON_SABLONLARI
    // Ürün sayısı bilinmiyorsa {adet} geçen şablon kullanılamaz — "0 parça"
    // yazmak ya da yer tutucuyu olduğu gibi bırakmak ikisi de yanlış olurdu.
    .filter((s) => (adet && adet > 0 ? true : !s.includes('{adet}')))
    .map((s) => s.replaceAll('{ad}', temiz).replaceAll('{adet}', String(adet ?? 0)))
}

/** Kürasyon bölüm alt başlıkları. */
export const KURASYON_ALT_BASLIKLARI: Record<string, string[]> = {
  one_cikanlar: [
    'Bu ay en çok tercih edilenler',
    'Seçkinin öne çıkan parçaları',
    'En çok birlikte alınanlar',
    'Bu haftanın öne çıkanları',
    'Seçkiden öne çıkan parçalar',
    'Sık tercih edilen modeller',
  ],
  yeni_gelenler: [
    'Koleksiyona yeni katılanlar',
    'Bu haftanın yeni parçaları',
    'Yeni gelenler',
    'Seçkiye yeni eklenenler',
    'Yeni katılan modeller',
    'Bu ayın yeni parçaları',
  ],
  cok_satanlar: [
    'En çok tercih edilenler',
    'Müşterilerin en çok seçtiği parçalar',
    'Sık tercih edilen modeller',
    'En çok sipariş edilen parçalar',
    'Sık sipariş edilen modeller',
    'Müşterilerin sık seçtiği parçalar',
  ],
}
