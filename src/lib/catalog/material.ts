/**
 * Malzeme beyanının tek kanonik kaynağı.
 * material_type dışında bir değer geldiğinde (ör. 'unknown') hiçbir şey
 * basılmaz — malzeme uydurulmaz.
 */
const MATERIAL_LABELS: Record<string, string> = {
  stainless_steel: '316L Paslanmaz Çelik',
  // 24 Kas 2026 tasarım denetimi: "Premium" düştü — kanıtlanamayan sıfat;
  // aynı sayfanın açıklamasında "pirinç (bijuteri)" yazarken çelişiyordu.
  plated_brass: 'Kaplama Pirinç',
  beaded: 'Boncuk & Doğal Taş',
}

/**
 * Beyan edilebilen malzemeler — panel seçenekleri, vitrin etiketi ve besleme
 * hepsi bu listeden türer. Yeni tip eklenirken DB'nin CHECK kısıtı da
 * genişletilmeli (bkz. docs/malzeme/01-beaded-tipi.sql).
 */
export const MALZEME_TIPLERI = ['stainless_steel', 'plated_brass', 'beaded'] as const

export type BeyanEdilenMalzeme = (typeof MALZEME_TIPLERI)[number]

/** DB'nin CHECK kısıtının kabul ettiği değerler. */
export type MalzemeTipi = BeyanEdilenMalzeme | 'unknown'

/** Panel seçim kutusu — etiketler tek kaynaktan. */
export const MALZEME_SECENEKLERI: { value: BeyanEdilenMalzeme; label: string }[] =
  MALZEME_TIPLERI.map((t) => ({ value: t, label: MATERIAL_LABELS[t] }))

export function beyanEdilenMalzemeMi(deger: unknown): deger is BeyanEdilenMalzeme {
  return typeof deger === 'string' && (MALZEME_TIPLERI as readonly string[]).includes(deger)
}

/**
 * Trendyol "Materyal" özniteliği (attributeId 14) → bizim tipimiz.
 *
 * Ölçüm (23.08.2026, 426 content): öznitelik 393'ünde DOLU ve değer uzayı
 * yalnız dört kanonik değerden ibaret:
 *   Paslanmaz Çelik 212 · Pirinç 160 · Çelik 12 · Boncuk 9
 *
 * `Boncuk` önce eşlenemiyordu (karşılığı olan tip yoktu) ve 9 yazlık halhal
 * 'unknown' kalıyordu. Boncuklu bir halhalı "Premium Kaplama Pirinç" diye
 * etiketlemek yanlış beyan olurdu; doğru çözüm tipi eklemek oldu: `beaded`.
 */
const TRENDYOL_MATERYAL: Record<string, MalzemeTipi> = {
  'paslanmaz çelik': 'stainless_steel',
  çelik: 'stainless_steel',
  pirinç: 'plated_brass',
  boncuk: 'beaded',
}

function kucult(deger: string | null | undefined): string {
  return (deger ?? '')
    .trim()
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

/** (a) Trendyol özniteliğinden malzeme — eşleşme yoksa null. */
export function malzemeOzniteliginden(attributeValue: string | null | undefined): MalzemeTipi | null {
  return TRENDYOL_MATERYAL[kucult(attributeValue)] ?? null
}

/**
 * (b) Başlıktan çıkarım — yalnız Trendyol özniteliği YOKKEN devreye girer.
 *
 * Ölçümde özniteliği eksik 33 content'in tamamı Piercing kategorisinde ve
 * başlıklarının çoğunda "Çelik Göbek Piercing" gibi açık bir beyan var.
 *
 * ÇAKIŞMADA KAPLAMA KAZANIR. Gerekçe veriden: operatörün elle etiketlediği
 * satırlarda "316L Çelik Gold Renk ZİNCİR ... Kolye" başlıkları plated_brass
 * girilmiş — oradaki "çelik" ürünün gövdesini değil zincirini anlatan jenerik
 * bir pazarlama sözcüğü. "pirinç"/"kaplama" ise bilinçli, spesifik beyan.
 */
export function malzemeBasliktan(title: string | null | undefined): MalzemeTipi | null {
  const t = kucult(title)
  if (!t) return null

  const kaplama = /(kaplama|pirinç)/.test(t)
  if (kaplama) return 'plated_brass'

  const celik = /(çelik|316l|paslanmaz)/.test(t)
  if (celik) return 'stainless_steel'

  // "Boncuklu" başlıklar metal beyanı taşımıyor; boncuk/doğal taş gövde.
  const boncuk = /(boncuk|doğal taş)/.test(t)
  if (boncuk) return 'beaded'

  return null
}

/**
 * Malzeme öncelik sırası: (a) Trendyol özniteliği → (b) başlık → (c) unknown.
 */
export function malzemeCoz(params: {
  ozellik?: string | null
  baslik?: string | null
}): MalzemeTipi {
  return (
    malzemeOzniteliginden(params.ozellik) ?? malzemeBasliktan(params.baslik) ?? 'unknown'
  )
}

/**
 * Mevcut değer korunmalı mı?
 *
 * `material_type`'ın kaynağını (elle mi, tahmin mi) ayırt eden bir sütun YOK:
 * denetim tablosu, trigger ya da `material_source` bulunmuyor; `updated_at`
 * de her senkronda eziliyor. Bu yüzden dolu bir değeri elle girilmiş kabul
 * edip ASLA ezmiyoruz — sync yalnız boş ('unknown' / null) satırları
 * dolduruyor. `gender` alanındaki "yalnız boşsa doldur" kalıbının aynısı.
 *
 * Sonuç: BB'nin panelden düzelttiği hiçbir satır senkronla geri dönmez.
 */
export function malzemeKorunsunMu(mevcut: string | null | undefined): boolean {
  return beyanEdilenMalzemeMi(mevcut)
}

/** Senkronun satıra yazacağı nihai değer. */
export function malzemeYazilacak(
  mevcut: string | null | undefined,
  turetilen: MalzemeTipi
): MalzemeTipi {
  if (malzemeKorunsunMu(mevcut)) return mevcut as MalzemeTipi
  return turetilen
}

export function materialLabel(materialType: string | null | undefined): string | null {
  if (!materialType) return null
  return MATERIAL_LABELS[materialType] ?? null
}

/**
 * ÇELİK VE SU — TEK CEVAP (22 Ara 2026).
 *
 * KUSUR: aynı ürün sayfası üç ayrı cevap veriyordu — açıklama "duş, deniz, havuz
 * öncesinde çıkarın", bakım satırı "suya, terlemeye ve parfüme dayanıklıdır",
 * soru-cevap "su teması sorun çıkarmaz" (254 sayfa). Kaynak gösterdiğimiz üretici
 * belgesi de 316L'nin deniz suyuna dayanıklı SAYILMADIĞINI yazıyor. Cevap artık
 * yalnız buradan gelir: bakım bölümü ve lib/legal/sss aynı cümleyi kullanır.
 */
export const CELIK_SU_METNI =
  'Çelik gövde gündelik su temasına dayanıklıdır; el yıkarken çıkarmanız gerekmez. Duş, deniz ve havuzdan önce çıkarmanızı öneririz; temas ettiyse tatlı suyla durulayıp kurulayın.'

/** Altın renkli çelikte renk kaplamadandır (141 ürün) — renk garantisi verilmez. */
export const CELIK_KAPLAMA_METNI =
  'Altın rengi, çeliğin üzerindeki kaplamadan gelir; parfüm, klorlu su ve sürtünme kaplamanın ömrünü kısaltır.'

/**
 * Malzemeye göre bakım cümlesi; malzeme bilinmiyorsa genel ifade.
 * @param altinRengi ürünün rengi altın mı (lib/catalog/urunBilgisi) — yalnız çelikte kullanılır.
 */
export function materialCare(materialType: string | null | undefined, altinRengi = false): string {
  if (materialType === 'stainless_steel') {
    return altinRengi ? `${CELIK_SU_METNI} ${CELIK_KAPLAMA_METNI}` : CELIK_SU_METNI
  }
  if (materialType === 'plated_brass') {
    return 'Kaplama yüzeyini korumak için parfüm, deniz ve havuz suyuyla temastan kaçının; kuru bir bezle silin.'
  }
  if (materialType === 'beaded') {
    return 'Boncuk ve doğal taş yüzeyler suyla uzun temasta matlaşabilir; kuru bir bezle silin, parfüm ve deniz suyundan uzak tutun.'
  }
  return 'Nemli bir bezle silerek temizleyin; parfüm ve kimyasallarla doğrudan temastan kaçının.'
}

/**
 * Malzemenin NE OLMADIĞINI söyleyen tek cümle (24 Kas 2026 tasarım denetimi).
 * Kaplamalı üründe "altın mı?" sorusu müşteri panelinde tekrar tekrar çıktı;
 * yanıtı ürün sayfasında açıkça durur. 22 Ara 2026: çelik cümlesi de buraya
 * alındı — 259 ürünün açıklamasında zaten yayındaydı; bilinmeyen malzemede ve
 * boncukta ek beyan yok (uydurma olmasın).
 * @param gumusCivi küpenin çivisi 925 ayar gümüşse gövdeyle karıştırılmaz.
 */
export function materialNote(materialType: string | null | undefined, gumusCivi = false): string | null {
  if (materialType === 'plated_brass') {
    return gumusCivi
      ? 'Bijuteri üründür, gövdesi altın ya da gümüş değildir; yalnızca çivisi 925 ayar gümüştür.'
      : 'Bijuteri üründür; altın ya da gümüş değildir.'
  }
  if (materialType === 'stainless_steel') return 'Çelik takıdır; altın ya da gümüş değildir.'
  return null
}

/** Ürün kartındaki kısa malzeme satırı (24 Kas 2026). Bilinmiyorsa hiçbir şey. */
const MATERIAL_SHORT: Record<string, string> = {
  stainless_steel: '316L çelik',
  plated_brass: 'Kaplama pirinç',
  beaded: 'Boncuk ve doğal taş',
}

/**
 * Hediye seti çelik ve kaplama pirinç parçaları birlikte taşır; Trendyol'da tek
 * malzeme alanı olduğu için tipi 'unknown' kalır (NBSET02–09, 22 Ara 2026).
 * Küpe setleri kendi kategorisinde ve tipi bilinir; buraya girmez.
 */
export function karmaSetMi(materialType: string | null | undefined, kategori: string | null | undefined): boolean {
  return !beyanEdilenMalzemeMi(materialType) && kategori === 'Bijuteri Set'
}

export function materialShort(materialType: string | null | undefined, kategori?: string | null): string | null {
  if (karmaSetMi(materialType, kategori)) return 'Çelik ve kaplama pirinç'
  return MATERIAL_SHORT[materialType ?? ''] ?? null
}

/**
 * Malzeme süzgeci (24 Kas 2026) — adres parametresi ↔ material_type.
 * Müşteri panelinde hassas ciltli ve "yalnız çelik" arayan kesim listeyi
 * malzemeye göre daraltamıyordu; malzeme yalnız ürün sayfasında yazıyordu.
 */
export const MALZEME_SUZGECI: { value: string; tip: string; label: string }[] = [
  { value: 'celik', tip: 'stainless_steel', label: '316L çelik' },
  { value: 'kaplama', tip: 'plated_brass', label: 'Kaplama pirinç' },
  { value: 'boncuk', tip: 'beaded', label: 'Boncuk ve doğal taş' },
]
