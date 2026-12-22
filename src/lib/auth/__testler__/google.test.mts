import { uygulamaIciTarayici } from '../google.ts'

/** Google düğmesi hangi pencerede gizlenir (22 Ara 2026). Kimlikler gerçek tarayıcı ve uygulama biçimleridir. */
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const AND = 'Mozilla/5.0 (Linux; Android 14; SM-A546B'
const KIMLIKLER: [string, string, boolean][] = [
  ['iPhone Safari', `${IOS} Version/18.1 Mobile/15E148 Safari/604.1`, false],
  ['iPhone Chrome', `${IOS} CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1`, false],
  ['iPhone Firefox', `${IOS} FxiOS/133.0 Mobile/15E148 Safari/605.1.15`, false],
  ['iPhone Google uygulaması', `${IOS} GSA/341.0.694440556 Mobile/15E148 Safari/604.1`, false],
  ['iPad masaüstü kimliği', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15', false],
  ['Android Chrome', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', false],
  ['Samsung Internet', `${AND}) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36`, false],
  ['Windows Chrome', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', false],
  ['Instagram iPhone', `${IOS} Mobile/22B83 Instagram 360.0.0.30.106 (iPhone15,3; iOS 18_1; tr_TR)`, true],
  ['Instagram Android', `${AND} Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0 Mobile Safari/537.36 Instagram 356.0 Android (34/14)`, true],
  ['Threads iPhone', `${IOS} Mobile/22B83 Barcelona 360.0.0.30.106 (iPhone15,3; iOS 18_1)`, true],
  ['LinkedIn iPhone', `${IOS} Mobile/15E148 [LinkedInApp]/9.30`, true],
  ['LinkedIn Android', `${AND}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 [LinkedInApp]`, true],
  ['Facebook iPhone', `${IOS} Mobile/22B83 [FBAN/FBIOS;FBAV/490.0]`, true],
  ['adı bilinmeyen iPhone penceresi', `${IOS} Mobile/15E148`, true],
]
let kaldi = 0
for (const [ad, ua, beklenen] of KIMLIKLER) {
  const ok = uygulamaIciTarayici(ua) === beklenen
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad} → düğme ${beklenen ? 'gizli' : 'görünür'}`)
  if (!ok) kaldi++
}
console.log(`\n${KIMLIKLER.length - kaldi} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
