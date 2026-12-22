/** E-posta şablonları: yazım kuralları, kaçırma, tutar dökümü, havale/kart cümleleri (22 Ara 2026). */
import * as S from '@/lib/emails/templates'
import { duzMetin } from '@/lib/emails/send'
import { eksikPostalar } from '@/lib/emails/bildirimSuprugu'
import { iptalPostasiGerekli } from '@/lib/emails/siparisPostasi'
import type { SiparisEki } from '@/lib/emails/parcalar'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'

let gecti = 0
let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)} (beklenen ${JSON.stringify(beklenen)})`}`)
  if (ok) gecti++
  else kaldi++
}

const NO = 'NBS-1797888449308'
const ODENDI = '2026-12-22T09:01:00Z'
const kart: SiparisSatiri = {
  id: '1',
  order_number: NO,
  status: 'paid',
  guest_email: 'musteri@ornek.test',
  items: [
    { productId: 'a', name: 'Burgu Küpe', quantity: 1, price: 399.9 },
    { productId: 'b', name: 'Yılan <i>Bileklik</i>', quantity: 2, price: 499.9 },
  ],
  shipping_cost: 0,
  discount_amount: 349.93,
  total: 1049.77,
  shipping_address: {
    full_name: '<a href="https://kotu.example">Tıkla</a>',
    phone: '05551112233',
    city: 'Mersin',
    district: 'Mezitli',
    address: 'Deneme Sok. <img src=x>',
  },
  gift_note: 'Doğum günün kutlu olsun <script>',
  created_at: '2026-12-22T09:00:00Z',
  metadata: { odeme_yontemi: 'kart', kart: { durum: 'odendi', odendi_at: ODENDI } },
}
const havale = (h: Record<string, unknown> = {}, ek: Partial<SiparisSatiri> = {}): SiparisSatiri => ({
  ...kart,
  status: 'pending',
  discount_amount: 454.91,
  total: 944.79,
  ...ek,
  metadata: {
    odeme_yontemi: 'havale',
    havale: { alici: 'Satıcı', banka: 'Banka', iban_bicimli: 'TR96 0006', son_odeme: '2026-12-24T09:00:00Z', indirim: { oran: 10, tutar: 104.98 }, ...h },
  },
})
const ek: SiparisEki = { gorseller: { a: 'https://cdn.dsmcdn.com/a/1_org_zoom.jpg' }, sayfalar: { b: 'yilan' }, kampanyaAdi: 'Hoş geldiniz indirimi', satici: 'Satıcı · Adres' }
const simdi = new Date('2026-12-22T10:00:00Z')
const tarih = new Date('2027-02-20T10:00:00Z')

const hepsi: Record<string, { subject: string; html: string }> = {
  onay: S.orderConfirmationEmail(kart, ek, simdi),
  onayHavale: S.orderConfirmationEmail(havale({ odeme_onaylandi: ODENDI }, { status: 'paid' }), ek, simdi),
  talimat: S.havaleTalimatiEmail(havale(), ek),
  kargo: S.shippingNotificationEmail({ ...kart, status: 'shipped' }, ek, { takipNo: 'HEPS936708080', firma: 'HepsiJET' }),
  teslim: S.reviewInviteEmail({ ...kart, status: 'delivered' }, ek),
  iptal: S.orderCancelledEmail({ ...kart, status: 'cancelled', payment_refunded_at: ODENDI }, ek),
  kalem: S.kalemIptalEmail(havale({ odeme_onaylandi: ODENDI }), ek, { ad: 'Küpe', adet: 1, iadeTutari: 299.92 }),
  talep: S.talepTeyidiEmail({ orderNumber: NO, tip: 'return', gonderimGunu: 14 }),
  iadeKodsuz: S.iadeTalimatiEmail({ order: kart, ek, kargoFirmasi: 'HepsiJET', iadeKodu: null, sonGun: tarih, adres: ['Adres'] }),
  iadeKodlu: S.iadeTalimatiEmail({ order: kart, ek, kargoFirmasi: 'HepsiJET', iadeKodu: '4412', sonGun: tarih, adres: ['Adres'] }),
  iadeHavale: S.iadeTamamlandiEmail({ orderNumber: NO, tutar: 1199.7, yontem: 'havale' }),
  iadeKart: S.iadeTamamlandiEmail({ orderNumber: NO, tutar: 1199.7, yontem: 'kart' }),
  ozet: S.siparisOzetiMaili([havale(), kart]),
  kupon: S.secondOrderCouponEmail({ orderNumber: NO, kod: 'NB7K4QX', oran: 10, tip: 'percent', sonKullanim: tarih }),
  kisiselKupon: S.kisiselKuponEmail({ baslik: 'Size özel', govde: 'Metin', kod: 'NB7K4QX', oran: 10, tip: 'percent', sonKullanim: tarih, kullanimHakki: 1 }),
  fatura: S.faturaMaili(NO, 'GIB1'),
  hesap: S.accountDeletedEmail({ anonimSiparis: 1 }),
  yeniSiparis: S.adminNewOrderEmail(kart, ek),
  havaleBekliyor: S.adminHavaleSiparisiEmail(havale(), ek),
  kargoSorunu: S.adminKargoSorunuEmail(kart, { durum: 'teslim_edilemedi', firma: 'HepsiJET', takipKodu: 'X' }),
}
const metin = (ad: string) => duzMetin(hepsi[ad].html)

console.log('bütün postalarda yazım kuralları')
for (const [ad, m] of Object.entries(hepsi)) {
  const duz = `${m.subject}\n${duzMetin(m.html)}`.replace(/https?:\S+/g, '')
  const kusur = [
    /!/.test(duz) && 'ünlem',
    /\p{Extended_Pictographic}/u.test(duz.replace(/[®©]/g, '')) && 'emoji',
    /text-transform/i.test(m.html) && 'text-transform',
    /display:\s*flex/i.test(m.html) && 'flex',
    !/<html lang="tr">/.test(m.html) && 'lang yok',
    /undefined|\bnull\b|NaN/.test(duz) && 'boş değer',
    /<script|<img src=x|<a href="https:\/\/kotu/.test(m.html) && 'kaçırılmamış metin',
  ].filter(Boolean)
  esit(ad, kusur, [])
}

console.log('sipariş bloğu')
for (const parca of ['2 adet × ₺499,90', '₺999,80', 'Ara toplam ₺1.399,70', 'Hoş geldiniz indirimi −₺349,93', 'Kargo Ücretsiz', 'Toplam (KDV dahil) ₺1.049,77', 'Mezitli / Mersin', '0555 111 22 33', 'Hediye notunuz: Doğum günün kutlu olsun <script>', 'Tahmini teslim: 24–31 Aralık']) {
  esit(`onayda: ${parca}`, metin('onay').replace(/\s+/g, ' ').includes(parca), true)
}
esit('takip düğmesi numarayla açılır', hepsi.onay.html.includes(`/kargo-takip?no=${NO}`), true)
esit('fotoğraf küçük boyda', /<img src="[^"]+" width="64"/.test(hepsi.onay.html), true)
esit('havalede iki indirim ayrı', /Hoş geldiniz indirimi −₺349,93[\s\S]*Havale\/EFT indirimi \(%10\) −₺104,98/.test(metin('talimat').replace(/\s+/g, ' ')), true)
esit('havalede açık son gün', metin('talimat').includes('24 Aralık Perşembe'), true)
esit('havalede ödeme sayfası', hepsi.talimat.html.includes(`/siparis-tamamlandi?siparis=${NO}&amp;odeme=havale`), true)

console.log('para cümleleri')
esit('havale iadesinde kart geçmez', /kart/i.test(metin('iadeHavale')), false)
esit('kodsuz iadede konu kod demez', /kod/i.test(hepsi.iadeKodsuz.subject), false)
const iptal = (o: SiparisSatiri) => duzMetin(S.orderCancelledEmail(o, ek).html)
esit('ödenip iptal edilen havalede "gönderildi" denmez', /gönderildi/.test(iptal(havale({ odeme_onaylandi: ODENDI }, { status: 'cancelled' }))), false)
esit('ödenmemiş havalede iade sözü yok', iptal(havale({}, { status: 'cancelled' })).includes('Ödeme hesabımıza ulaşmadığı için'), true)
esit('kupon postasında listeden çıkma yolu', metin('kupon').includes('abonelikten çıkın'), true)

console.log('süpürge: hangi posta eksik')
const damgali = (o: SiparisSatiri, bildirim: Record<string, string>) => ({ ...o, metadata: { ...o.metadata, bildirim } })
esit('ödenmiş, damgasız → onay', eksikPostalar(kart), ['onay'])
esit('ödenmiş, damgalı → yok', eksikPostalar(damgali(kart, { onay: ODENDI })), [])
esit('bekleyen havale → ödeme bilgileri', eksikPostalar(havale()), ['havale_talimati'])
esit('bekleyen kart → yok', eksikPostalar({ ...kart, status: 'pending' }), [])
esit('teslim edilmiş', eksikPostalar(damgali({ ...kart, status: 'delivered', tracking_number: 'X' }, { onay: ODENDI, kargo: ODENDI })), ['teslimat'])
esit('elle teslim edilmiş eski sipariş yeniden yazılmaz', eksikPostalar(damgali({ ...kart, status: 'delivered', review_invite_sent_at: ODENDI }, { onay: ODENDI })), [])
esit('iptal edilen ödenmiş kart → iptal', eksikPostalar({ ...kart, status: 'cancelled' }), ['iptal'])
esit('hiç ödenmemiş kart denemesinin iptali postasız', iptalPostasiGerekli({ metadata: { odeme_yontemi: 'kart', kart: { durum: 'basarisiz' } } }), false)
esit('ödenmemiş havalenin iptali postalı', iptalPostasiGerekli(havale()), true)

console.log(`\n  ${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
