/**
 * Instagram paylaşımları → sitedeki ürünler.
 *
 * Profildeki bağlantıdan gelen ziyaretçi, gönderide gördüğü parçayı ana
 * sayfada arıyordu; çoğu bulamadan çıkıyor (Kasım 2026 ölçümü: sosyal medyadan
 * gelen 22 ziyaretçiden sepete ekleyen yok). Bu liste o ziyaretçiye paylaşım
 * sırasıyla aynı ürünleri gösterir (bkz. /instagram ve proxy.ts).
 *
 * Neden kod içinde: görseli hazırlayan, paylaşan ve bu listeyi güncelleyen
 * aynı iş akışı. Ürün barkodla (sitedeki model kodu, ör. NBB128) bağlanır;
 * pasife düşen ürün products_display'den zaten gelmez.
 *
 * `yayin` saati gelmeden paylaşım listede görünmez: planlanmış gönderi
 * Instagram'a çıkmadan sitede "paylaştık" denmesin. Bu yüzden önümüzdeki
 * gönderiler de baştan yazılabilir. Ürün kodu olmayan gönderiler (kutu, not,
 * teslim) listeye girmez.
 */
export type InstagramPaylasimi = {
  /** Yayın anı, Türkiye saatiyle ISO (ör. 2026-11-07T20:30:00+03:00). */
  yayin: string
  baslik: string
  /** products.trendyol_barcode — sitedeki model kodu. Sıra gönderideki sıradır. */
  barkodlar: string[]
}

export const INSTAGRAM_PAYLASIMLARI: InstagramPaylasimi[] = [
  {
    yayin: '2027-01-10T19:30:00+03:00',
    baslik: 'Leopar küpe, mektup kolye',
    barkodlar: ['NBKP107', 'NBK200'],
  },
  {
    yayin: '2027-01-07T13:15:00+03:00',
    baslik: 'Bir bordo, üç küpe',
    barkodlar: ['NBKP092-1', 'NBKP091-', 'NBKP088'],
  },
  {
    yayin: '2027-01-06T19:30:00+03:00',
    baslik: 'Kruvasan model bombeli küpe',
    barkodlar: ['NBKP055'],
  },
  {
    yayin: '2027-01-04T19:30:00+03:00',
    baslik: 'Vintage küpe neyle takılır?',
    barkodlar: ['NBKP055', 'NBKP098', 'NBKP092-1'],
  },
  {
    yayin: '2027-01-02T19:30:00+03:00',
    baslik: 'Kulağın haritası',
    barkodlar: ['NBKP013'],
  },
  {
    yayin: '2027-01-01T19:30:00+03:00',
    baslik: 'Bahar en çok kışın özlenir',
    barkodlar: ['NBK083'],
  },
  {
    yayin: '2026-12-29T13:15:00+03:00',
    baslik: 'Yeni yıl için kendinize bir hediye',
    barkodlar: ['NBKP107', 'NBK195', 'NBKP092-1', 'NBB131'],
  },
  {
    yayin: '2026-12-27T13:15:00+03:00',
    baslik: 'Dört parça: bileklik ve küpe',
    barkodlar: ['NBB050-1', 'NBKP055', 'NBB128', 'NBKP091-'],
  },
  {
    yayin: '2026-12-25T13:15:00+03:00',
    baslik: 'Zirkon taşlı parçalar',
    barkodlar: ['NBB117', 'NBK105', 'NBK080', 'NBB126'],
  },
  {
    yayin: '2026-12-23T13:15:00+03:00',
    baslik: 'Yıldızlar ve kelebekler',
    barkodlar: ['NBB116', 'NBB050-1', 'NBB051-1', 'NBB125'],
  },
  {
    yayin: '2026-12-21T13:15:00+03:00',
    baslik: 'Bütçeye göre hediye rehberi',
    barkodlar: ['NBKP053', 'NBK080', 'NBK195', 'NBK105', 'NBB137', 'NBSET08', 'NBSET03'],
  },
  {
    yayin: '2026-12-17T13:15:00+03:00',
    baslik: 'Charm bileklikler',
    barkodlar: ['NBB128', 'NBB129', 'NBB131', 'NBB132', 'NBB126'],
  },
  {
    yayin: '2026-12-15T13:15:00+03:00',
    baslik: 'Kolye ve küpe ikilileri',
    barkodlar: ['NBK200', 'NBKP107', 'NBK195', 'NBKP055', 'NBK105', 'NBKP053'],
  },
  {
    yayin: '2026-12-13T13:15:00+03:00',
    baslik: 'Gümüş renk seçkisi',
    barkodlar: ['NBK080', 'NBB136', 'NBB098', 'NBSET02', 'NBSET05'],
  },
  {
    yayin: '2026-12-11T13:15:00+03:00',
    baslik: 'Vintage küpeler',
    barkodlar: ['NBKP055', 'NBKP085', 'NBKP053', 'NBKP092-1', 'NBKP091-'],
  },
  {
    yayin: '2026-12-07T13:15:00+03:00',
    baslik: 'Yılbaşı gecesi için gold kombin',
    barkodlar: ['NBK195', 'NBKP055', 'NBB050-1', 'NBB125'],
  },
  {
    yayin: '2026-12-05T13:15:00+03:00',
    baslik: 'Hediye setleri: kolye, bileklik ve küpe',
    barkodlar: ['NBSET03', 'NBSET04', 'NBSET08', 'NBSET09'],
  },
  {
    yayin: '2026-12-03T13:15:00+03:00',
    baslik: 'Kolye ve bileklik: üç uyumlu ikili',
    barkodlar: ['NBK105', 'NBB137', 'NBK080', 'NBB098', 'NBK195', 'NBB125'],
  },
  {
    yayin: '2026-12-01T13:15:00+03:00',
    baslik: 'Yılbaşı hediye rehberi',
    barkodlar: ['NBK080', 'NBK105', 'NBB136', 'NBKP055'],
  },
]

/** Yayın saati gelmiş paylaşımlar, en yenisi başta. */
export function yayindakiPaylasimlar(simdi: number = Date.now()): InstagramPaylasimi[] {
  return INSTAGRAM_PAYLASIMLARI.filter((p) => {
    const t = Date.parse(p.yayin)
    return Number.isFinite(t) && t <= simdi
  }).sort((a, b) => Date.parse(b.yayin) - Date.parse(a.yayin))
}

const TAZELIK_GUN = 10

/**
 * Seçki güncel mi? Liste 9 Kasım'da kalmıştı; Instagram'dan gelen altı hafta
 * boyunca "en yeni paylaşım en üstte" yazan eski bir sayfa gördü (22 Ara 2026).
 * En yeni kayıt 10 günden eskiyse ziyaretçi ana sayfada kalır (proxy.ts).
 */
export function paylasimSeckisiTaze(simdi: number = Date.now()): boolean {
  const enYeni = yayindakiPaylasimlar(simdi)[0]
  return Boolean(enYeni) && simdi - Date.parse(enYeni.yayin) < TAZELIK_GUN * 86_400_000
}
