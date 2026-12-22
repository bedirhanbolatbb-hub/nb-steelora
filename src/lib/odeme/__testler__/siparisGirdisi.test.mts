/** npx tsx src/lib/odeme/__testler__/siparisGirdisi.test.mts — iki sipariş ucunun ortak kapısı. */
import { sepetReddi, siparisGirdisi, tutarReddi } from '../siparisGirdisi'

let gecti = 0
let kaldi = 0
function esit(ad: string, bulunan: unknown, beklenen: unknown) {
  if (JSON.stringify(bulunan) === JSON.stringify(beklenen)) gecti++
  else {
    kaldi++
    console.log(`KALDI  ${ad}\n       beklenen ${JSON.stringify(beklenen)}\n       bulunan  ${JSON.stringify(bulunan)}`)
  }
}

const govde = {
  sozlesmeOnay: true,
  buyer: { adSoyad: ' Ayşe  Yılmaz ', email: ' Ayse@Gmail.com ', phone: '+90 532 111 22 33' },
  shippingAddress: { city: 'Mersin', district: 'Mezitli', address: 'Akdeniz Mah.\n39 Sok. No:5 D:7' },
  giftNote: '  İyi ki doğdun ',
  beklenenToplam: 399.9,
  istekNo: '0123456789abcdef0123456789abcdef',
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const oku = (degisen: Record<string, unknown> = {}, oturum: string | null = null) => siparisGirdisi({ ...govde, ...degisen }, oturum) as any

esit('misafir', oku().girdi, {
  eposta: 'ayse@gmail.com',
  adres: { full_name: 'Ayşe Yılmaz', phone: '05321112233', city: 'Mersin', district: 'Mezitli', address: 'Akdeniz Mah. 39 Sok. No:5 D:7' },
  fatura: null,
  hediyeNotu: 'İyi ki doğdun',
  istekNo: '0123456789abcdef0123456789abcdef',
  beklenenToplam: 399.9,
})
esit('üyede e-posta oturumdan', oku({}, 'Uye@Ornek.test').girdi.eposta, 'uye@ornek.test')
esit('eski gövde (ad + soyad ayrı)', oku({ buyer: { firstName: 'Ali', lastName: 'Can', email: 'a@b.co', phone: '05321112233' } }).girdi.adres.full_name, 'Ali Can')
esit('onaysız', 'hata' in oku({ sozlesmeOnay: 'evet' }), true)
esit('kısa telefon', oku({ buyer: { ...govde.buyer, phone: '1234' } }).hata, 'Cep telefonunuzu 05 ile başlayan 11 hane olarak yazın.')
esit('tek harf adres', 'hata' in oku({ shippingAddress: { ...govde.shippingAddress, address: 'x' } }), true)
esit('dizi olarak gelen ad', 'hata' in oku({ buyer: { ...govde.buyer, adSoyad: ['a', 'b'] } }), true)
esit('eksik vergi numarası sessizce atılmaz', oku({ fatura: { firma: 'A Ltd', vergiDairesi: 'Mersin', vergiNo: '1' } }).hata, 'Vergi numarası 10, kimlik numarası 11 hanelidir.')
esit('fatura', oku({ fatura: { firma: 'A Ltd', vergiDairesi: 'Mersin', vergiNo: '123 456 7890' } }).girdi.fatura.vergiNo, '1234567890')
esit('uydurma istek numarası', oku({ istekNo: "x' or 1=1" }).girdi.istekNo, null)
esit('toplam gelmediyse', oku({ beklenenToplam: undefined }).girdi.beklenenToplam, null)
esit('gövde yok', 'hata' in (siparisGirdisi(null, null) as object), true)

const bos = { kalemler: [], araToplam: 0, fiyatFarklari: [], gecersizler: [], stokYetersiz: [] }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const dolu = { ...bos, kalemler: [{}] as any[] }
esit('sepet tamam', sepetReddi(dolu), null)
esit('boş sepet', sepetReddi(bos)?.code, 'SEPET_BOS')
esit('tek ürün satıştan kalktı', sepetReddi({ ...bos, gecersizler: ['a'] })?.code, 'URUN_YOK')
esit('stok az', sepetReddi({ ...dolu, stokYetersiz: [{ productId: 'a', ad: 'Bant Yüzük · Ölçü 7', istenen: 3, stok: 1 }] })?.hata,
  'Bant Yüzük · Ölçü 7: stokta 1 adet var, adet güncellendi. Tutarı kontrol edip yeniden onaylayın.')
esit('fiyat değişti', sepetReddi({ ...dolu, fiyatFarklari: [{ productId: 'a', istemci: 1, sunucu: 2 }] })?.code, 'FIYAT_DEGISTI')
esit('tutar aynı', tutarReddi(299.92, 299.92), null)
esit('tutar gelmedi', tutarReddi(null, 299.92), null)
esit('tutar farklı', tutarReddi(399.9, 299.92)?.toplam, 299.92)

console.log(`${gecti} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
