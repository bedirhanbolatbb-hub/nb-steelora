/**
 * Renk süzgeci (24 Kas 2026 tasarım denetimi).
 *
 * Kaynak Trendyol'un "Renk" özelliğidir (products.trendyol_color; yalnız
 * senkron yazar — docs/renk/01-renk-alani.sql). Rengi ürün adından çıkarmak
 * işe yaramıyordu: gümüş renkli ürünlerin çoğunun adında renk geçmiyor.
 *
 * Ölçüm (KarPanel verisi, 24 Kas 2026, satıştaki 506 satır): Altın 245,
 * Gümüş 148, tek harf 94, diğer renkler 19 (Beyaz, Bordo, Pembe, Siyah…).
 * "Tek harf" harf kolyeleri ve harf küpeleridir: Trendyol'da harfler "Renk"
 * seçeneği olarak açılmış, alan rengi değil harfi taşıyor. Bu ürünlerin
 * 94'ünün de adında renk açıkça yazıyor ("Gold Renk" / "Gümüş Renk"); yalnız
 * bu durumda renk addan okunur.
 *
 * Etiketler "altın rengi / gümüş rengi": malzeme değil RENK. Ürünler altın ya
 * da gümüş değildir; süzgeç bunu ima etmemeli.
 */
export type RenkGrubu = 'altin' | 'gumus' | 'diger'

export const RENK_SUZGECI: { value: RenkGrubu; label: string }[] = [
  { value: 'altin', label: 'Altın rengi' },
  { value: 'gumus', label: 'Gümüş rengi' },
  { value: 'diger', label: 'Diğer renkler' },
]

const kucuk = (metin: string) => metin.trim().toLocaleLowerCase('tr')

/** Trendyol'dan gelen rengi yazılacak hâle getirir; boşsa null. */
export function renkTemizle(deger: unknown): string | null {
  if (deger === null || deger === undefined) return null
  const metin = String(deger).trim().slice(0, 40)
  return metin.length > 0 ? metin : null
}

/**
 * Özellik listesinden ürünün rengi (22 Ara 2026).
 *
 * KUSUR: harf ürünlerinde "Renk" adıyla iki özellik geliyor (harfin kendisi ve
 * web rengi) ve Trendyol sıralarını karıştırıyor. İlk gelen alındığı için iki
 * senkron arasında 16 üründe değer "B" ile "Altın" arasında gidip geliyordu;
 * vitrin her gün değişmiş sayılıp yeniden üretiliyordu.
 *
 * Harf varsa hep harf seçilir (öneriler aynı harfi oradan bulur); yoksa
 * değerlerin alfabetik ilki. Sıra değişse de sonuç değişmez.
 */
export function renkOzelligi(ozellikler: { attributeName?: string; attributeValue?: unknown }[] | null | undefined): string | null {
  const degerler = (ozellikler ?? [])
    .filter((o) => o?.attributeName === 'Renk')
    .map((o) => renkTemizle(o.attributeValue))
    .filter((d): d is string => d !== null)
  return degerler.find((d) => /^\p{L}$/u.test(d)) ?? degerler.sort((x, y) => x.localeCompare(y, 'tr'))[0] ?? null
}

/**
 * Addaki AÇIK renk beyanı: "Gold Renk", "Gümüş Renk", "Gümüş Kadın Bileklik".
 * Tek başına "gümüş" yetmez: "925 ayar gümüş çivi" rengi değil parçayı anlatır.
 */
function addanRenk(ad: string | null | undefined): RenkGrubu | null {
  const a = kucuk(ad ?? '')
  if (/(^|\s)(gold|altın)\s+(renk|rengi|kadın)/.test(a)) return 'altin'
  if (/(^|\s)(gümüş|silver)\s+(renk|rengi|kadın)/.test(a)) return 'gumus'
  return null
}

/**
 * Trendyol rengi → süzgeç grubu. Renk boşsa ya da harf taşıyıp adda renk
 * yazmıyorsa null döner: ürün hiçbir renk seçeneğinde görünmez, yanlış gruba
 * da düşmez.
 */
export function renkGrubu(
  trendyolRengi: string | null | undefined,
  trendyolAdi?: string | null,
  /** Vitrin adı: "— Altın Rengi" yazıyorsa alanı ve Trendyol adını yener (31 Ara 2026, NBKP088). */
  magazaAdi?: string | null
): RenkGrubu | null {
  const r = kucuk(trendyolRengi ?? '')
  if (!r) return null
  const addaki = () => addanRenk(magazaAdi) ?? addanRenk(trendyolAdi)
  // 22 Ara 2026: beş üründe alan ile başlık çelişiyor (NBP003, NBP004, NBP006
  // altın renkli ama alan "Gümüş"; NBK069 ve NBB136 tersi) ve fotoğraf başlığı
  // doğruluyor. İki metal rengi çelişirse başlık kazanır; "Bordo" gibi başka
  // bir renk yazıyorsa alan kalır, çünkü taşın rengini söylüyor.
  if (r === 'altın' || r === 'gold') return addaki() ?? 'altin'
  if (r === 'gümüş' || r === 'silver') return addaki() ?? 'gumus'
  // Tek ya da iki karakter: harf seçeneği (A, B, Ç…), renk değil.
  if (r.length <= 2) return addaki()
  return 'diger'
}

/** Listede gerçekten bulunan renk grupları; tek grup varsa süzgeç basılmaz. */
export function renkSecenekleri(
  urunler: { id: string }[],
  harita: ReadonlyMap<string, RenkGrubu>
): { value: string; label: string }[] {
  const bulunan = new Set<RenkGrubu>()
  for (const u of urunler) {
    const grup = harita.get(u.id)
    if (grup) bulunan.add(grup)
  }
  const secenekler = RENK_SUZGECI.filter((r) => bulunan.has(r.value))
  return secenekler.length > 1 ? secenekler.map((r) => ({ value: r.value, label: r.label })) : []
}

/**
 * Parametreye göre süzer. Bilinmeyen değerde ya da renk verisi henüz yokken
 * (kolon dolmamış) liste değişmez — eski bir bağlantı boş sayfa açmaz.
 */
export function renkeGoreSuz<T extends { id: string }>(
  urunler: T[],
  harita: ReadonlyMap<string, RenkGrubu>,
  deger: string | undefined
): T[] {
  const secili = RENK_SUZGECI.find((r) => r.value === deger)
  if (!secili || harita.size === 0) return urunler
  return urunler.filter((u) => harita.get(u.id) === secili.value)
}
