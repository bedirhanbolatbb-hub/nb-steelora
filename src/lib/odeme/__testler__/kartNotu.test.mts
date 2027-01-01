/** Kartla ödeme notu · panelden gelen metnin temizliği (1 Ocak 2027). */
import { KART_NOTU_SINIRI, kartNotuTemizle } from '@/lib/odeme/kartNotu'

let gecti = 0
let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)} (beklenen ${JSON.stringify(beklenen)})`}`)
  if (ok) gecti++
  else kaldi++
}

esit('satır sonu ve fazla boşluk tek boşluğa iner', kartNotuTemizle('  Bonus kartlarda\n\n ödeme   geçmiyor. '), 'Bonus kartlarda ödeme geçmiyor.')
esit('boş metin notu kaldırır', kartNotuTemizle('   '), '')
esit('metin olmayan yok sayılır', [kartNotuTemizle(null), kartNotuTemizle(undefined), kartNotuTemizle({ a: 1 })], ['', '', ''])
esit('sınırı aşan kısım kesilir', kartNotuTemizle('a'.repeat(500)).length, KART_NOTU_SINIRI)

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
