/** İade ve iptal talebinin müşteriye söylenen hâli (22 Ara 2026). */
import { ACIK_TALEP_DURUMLARI, talepEtiketi } from '@/lib/iade/akis'

let gecti = 0
let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)} (beklenen ${JSON.stringify(beklenen)})`}`)
  if (ok) gecti++
  else kaldi++
}

esit('yeni iade', talepEtiketi('return', 'pending'), 'Talebiniz alındı')
esit('kod gönderilmiş iade ham değer göstermez', talepEtiketi('return', 'cargo_sent'), 'Onaylandı, kargo bilgisi gönderildi')
esit('ürün ulaştı', talepEtiketi('return', 'inspecting'), 'Ürün bize ulaştı')
esit('para iade edildi', talepEtiketi('return', 'approved'), 'Ödemeniz iade edildi')
esit('iptal onayı para sözü vermez', talepEtiketi('cancel', 'approved'), 'Onaylandı, siparişiniz iptal edildi')
esit('reddedilen', talepEtiketi('return', 'rejected'), 'Onaylanmadı. Ayrıntı için bize yazın.')
esit('açık durumlar', ACIK_TALEP_DURUMLARI, ['pending', 'cargo_pending', 'cargo_sent', 'inspecting'])

console.log(`\n  ${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
