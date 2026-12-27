/** Kararmaya karşı garanti: kapsam, 6502 m.57'nin istediği bilgiler, e-posta ve soru-cevap (27 Ara 2026). */
import { orderConfirmationEmail, havaleTalimatiEmail } from '@/lib/emails/templates'
import { BOS_EK } from '@/lib/emails/parcalar'
import { asistanSorulari, sssTamami, sssUrun } from '@/lib/legal/sss'
import { RENK_GARANTISI_ANAHTARI, renkGarantisiKodlari, renkGarantisindeMi, renkGarantisiMaddeleri } from '@/lib/legal/renkGarantisi'
import { SITE_METNI_ANAHTARLARI } from '@/lib/panel/siteMetniAlanlari'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'

let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)}`}`)
  if (!ok) kaldi++
}

const kodlar = renkGarantisiKodlari(' nbb026, NBK032\nNBKP0891\n')
esit('kodlar', [...kodlar], ['NBB026', 'NBK032', 'NBKP0891'])
esit('boş liste', renkGarantisiKodlari(null).size, 0)
esit('listedeki çelik', renkGarantisindeMi({ trendyol_barcode: 'nbb026 ', material_type: 'stainless_steel' }, kodlar), true)
esit('listede ama çelik değil', renkGarantisindeMi({ trendyol_barcode: 'NBB026', material_type: 'plated_brass' }, kodlar), false)
esit('listede yok', renkGarantisindeMi({ trendyol_barcode: 'NBB02', material_type: 'stainless_steel' }, kodlar), false)
esit('panelde alanı var', SITE_METNI_ANAHTARLARI.has(RENK_GARANTISI_ANAHTARI), true)

const metin = renkGarantisiMaddeleri('a@b.test').map((m) => m.metin).join(' ')
for (const [ad, desen] of [
  ['süre', /6 ay/],
  ['masraf istenmez', /hiçbir masraf istenmez/],
  ['başvuru yolu', /a@b\.test/],
  ['yasal haklar saklı', /yasal haklarınız saklıdır/],
] as const) esit(`m.57: ${ad}`, desen.test(metin), true)
esit('"kaplamasız" ve "kararmaz" yazılmaz', /kaplamasız|kararmaz/i.test(metin), false)

const siparis = {
  id: '1', order_number: 'NBS-1', status: 'paid', guest_email: 'm@ornek.test',
  items: [{ productId: 'a', name: 'Gurmet <b>Bileklik</b>', quantity: 1, price: 100 }, { productId: 'b', name: 'Altın Renkli Küpe', quantity: 1, price: 100 }],
  shipping_cost: 0, discount_amount: 0, total: 200, shipping_address: {}, created_at: '2026-12-27T09:00:00Z',
  metadata: { odeme_yontemi: 'kart', kart: { durum: 'odendi', odendi_at: '2026-12-27T09:00:00Z' } },
} as unknown as SiparisSatiri
const ek = { ...BOS_EK, satici: 'Satıcı · Adres · Telefon', renkGarantisi: ['a'] }
for (const [ad, html] of [
  ['onay', orderConfirmationEmail(siparis, ek).html],
  ['havale', havaleTalimatiEmail({ ...siparis, metadata: { odeme_yontemi: 'havale', havale: {} } } as SiparisSatiri, ek).html],
]) {
  const blok = html.slice(html.indexOf('KARARMAYA KARŞI 6 AY'), html.indexOf('ÖN BİLGİLENDİRME ÖZETİ'))
  esit(`${ad}: garantili ürün yazar, ötekisi yazmaz`, [blok.includes('Gurmet &lt;b&gt;'), blok.includes('Altın Renkli')], [true, false])
  esit(`${ad}: garanti veren`, blok.includes('Satıcı · Adres · Telefon'), true)
}
esit('kapsamda ürün yoksa e-postada garanti yok', orderConfirmationEmail(siparis, { ...ek, renkGarantisi: [] }).html.includes('AY GARANTİ'), false)

const cevap = (garanti: boolean) => sssTamami(true, null, garanti).find((s) => s.soru.startsWith('Renk için garanti'))!.cevap
esit('liste boşken eski cevap', cevap(false).startsWith('Hayır'), true)
esit('liste doluyken 6 ay', /6 ay/.test(cevap(true)) && /Altın renkli çelikte/.test(cevap(true)), true)
esit('llms.txt soruları', asistanSorulari(true, null, true).length, 5)
esit('ürün cevabı yalnız garantilide', [true, false].map((renkGarantisi) => /6 ay/.test(sssUrun('stainless_steel', true, { renkGarantisi })[0].cevap)), [true, false])

console.log(kaldi ? `KIRIK: ${kaldi}` : 'BITTI')
process.exit(kaldi ? 1 : 0)
