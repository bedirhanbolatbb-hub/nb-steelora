/** 22 Ara 2026 · kupon kodu yazım kuralı: küçük harfle yazılan kod da bulunur. */
import { kuponKodu } from '../kuponKodu.ts'

let kaldi = 0
const esit = (ham: unknown, beklenen: string) => {
  const b = kuponKodu(ham)
  const ok = b === beklenen
  console.log(`  ${ok ? '✓' : '✗'} ${JSON.stringify(ham)} → ${b}`)
  if (!ok) kaldi++
}
for (const h of ['hosgeldin10', 'HOSGELDİN10', 'Hosgeldin10', ' hosgeldın10 ', 'HOSGELDIN10', 'hosgeldi\u0307n10']) esit(h, 'HOSGELDIN10')
esit('indirim', 'INDIRIM')
esit('NB25', 'NB25')
esit(null, '')
esit(undefined, '')
if (kaldi) process.exit(1)
