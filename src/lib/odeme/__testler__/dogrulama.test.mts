/** 22 Ara 2026 · ödeme formu doğrulaması. */
import { acikAdres, adSoyad, cepTelefonu, epostaAdresi, epostaOnerisi, formHatalari, vergiNumarasi } from '../dogrulama.ts'

let kaldi = 0
let gecti = 0
const esit = (ad: string, b: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(b) === JSON.stringify(beklenen)
  if (!ok) console.log(`  ✗ ${ad} → ${JSON.stringify(b)} (beklenen ${JSON.stringify(beklenen)})`)
  ok ? gecti++ : kaldi++
}

for (const t of ['0532 111 22 33', '+90 532 111 22 33', '532 111 2233', '905321112233', '0090 532 111 22 33', '(0532) 111-22-33'])
  esit(`telefon ${t}`, cepTelefonu(t), '05321112233')
for (const t of ['1234', '0505198464', 'telefonum yok', '0324 111 22 33', '', null, '053211122334']) esit(`telefon ${t}`, cepTelefonu(t), null)

esit('eposta küçülür', epostaAdresi(' Ayse.Yilmaz@Gmail.COM '), 'ayse.yilmaz@gmail.com')
esit('eposta artı', epostaAdresi('ayse+nb@ornek.com.tr'), 'ayse+nb@ornek.com.tr')
for (const e of ['ali@gmail', 'ali gmail.com', '@gmail.com', 'ayşe@gmail.com', 'a@b', 'a@@b.com', '']) esit(`eposta ${e}`, epostaAdresi(e), null)

esit('öneri con', epostaOnerisi('ayse@gmail.con'), 'ayse@gmail.com')
esit('öneri gmial', epostaOnerisi('ayse@gmial.com'), 'ayse@gmail.com')
esit('öneri hotmial.com.tr', epostaOnerisi('a@hotmial.com.tr'), 'a@hotmail.com')
esit('öneri icloud.cm', epostaOnerisi('a@icloud.cm'), 'a@icloud.com')
for (const e of ['ayse@gmail.com', 'a@hotmail.fr', 'a@yahoo.co.uk', 'a@sirket.co', 'a@ornek.com', 'a@hotmail.com.tr', 'yok', 'a@outlook.com']) esit(`öneri yok ${e}`, epostaOnerisi(e), null)

esit('ad soyad', adSoyad('  Ayşe   Yılmaz '), 'Ayşe Yılmaz')
esit('ad üç parça', adSoyad('Ayşe Nur Yılmaz'), 'Ayşe Nur Yılmaz')
esit('tek ad', adSoyad('Ayşe'), null)
esit('boş ad', adSoyad(''), null)
esit('adres kısa', acikAdres('x'), null)
esit('adres', acikAdres('Akdeniz Mah. 39823 Sok. No:3'), 'Akdeniz Mah. 39823 Sok. No:3')
esit('vkn', vergiNumarasi('179 018 2491'), '1790182491')
esit('vkn kısa', vergiNumarasi('1'), null)

const bos = { adSoyad: '', email: '', phone: '', city: '', district: '', address: '' }
esit('boş form', Object.keys(formHatalari(bos, { sozlesmeOnay: false, fatura: null })), ['adSoyad', 'email', 'phone', 'city', 'district', 'address', 'sozlesme'])
const dolu = { adSoyad: 'Ayşe Yılmaz', email: 'a@b.com', phone: '05321112233', city: 'Mersin', district: 'Mezitli', address: 'Akdeniz Mah. No:3' }
esit('dolu form', formHatalari(dolu, { sozlesmeOnay: true, fatura: null }), {})
esit('fatura eksik', Object.keys(formHatalari(dolu, { sozlesmeOnay: true, fatura: { firma: '', vergiDairesi: 'x', vergiNo: '1' } })), ['firma', 'vergiNo'])

console.log(`${gecti} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
