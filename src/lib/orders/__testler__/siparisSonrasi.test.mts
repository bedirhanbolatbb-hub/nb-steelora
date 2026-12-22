/** Sipariş sonrası saf hesaplar: tutar dökümü, havale takibi, arama, müşteriye söylenen durum (22 Ara 2026). */
import { borcToplami, gunYaz, havaleGecikmeGunu, havaleIadeBorclari, sonOdemeGunu } from '@/lib/orders/havaleTakibi'
import { gecenIsGunu } from '@/lib/orders/bekleyenIsler'
import { epostaDeseni, epostaDuzelt, siparisNoDuzelt, takipKoduAdaylari } from '@/lib/orders/siparisArama'
import { siparisDurumuIcin } from '@/lib/orders/otomatikDurum'
import { odemeZamani, siparisKalemleri, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { satirTutari, siparisTutarlari } from '@/lib/orders/tutarlar'
import { takipAdimi, takipDurumu } from '@/lib/orders/takipDurumu'
import { validateOrderStatusTransition } from '@/lib/orders/statusTransitions'
import { eksigiDagit, eksikAdet, geriEklenecekAdet } from '@/lib/orders/stokEksigi'
import { satisMi } from '@/lib/analytics/kampanyaRaporu'

let gecti = 0
let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)} (beklenen ${JSON.stringify(beklenen)})`}`)
  if (ok) gecti++
  else kaldi++
}

const KALEMLER = [
  { productId: 'a', name: 'Küpe', quantity: 1, price: 399.9 },
  { productId: 'b', name: 'Bileklik', quantity: 2, price: 499.9 },
  { productId: 'KARGO', name: 'Kargo', quantity: 1, price: 0 },
]
const kart = (ek: Partial<SiparisSatiri> = {}): SiparisSatiri => ({
  order_number: 'NBS-1797888449308',
  status: 'paid',
  items: KALEMLER,
  shipping_cost: 0,
  discount_amount: 349.93,
  total: 1049.77,
  iyzico_payment_id: 'tosla:NBS-1797888449308',
  created_at: '2026-12-22T09:00:00Z',
  metadata: { odeme_yontemi: 'kart', kart: { durum: 'odendi', odendi_at: '2026-12-22T09:01:00Z' } },
  ...ek,
})
const havale = (h: NonNullable<SiparisSatiri['metadata']>['havale'], ek: Partial<SiparisSatiri> = {}): SiparisSatiri => ({
  ...kart(),
  status: 'pending',
  iyzico_payment_id: null,
  ...ek,
  metadata: { odeme_yontemi: 'havale', havale: { son_odeme: '2026-12-24T09:00:00Z', ...h }, ...(ek.metadata ?? {}) },
})

console.log('tutar dökümü')
esit('KARGO sözde kalemi elenir', siparisKalemleri(KALEMLER).length, 2)
esit('satır tutarı 2 × 499,90', satirTutari(KALEMLER[1]), 999.8)
const t = siparisTutarlari(kart())
esit('ara toplam', t.araToplam, 1399.7)
esit('kampanya indirimi', t.kampanyaIndirimi, 349.93)
esit('satırlar toplamı tutar', Math.round((t.araToplam - t.kampanyaIndirimi + t.kargo) * 100) / 100, t.toplam)
const th = siparisTutarlari(havale({ indirim: { oran: 10, tutar: 104.98 } }, { discount_amount: 454.91, total: 944.79 }))
esit('havale indirimi ayrı satır', th.havaleIndirimi, { oran: 10, tutar: 104.98 })
esit('kampanya payı', th.kampanyaIndirimi, 349.93)
const tk = siparisTutarlari(kart({ items: [KALEMLER[1]], total: 749.85 }))
esit('ürün çıkarılınca döküm kalan toplamı tutar', [tk.araToplam, tk.kampanyaIndirimi, tk.toplam], [999.8, 249.95, 749.85])
esit('indirimsiz siparişte indirim satırı yok', siparisTutarlari(kart({ discount_amount: 0, total: 1399.7 })).kampanyaIndirimi, 0)

console.log('havale takibi')
esit('son gün açık yazılır', sonOdemeGunu(havale({})), '24 Aralık Perşembe')
esit('gece yarısından sonra İstanbul günü', gunYaz('2026-12-23T21:30:00Z'), '24 Aralık Perşembe')
esit('son günün akşamı hâlâ sürede', havaleGecikmeGunu(havale({}), new Date('2026-12-24T20:30:00Z')), 0)
esit('ertesi gün 1 gün gecikmiş', havaleGecikmeGunu(havale({}), new Date('2026-12-24T21:30:00Z')), 1)
esit('ödenmişse gecikme yok', havaleGecikmeGunu(havale({}, { status: 'paid' }), new Date('2027-01-10T00:00:00Z')), 0)
esit('ödenmeden iptal: borç yok', havaleIadeBorclari(havale({}, { status: 'cancelled' })), [])
const odendi = { odeme_onaylandi: '2026-12-23T10:00:00Z' }
esit('ödenip iptal: borç var', havaleIadeBorclari(havale(odendi, { status: 'cancelled' })), [{ tutar: 1049.77, neden: 'iptal' }])
esit(
  'para gönderilince borç kapanır',
  havaleIadeBorclari(havale(odendi, { status: 'cancelled', payment_refunded_at: '2026-12-24T10:00:00Z' })),
  []
)
const cikarilan = havale(odendi, {
  status: 'preparing',
  metadata: { iptal_kalemler: [
    { ad: 'Küpe', iadeTutari: 299.92, saglayici: 'havale', gonderildi_at: null },
    { ad: 'Yüzük', iadeTutari: 100, saglayici: 'havale', gonderildi_at: '2026-12-24T10:00:00Z' },
  ] },
})
esit('çıkarılan ürünün gönderilmemiş bedeli', havaleIadeBorclari(cikarilan), [{ tutar: 299.92, neden: 'urun', ad: 'Küpe' }])
esit('borç toplamı', borcToplami(havaleIadeBorclari({ ...cikarilan, status: 'cancelled' })), 1349.69)
esit('kart siparişinde havale borcu olmaz', havaleIadeBorclari(kart({ status: 'cancelled' })), [])

console.log('iş günü')
esit('pazartesi → perşembe 3 iş günü', gecenIsGunu(new Date('2026-12-21T08:00:00Z'), new Date('2026-12-24T06:00:00Z')), 3)
esit('cuma → pazartesi 1 iş günü', gecenIsGunu(new Date('2026-12-18T08:00:00Z'), new Date('2026-12-21T06:00:00Z')), 1)
esit('aynı gün 0', gecenIsGunu(new Date('2026-12-21T08:00:00Z'), new Date('2026-12-21T15:00:00Z')), 0)

console.log('sipariş arama')
for (const y of ['NBS-1797887889604', 'nbs-1797887889604', '1797887889604', '#NBS 1797887889604', ' NBS1797887889604 ']) {
  esit(`numara: ${JSON.stringify(y)}`, siparisNoDuzelt(y), 'NBS-1797887889604')
}
esit('rakamsız metin sipariş sayılmaz', siparisNoDuzelt('merhaba'), 'MERHABA')
esit('e-posta küçültülür', epostaDuzelt(' Irem.S10@Ornek.TEST '), 'irem.s10@ornek.test')
esit('Türkçe klavyenin İ harfi', epostaDuzelt('İrem@ornek.test'), 'irem@ornek.test')
esit('joker karakterler kaçırılır', epostaDeseni('a_b%c@x.y'), 'a\\_b\\%c@x.y')
esit('yıldızlı adres aranmaz', epostaDeseni('a*@x.y'), null)
esit('takip kodu boşluksuz ve büyük', takipKoduAdaylari(' heps 936 708 080 ')[0], 'HEPS936708080')
esit('kısa kod aranmaz', takipKoduAdaylari('ABC12'), [])
esit('tek istekte birden çok kod aranmaz', takipKoduAdaylari('HEPS936708080","HEPS936708081'), [])
esit('tireli kod aranır', takipKoduAdaylari('yk-2026-0001234')[0], 'YK-2026-0001234')

console.log('kargo → sipariş durumu')
esit('etiket basıldı: ilerletmez', siparisDurumuIcin('kargoya_verildi'), null)
esit('hazırlanıyor: ilerletmez', siparisDurumuIcin('hazirlaniyor'), null)
esit('yolda → shipped', siparisDurumuIcin('yolda'), 'shipped')
esit('dağıtımda → shipped', siparisDurumuIcin('dagitimda'), 'shipped')
esit('teslim edildi → delivered', siparisDurumuIcin('teslim_edildi'), 'delivered')
esit('teslim edilemedi: ilerletmez', siparisDurumuIcin('teslim_edilemedi'), null)
esit('kargodaki sipariş iptal edilebilir', validateOrderStatusTransition('shipped', 'cancelled'), null)
esit('teslim edilen iptal edilemez', Boolean(validateOrderStatusTransition('delivered', 'cancelled')), true)

console.log('müşteriye söylenen durum')
const simdi = new Date('2026-12-22T10:00:00Z')
const d = (o: SiparisSatiri, p: Parameters<typeof takipDurumu>[1] = null) => takipDurumu(o, p, simdi)
esit('bekleyen havale', d(havale({})).baslik, 'Ödemeniz bekleniyor')
esit('bekleyen havale son günü söyler', d(havale({})).mesaj?.includes('24 Aralık Perşembe'), true)
esit('bekleyen havale "hazırlanıyor" demez', /hazırlanıyor/i.test(JSON.stringify(d(havale({})))), false)
esit('süresi geçen havale', takipDurumu(havale({}), null, new Date('2026-12-27T10:00:00Z')).mesaj?.startsWith('Havale/EFT henüz'), true)
const bekleyenKart = (durum: string) => kart({ status: 'pending', iyzico_payment_id: null, metadata: { odeme_yontemi: 'kart', kart: { durum } } })
esit('reddedilen kart', d(bekleyenKart('basarisiz')).mesaj, 'Bu siparişin ödemesi tamamlanmadı; kartınızdan çekim yapılmadı.')
esit('sonucu bekleyen kart: çekim yapılmadı DEMEZ', /çekim yapılmadı/.test(d(bekleyenKart('bekliyor')).mesaj ?? ''), false)
esit('kart girmeden dönen müşteri yeniden sipariş verebileceğini okur', /yeniden sipariş verebilirsiniz/.test(d(bekleyenKart('bekliyor')).mesaj ?? ''), true)
esit('incelemedeki ödeme: yeni ödeme yapmayın', /yeni bir ödeme yapmayın/.test(d(bekleyenKart('inceleme')).mesaj ?? ''), true)
esit('sonucu bekleyen kart: kontrol düğmesi', d(bekleyenKart('bekliyor')).eylem, 'odeme-kontrol')
esit('ödenmiş: tahmini teslim ödeme gününden', d(kart()).tahminiTeslim, '24–31 Aralık')
esit('tahmin geçtiyse yazılmaz', takipDurumu(kart(), null, new Date('2027-01-20T10:00:00Z')).tahminiTeslim, null)
esit('kargoda, gönderi kaydı yok', d(kart({ status: 'shipped' })).baslik, 'Siparişiniz kargoda')
esit('teslim edildi', d(kart({ status: 'delivered' })).baslik, 'Siparişiniz teslim edildi')
esit('teslim edilemedi', d(kart({ status: 'shipped' }), 'teslim_edilemedi').eylem, 'bize-yazin')
esit('iptal: ödenmemiş havale', d(havale({}, { status: 'cancelled' })).mesaj, 'Ödeme alınmadığı için iade işlemi gerekmedi.')
esit('iptal: ödenmiş havale kart demez', /kart/i.test(d(havale(odendi, { status: 'cancelled' })).mesaj ?? ''), false)
esit('iptal: ödenmiş havale "gönderildi" demez', /gönderildi/.test(d(havale(odendi, { status: 'cancelled' })).mesaj ?? ''), false)
esit('iptal: iadesi yapılmış kart', d(kart({ status: 'cancelled', payment_refunded_at: '2026-12-22T09:30:00Z' })).mesaj?.startsWith('Ödemeniz kartınıza iade edildi.'), true)
esit('adım: ödendi', takipAdimi(kart()), 0)
esit('adım: kargoda', takipAdimi(kart({ status: 'shipped' })), 1)
esit('adım: dağıtımda', takipAdimi(kart({ status: 'shipped' }), 'dagitimda'), 2)
esit('adım: teslim', takipAdimi(kart({ status: 'delivered' })), 3)
esit('ödeme zamanı: bekleyende yok', odemeZamani(havale({})), null)

console.log('satış sayımı')
esit('ödenmiş satıştır', satisMi({ status: 'paid' }), true)
esit('bekleyen satış değildir', satisMi({ status: 'pending' }), false)
esit('iptal satış değildir', satisMi({ status: 'cancelled' }), false)
esit('iadesi yapılmış satış değildir', satisMi({ status: 'delivered', payment_refunded_at: '2026-12-22' }), false)

console.log('\nStoğu yetmeyen sipariş: olmayan parça geri eklenmez')
{
  const eksikli = { status: 'paid', metadata: { stok_eksik: { b: 1 } } }
  esit('eksik kaydı yoksa tam adet geri eklenir', geriEklenecekAdet(kart(), 'b', 2), 2)
  esit('2 adet satıldı, 1 eksikti → 1 geri eklenir', geriEklenecekAdet(eksikli, 'b', 2), 1)
  esit('hiç yoktu → geri eklenmez', geriEklenecekAdet(eksikli, 'b', 1), 0)
  esit('başka ürün etkilenmez', geriEklenecekAdet(eksikli, 'a', 1), 1)
  esit('yola çıkmış pakette ürün eldeydi', geriEklenecekAdet({ ...eksikli, status: 'shipped' }, 'b', 1), 1)
  esit('bozuk kayıt sıfır sayılır', eksikAdet({ metadata: { stok_eksik: { b: Number('x') } } }, 'b'), 0)

  const satis = (order_id: string, delta: number, direction = 'satis') => ({ order_id, product_id: 'p', direction, delta })
  esit('eksik en yeni siparişe yazılır', eksigiDagit([satis('eski', -1), satis('yeni', -1)], 1), [
    { orderId: 'yeni', productId: 'p', adet: 1 },
  ])
  esit('birden çok siparişe dağılır', eksigiDagit([satis('eski', -2), satis('yeni', -1)], 2), [
    { orderId: 'yeni', productId: 'p', adet: 1 },
    { orderId: 'eski', productId: 'p', adet: 1 },
  ])
  esit('iade satırına yazılmaz', eksigiDagit([satis('x', 1, 'iade')], 1), [])
}

console.log(`\n  ${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
