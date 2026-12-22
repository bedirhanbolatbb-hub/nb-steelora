import { strict as assert } from 'node:assert'
import { halefBul } from '../catalog/halefUrun.ts'
import { ayniModeldekiler, benzerleriSec, birlikteOner, renkAdi, renkEsiBul, type OneriUrunu } from '../catalog/oneri.ts'

/** Öneri, öteki renk ve halef kuralları (22 Ara 2026). */
let gecen = 0
function esit(ad: string, gelen: unknown, beklenen: unknown) {
  assert.deepEqual(gelen, beklenen, ad)
  gecen++
}

let sira = 0
function urun(kod: string, ty: string, ek: Partial<OneriUrunu> = {}): OneriUrunu {
  sira++
  return {
    id: kod,
    slug: kod.toLowerCase(),
    trendyol_title: ty,
    override_title: null,
    trendyol_price: 399.9,
    override_price: null,
    trendyol_stock: 3,
    trendyol_category: 'Çelik Kolye',
    trendyol_barcode: kod,
    trendyol_model_code: kod,
    trendyol_color: null,
    gender: 'women',
    material_type: 'stainless_steel',
    variant_label: null,
    created_at: new Date(Date.UTC(2026, 2, 1, 0, sira)).toISOString(),
    ...ek,
  }
}
const kodlar = (l: OneriUrunu[]) => l.map((u) => u.id)

// ── Birlikte takılabilecekler ──
const ay = urun('K1', 'Ay Yıldız Kolye Gold')
const katalog = [
  ay,
  urun('K2', 'Yıldız Kolye Gold'),
  urun('K3', 'Ay Kolye Gold'),
  urun('K4', 'Kalp Kolye Gümüş Renk'),
  urun('E1', 'Ay Yıldız Küpe Gold', { trendyol_category: 'Çelik Küpe' }),
  urun('E2', 'Ay Yıldız Küpe Gold Büyük', { trendyol_category: 'Çelik Küpe', trendyol_stock: 0 }),
  urun('B1', 'Yıldız Bileklik Gold', { trendyol_category: 'Çelik Bileklik' }),
  urun('B2', 'Ay Yıldız Ayarlanabilir Bileklik Gold', { trendyol_category: 'Çelik Bileklik', gender: 'men' }),
  urun('S1', 'Ay Yıldız Gold Set', { trendyol_category: 'Takı Seti' }),
]
const birlikte = kodlar(birlikteOner(ay, katalog))
esit('iki tamamlayıcı tür + iki aynı tür', [birlikte.slice(0, 2), birlikte.length], [['E1', 'B1'], 4])
esit('stoksuz, başka cinsiyet, set ve ürünün kendisi önerilmez', birlikte.filter((k) => ['E2', 'B2', 'S1', 'K1'].includes(k)), [])
esit('aynı katalogda aynı sonuç', kodlar(birlikteOner(ay, [...katalog].reverse())), birlikte)
esit(
  'öne çıkarılmayan model önerilmez, kendi sayfasında öneri alır',
  [
    kodlar(birlikteOner(ay, [ay, urun('NBK080', 'Ay Yıldız Kanatlı Kalp Kolye Gold'), urun('K2', 'Yıldız Kolye Gold')])),
    kodlar(birlikteOner(urun('NBK081', 'Kanatlı Kalp Kolye'), [ay])),
  ],
  [['K2'], ['K1']]
)
esit('sette set önerilir', kodlar(birlikteOner(urun('S2', 'Kalp Set', { trendyol_category: 'Takı Seti' }), katalog))[0], 'S1')

// ── Öteki renk ──
const altin = urun('R1', 'Zirkon Kelebek Model Gold Renk Bileklik', { override_title: 'Zirkon Taşlı Kelebek Gold Bileklik' })
const gumus = urun('R2', 'Zirkon Kelebek Model Gümüş Renk Bileklik', { override_title: 'Kelebek Bileklik' })
esit('Trendyol adı renk dışında aynı', [renkEsiBul(altin, [altin, gumus])?.id, renkAdi(gumus)], ['R2', 'gümüş'])
esit('tükenen eş gösterilmez', renkEsiBul(altin, [altin, { ...gumus, trendyol_stock: 0 }]), null)
const ayniAd = { override_title: 'Kelebek Bileklik' }
esit('zaten seçenek şeridinde duran renk ikinci kez yazılmaz', renkEsiBul({ ...altin, ...ayniAd }, [{ ...altin, ...ayniAd }, gumus]), null)
const siyah = urun('M1', 'Siyah Taşlı Vintage Küpe', { trendyol_model_code: 'MDL', trendyol_color: 'Siyah', trendyol_price: 499.9 })
const beyaz = urun('M2', 'İnci Vintage Küpe', { trendyol_model_code: 'MDL', trendyol_color: 'Beyaz' })
esit('aynı model kodu, başka renk', [renkEsiBul(siyah, [siyah, beyaz])?.id, renkAdi(beyaz)], ['M2', 'beyaz'])
const harfA = urun('H-1', 'Harf Küpe', { trendyol_model_code: 'HRF', trendyol_color: 'A' })
const harfM = urun('H-2', 'Harf Model Küpe', { trendyol_model_code: 'HRF', trendyol_color: 'M' })
esit('renk alanındaki harf renk değildir', renkEsiBul(harfA, [harfA, harfM]), null)
// Renk değiştiren müşterinin sepetine başka harf girmesin (22 Ara 2026).
const balon = (id: string, renk: string, harf: string) =>
  urun(id, `Balon Harf Kolye ${renk}`, { override_title: `Balon Harf Kolye — ${renk} · ${harf}`, trendyol_color: renk === 'Gold' ? 'Altın' : 'Gümüş' })
const goldA = balon('BG-A', 'Gold', 'A')
esit('harfin öteki rengi aynı harftir', renkEsiBul(goldA, [goldA, balon('BS-E', 'Silver', 'E'), balon('BS-A', 'Silver', 'A')])?.id, 'BS-A')
esit('aynı harf yoksa bağlantı basılmaz', renkEsiBul(goldA, [goldA, balon('BS-E', 'Silver', 'E')]), null)
esit('harfi yazılmamış harfli takıda bağlantı basılmaz', renkEsiBul({ ...goldA, override_title: 'Balon Harf Kolye — Gold' }, [balon('BS-E', 'Silver', 'E')]), null)
const mor = urun('MM1', 'Mineli Kolye Gold', { trendyol_model_code: 'MIN', trendyol_color: 'Mor' })
const pembe = urun('MM2', 'Mineli Kolye Gold', { trendyol_model_code: 'MIN', trendyol_color: 'Pembe', trendyol_price: 449.9 })
esit('metali aynı eşte mine rengi yazılır', renkAdi(renkEsiBul(mor, [mor, pembe])!, mor), 'pembe')
esit(
  'yalnız adı benzeyen ürün, gerçek eşi varken eş sayılmaz',
  renkEsiBul(urun('N1', 'Güneş Ay Kolye Gümüş', { override_title: 'Silver Ay Yıldız Kolye' }), [
    urun('N2', 'Hilal Kolye Gold', { override_title: 'Ay Yıldız Kolye Gold' }),
    urun('N3', 'Hilal Kolye Silver', { override_title: 'Ay Yıldız Kolye Silver' }),
  ]),
  null
)

// ── Satıştan kalkan ürün ──
const yuzuk = (no: string, ek: Partial<OneriUrunu> = {}) =>
  urun(`NBY025-${no}`, 'Vida Detaylı Gold Yüzük', { trendyol_category: 'Çelik Yüzük', trendyol_model_code: null, variant_label: no, trendyol_color: 'Altın', ...ek })
const yedi = yuzuk('7')
const sekiz = yuzuk('8')
esit('başka ölçü halef değildir', halefBul(sekiz, [yedi]), null)
esit('ama aynı modelin seçeneği olarak gösterilir', kodlar(ayniModeldekiler(sekiz, [yedi, ay])), ['NBY025-7'])
esit('aynı seçenek yeni barkodla: halef', halefBul(sekiz, [yedi, { ...sekiz, id: 'yeni', trendyol_barcode: 'YENI', trendyol_model_code: 'X' }])?.id, 'yeni')
esit('rengi bilinmeyen ürün yönlenmez', halefBul(yuzuk('8', { trendyol_color: null }), [{ ...sekiz, id: 'yeni' }]), null)
const harfKolye = (renk: string, id: string) => urun(id, 'Kalp Detaylı Harf Kolye', { trendyol_color: renk })
esit('harfi bilinmeyen harfli takı yönlenmez', halefBul(harfKolye('Altın', 'h1'), [harfKolye('Altın', 'h2')]), null)
esit('harfi aynı olan yönlenir', halefBul(harfKolye('M', 'h1'), [harfKolye('N', 'h2'), harfKolye('M', 'h3')])?.id, 'h3')
esit('ürün kendi halefi olmaz', halefBul(sekiz, [sekiz]), null)
esit('benzer ad artık yetmez', halefBul(urun('Y1', 'Yıldız Charm Bileklik', { trendyol_color: 'Altın' }), [urun('Y2', 'Kalp Yıldız Charm Bileklik', { trendyol_color: 'Altın' })]), null)
esit('benzerler aynı türden, aynı modeli tekrarlamadan', kodlar(benzerleriSec(ay, katalog)).sort(), ['K2', 'K3', 'K4'])

console.log(`✓ ${gecen} öneri testi geçti`)
