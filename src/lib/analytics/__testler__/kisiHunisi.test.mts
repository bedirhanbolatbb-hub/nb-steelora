import { kisiHunisi } from '../kisiHunisi.ts'

/** Kişi bazlı huni testleri (22 Ara 2026): her kişi her adımda en çok bir kez sayılır. */
let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}

const t0 = Date.parse('2026-12-22T09:00:00Z')
const SIMDI = t0 + 3 * 3600_000
type Ek = { path?: string; ref?: string; cihaz?: string; urun?: string; tutar?: number; meta?: Record<string, unknown> }
const olay = (kisi: string, dk: number, event: string, e: Ek = {}) => ({
  event,
  session_id: kisi,
  occurred_at: new Date(t0 + dk * 60_000).toISOString(),
  path: e.path ?? '/',
  referrer_host: e.ref ?? null,
  device: e.cihaz ?? 'mobile',
  product_id: e.urun ?? null,
  value: e.tutar ?? null,
  meta: e.meta ?? null,
})
const isaret = (kisi: string, dk: number, path = '/') => olay(kisi, dk, 'page_view', { path, meta: { js: 1 } })
const satir = (ad: string, ...n: number[]) => ({ ad, ziyaretci: n[0], urunGoren: n[1], sepeteEkleyen: n[2], odemeAcan: n[3], siparisVeren: n[4] })

const olaylar = [
  // A: ChatGPT'den ürüne indi (tarayıcı işareti önce düştü), havaleyle sipariş verdi.
  isaret('A', 0, '/urun/x'),
  olay('A', 0, 'page_view', { path: '/urun/x', meta: { utm_source: 'chatgpt.com' } }),
  olay('A', 0, 'product_view', { path: '/urun/x', urun: 'u1' }),
  olay('A', 1, 'add_to_cart', { path: '/urun/x', urun: 'u1', tutar: 400, meta: { quantity: 1 } }),
  olay('A', 2, 'page_view', { path: '/odeme' }),
  olay('A', 3, 'begin_checkout', { path: '/odeme' }),
  olay('A', 4, 'page_view', { path: '/siparis-tamamlandi' }),
  // B: Instagram'dan ana sayfaya, kartı iki kez reddedildi, sepeti yarım kaldı.
  isaret('B', 10),
  olay('B', 10, 'page_view', { ref: 'l.instagram.com' }),
  olay('B', 11, 'product_view', { path: '/urun/y', urun: 'u2' }),
  olay('B', 12, 'add_to_cart', { path: '/urun/y', urun: 'u2', tutar: 300, meta: { quantity: 1 } }),
  olay('B', 13, 'begin_checkout', { path: '/odeme' }),
  olay('B', 14, 'page_view', { path: '/odeme/basarisiz' }),
  olay('B', 15, 'begin_checkout', { path: '/odeme' }),
  olay('B', 16, 'page_view', { path: '/odeme/basarisiz' }),
  // C: doğrudan geldi, tek sayfa.
  isaret('C', 20),
  olay('C', 20, 'page_view', { cihaz: 'desktop' }),
  // D: dünden süren ziyaret (işaret yok, kaynak yok); 2 ekledi, 1 azalttı.
  olay('D', 30, 'page_view', { path: '/kategori/kolye' }),
  olay('D', 31, 'add_to_cart', { path: '/kategori/kolye', urun: 'u1', tutar: 800, meta: { quantity: 2 } }),
  olay('D', 32, 'remove_from_cart', { path: '/sepet', urun: 'u1', meta: { quantity: 1, adet: 1 } }),
  // E: ekledi, sildi, geri aldı, adedi artırdı; şu an sitede.
  isaret('E', 170),
  olay('E', 170, 'page_view', { ref: 'google.com' }),
  olay('E', 171, 'add_to_cart', { urun: 'u3', tutar: 100, meta: { quantity: 1 } }),
  olay('E', 172, 'remove_from_cart', { urun: 'u3', meta: { quantity: 1 } }),
  olay('E', 173, 'add_to_cart', { urun: 'u3', tutar: 100, meta: { quantity: 1, geri: 1 } }),
  olay('E', 174, 'add_to_cart', { urun: 'u3', tutar: 200, meta: { quantity: 2, adet: 1 } }),
  // Siparişin kendi satırı kişi değildir.
  olay('order:NBS-1', 5, 'purchase', { path: '/odeme', cihaz: 'desktop', tutar: 400 }),
]
const h = kisiHunisi(olaylar, SIMDI)

esit('toplam: sipariş satırı kişi değil, iki kart denemesi tek kişi', h.toplam, satir('Toplam', 5, 2, 4, 2, 1))
esit('kaynak', h.kaynak, [
  satir('ChatGPT', 1, 1, 1, 1, 1),
  satir('Doğrudan', 1, 0, 0, 0, 0),
  satir('Google', 1, 0, 1, 0, 0),
  satir('Instagram', 1, 1, 1, 1, 0),
  satir('Süren ziyaret', 1, 0, 1, 0, 0),
])
esit('giriş sayfası', h.giris.map((s) => [s.ad, s.ziyaretci]), [['Ana sayfa', 3], ['/kategori/kolye', 1], ['Ürün sayfaları', 1]])
esit('cihaz', h.cihaz.map((s) => [s.ad, s.ziyaretci]), [['Telefon', 5]])
esit('yarım sepet: sipariş veren ve sitede olan girmez, en yenisi üstte', h.yarimSepetler.map((s) => [s.kaynak, s.tutar, s.sonAdim]), [
  ['Süren ziyaret', 400, 'sepet'],
  ['Instagram', 300, 'kart reddedildi'],
])
esit('yarım sepet: adet azaltma düşülür', h.yarimSepetler[0].urunler, [{ id: 'u1', adet: 1 }])

const sonra = kisiHunisi(olaylar, SIMDI + 3600_000).yarimSepetler[0]
esit('geri alınan ve artırılan ürün sepettedir (3 adet, 300 TL)', [sonra.urunler, sonra.tutar], [[{ id: 'u3', adet: 3 }], 300])

const coksayfa = kisiHunisi(Array.from({ length: 15 }, (_, i) => olay(`k${i}`, i, 'page_view', { path: `/kategori/${String(i).padStart(2, '0')}` })), SIMDI)
esit('12 giriş sayfasından fazlası tek satırda toplanır', [coksayfa.giris.length, coksayfa.giris.find((s) => s.ad === 'Diğer sayfalar')?.ziyaretci], [13, 3])
esit('olay yoksa boş rapor', kisiHunisi([], SIMDI), { toplam: null, giris: [], kaynak: [], cihaz: [], yarimSepetler: [] })

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
