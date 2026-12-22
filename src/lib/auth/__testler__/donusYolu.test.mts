import { donusluAdres, guvenliDonus } from '../donusYolu.ts'

/** Dönüş adresi testleri (22 Ara 2026) — açık yönlendirme yok, site içi yollar bozulmaz. */
let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}

const GECER: [string, string][] = [
  ['/', '/'],
  ['/odeme', '/odeme'],
  ['/odeme?yontem=havale', '/odeme?yontem=havale'],
  ['/urun/celik-kolye-NBK201#yorumlar', '/urun/celik-kolye-NBK201#yorumlar'],
  ['/arama?q=http://x.example', '/arama?q=http://x.example'],
  ['/kategori/küpe', '/kategori/k%C3%BCpe'],
  ['/auth/sifremi-sifirla', '/auth/sifremi-sifirla'],
]
for (const [ham, beklenen] of GECER) esit(`geçer ${ham}`, guvenliDonus(ham), beklenen)

const KAPALI = [
  null, undefined, '', 'odeme', 'https://kotu.example', '//kotu.example', '///kotu.example',
  '/\\kotu.example', '/\\/kotu.example', '\\/kotu.example', '/x\\y',
  '/\t/kotu.example', '/\n/kotu.example', '/\r\\kotu.example', '\t//kotu.example', ' //kotu.example', '/\u0000/kotu.example',
  '/.//kotu.example', '/x/..//kotu.example', '/%2e//kotu.example', 'javascript:alert(1)', '@kotu.example',
]
for (const ham of KAPALI) esit(`kapalı ${JSON.stringify(ham)}`, guvenliDonus(ham), null)

// Kabul edilen her adres tarayıcıda da kendi alan adımızda kalır
for (const [ham] of GECER) esit(`tarayıcı çözümü ${ham}`, new URL(guvenliDonus(ham)!, 'https://www.nbsteelora.com/kayit').host, 'www.nbsteelora.com')

esit('bağlantı dönüşü taşır', donusluAdres('/giris', '/odeme?yontem=havale'), '/giris?donus=%2Fodeme%3Fyontem%3Dhavale')
esit('dönüş yoksa sade adres', donusluAdres('/kayit', null), '/kayit')

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
