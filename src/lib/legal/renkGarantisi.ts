import { GERI_ODEME_GUN } from './sozlesme'

/**
 * Kararmaya karşı garanti (27 Ara 2026, BB kararı) — TEK KAYNAK.
 *
 * 6502 s.K. m.57 anlamında ihtiyari garantidir. Kanunun istedikleri: yasal
 * hakların saklı olduğu, yararlanma koşulları, süre, garanti verenin adı ve
 * iletişim bilgileri metinde yazar; tüketiciden masraf istenmez; metin yazılı ya
 * da kalıcı veri saklayıcısıyla verilir (sipariş e-postası); reklamdaki ifade de
 * bağlar. Bu yüzden sayfa, e-posta ve ürün satırı aynı cümlelerden beslenir.
 *
 * KAPSAM DAR TUTULUR: yalnız bu siteden satılan, gümüş renkli 316L çelik erkek
 * zinciri/bilekliği, bileklik ve küpe. Altın renkli ve siyah ürün, kaplama
 * pirinç ve taşlı ya da figürlü kolye GİRMEZ (kolye uçlarının malzemesi
 * doğrulanmadı). "Kaplamasız" YAZILMAZ: elimizde belgesi yok.
 *
 * Ürünler panelden yazılır (Site Metinleri → Renk garantisi). Liste boşsa garanti
 * hiçbir yerde görünmez. Süre ya da koşul müşteri aleyhine değişirse eski
 * siparişler etkilenmez: onların metni kendi e-postalarındadır.
 */
export const RENK_GARANTISI_AY = 6
export const RENK_GARANTISI_ANAHTARI = 'renk_garantisi_urunleri'
export const RENK_GARANTISI_YOLU = '/kargo-ve-iade#renk-garantisi'

/** Ürün sayfasındaki satır; öbür metinler ürünü bu satırla tarif eder. */
export const RENK_GARANTISI_SATIRI = `Kararmaya karşı ${RENK_GARANTISI_AY} ay garanti`

const kodYap = (kod: string | null | undefined) => (kod ?? '').trim().toLocaleUpperCase('en')

/** Panelde yazılan ürün kodları: boşluk, virgül ya da satırla ayrılır. */
export function renkGarantisiKodlari(metin: string | null | undefined): Set<string> {
  return new Set((metin ?? '').split(/[\s,;]+/).map(kodYap).filter(Boolean))
}

/** Listedeki ürün çelik değilse (malzemesi sonradan düzeltildiyse) garanti kendiliğinden kalkar. */
export function renkGarantisindeMi(
  urun: { trendyol_barcode?: string | null; material_type?: string | null },
  kodlar: Set<string>
): boolean {
  return urun.material_type === 'stainless_steel' && kodlar.has(kodYap(urun.trendyol_barcode))
}

/** Garanti şartları: sayfa ve sipariş e-postası aynı maddeleri basar. Düz metindir. */
export function renkGarantisiMaddeleri(iletisim: string): { ad: string; metin: string }[] {
  return [
    {
      ad: 'Süre',
      metin: `Ürünü teslim aldığınız günden itibaren ${RENK_GARANTISI_AY} ay.`,
    },
    {
      ad: 'Ne yaparız',
      metin: `Bu süre içinde ürünün gümüş rengi kararırsa aynısını ücretsiz göndeririz; stokta yoksa ürün için ödediğiniz tutarı iade ederiz. Değişim ya da iade, bildiriminizden sonra en geç ${GERI_ODEME_GUN} gün içinde yapılır. Kargo dâhil sizden hiçbir masraf istenmez.`,
    },
    {
      ad: 'Nasıl başvurursunuz',
      metin: `Ürünün fotoğrafını ve sipariş numaranızı ${iletisim} adresine gönderin. Eski ürünü geri göndermeniz gerekmez.`,
    },
    {
      ad: 'Kapsam dışı',
      metin:
        'Kırılma, çizik, taş düşmesi ve klorlu su, çamaşır suyu ya da benzeri kimyasalla temastan doğan renk değişimi. Değiştirilen üründe garanti, ilk teslimattan kalan süre kadar sürer.',
    },
    {
      ad: 'Yasal haklarınız',
      metin: 'Bu garanti ek bir taahhüttür; ayıplı mala ve cayma hakkına ilişkin yasal haklarınız saklıdır.',
    },
  ]
}
