/** 21 Kas 2026 · banka yanıtının Türkçe açıklaması. */
import { bankaYanitiAciklamasi as a, kartSistemindenOlabilir as s } from '../bankaYaniti.ts'

let gecti = 0
let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)}`}`)
  ok ? gecti++ : kaldi++
}
const basla = (s: string | null, on: string) => (s ?? '').startsWith(on)

esit('müşterinin gördüğü mesaj (kod yok)', basla(a(null, 'Transaction is not valid.'), 'Bankanızın doğrulama adımı tamamlandı'), true)
esit('kod 12', basla(a('12', null), 'Bankanızın doğrulama adımı tamamlandı'), true)
esit('kod 12 suçu yalnız karta yüklemez', a('12', null)?.includes('kart ödeme sistemimizdeki'), true)
esit('kod mesajdan önce gelir', basla(a('51', 'Transaction is not valid.'), 'Kartınızın kullanılabilir limiti'), true)
esit('3D mesajı', basla(a(null, '3D Secure doğrulama esnasında bir problem ile karşılaşıldı .NotEnrolled.T2'), '3D Secure doğrulaması'), true)
esit('do not honour', basla(a(null, 'Do not honour'), 'Bankanız işlemi onaylamadı'), true)
esit('bilinmeyen → null', a('77', 'Some other text'), null)
esit('boş → null', a(null, null), null)
esit('boşluklu kod', basla(a(' 57 ', null), 'Kartınız bu işleme kapalı'), true)

// 31 Ara 2026: ret bizim tarafımızdan da kaynaklanıyor olabilir mi?
esit('büyük I ile başlayan mesaj', basla(a(null, 'Insufficient funds'), 'Kartınızın kullanılabilir limiti'), true)
esit('kapalı kart mesajı', basla(a(null, 'Kart internete KAPALI'), 'Kartınız bu işleme kapalı'), true)
esit('12 → sistemden olabilir', s('12', 'Transaction is not valid.'), true)
esit('kodsuz "not valid" → olabilir', s(null, 'Transaction is not valid.'), true)
esit('"Invalid transaction" → olabilir', s(null, 'Invalid transaction'), true)
esit('3D Parse Hatası → olabilir', s('MD:', '3D Secure doğrulama esnasında bir problem ile karşılaşıldı. 3D Parse Hatası.PC98'), true)
esit('NotEnrolled → olabilir', s('MD:2', '3D Secure doğrulama esnasında bir problem ile karşılaşıldı .NotEnrolled.T2'), true)
esit('bakiye yetersiz → kartla ilgili', s('51', 'Insufficient funds'), false)
esit('onaylanmadı → kartla ilgili', s('05', 'Do not honour'), false)
esit('3D şifresi yanlış → kartla ilgili', s('MD:0', '3D Secure doğrulama başarısız'), false)
esit('kayıt yok → false', s(null, null), false)

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
if (kaldi > 0) process.exit(1)
