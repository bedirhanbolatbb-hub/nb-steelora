import { botMu, cihazTipi } from '../track.ts'

/** Cihaz ve robot testleri (22 Ara 2026): Instagram'ın Android uygulaması telefonu "tablet" gösteriyordu. */
let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}
const android = (model: string, mobil: string, ek = '') =>
  `Mozilla/5.0 (Linux; Android 14; ${model}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.102 ${mobil}Safari/537.36${ek}`

const INSTAGRAM = ' Instagram 356.0.0.41.101 Android (34/14; 450dpi; 1080x2125; samsung; SM-A546B; a54x; s5e8835; tr_TR; 658190556)'
esit('Instagram içinden Android telefon', cihazTipi(android('SM-A546B', 'Mobile ', INSTAGRAM)), 'mobile')
esit('Instagram içinden Android tablet', cihazTipi(android('SM-X200', '', INSTAGRAM)), 'tablet')
esit('Android telefon', cihazTipi(android('K', 'Mobile ')), 'mobile')
esit('Android tablet', cihazTipi(android('SM-X200', '')), 'tablet')
esit('iPhone', cihazTipi('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 360.0.0.30.106 (iPhone15,3; iOS 18_1)'), 'mobile')
esit('bilgisayar', cihazTipi('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'), 'desktop')

esit('Cubot telefonu robot değil', botMu(android('CUBOT NOTE 21', 'Mobile ')), false)
esit('Telegram içinden açan kişi robot değil', botMu(android('SM-A546B', 'Mobile ', ' Telegram-Android/11.4.2 (Samsung SM-A546B; Android 14; SDK 34; HIGH)')), false)
esit('Telegram önizlemesi robot', botMu('TelegramBot (like TwitterBot)'), true)
esit('Googlebot robot', botMu('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), true)
esit('Search Console canlı testi robot', botMu('Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 (compatible; Google-InspectionTool/1.0;)'), true)
esit('GoogleOther robot', botMu('Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 (compatible; GoogleOther)'), true)
esit('kimliksiz istek robot', botMu(null), true)

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
