import { kaynakAdi, kaynakGrubu } from '../kaynak.ts'

/** Trafik kaynağı testleri (22 Ara 2026): 't.co', 'chatgpt.com' içinde geçtiği için ChatGPT sosyal medya sayılıyordu. */
let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}

const BEKLENEN: [string | null, string, string][] = [
  // Yapay zekâ asistanları
  ['chatgpt.com', 'yapayzeka', 'ChatGPT'], ['www.chatgpt.com', 'yapayzeka', 'ChatGPT'], ['chat.openai.com', 'yapayzeka', 'ChatGPT'],
  ['gemini.google.com', 'yapayzeka', 'Gemini'], ['copilot.microsoft.com', 'yapayzeka', 'Copilot'],
  ['perplexity.ai', 'yapayzeka', 'Perplexity'], ['claude.ai', 'yapayzeka', 'Claude'], ['x.ai', 'yapayzeka', 'Grok'],
  // Arama: ülke uzantıları, uygulama ve etiket
  ['google.com', 'arama', 'Google'], ['google.com.tr', 'arama', 'Google'], ['google.de', 'arama', 'Google'], ['google', 'arama', 'Google'],
  ['com.google.android.googlequicksearchbox', 'arama', 'Google'], ['bing.com', 'arama', 'Bing'],
  ['yandex.com.tr', 'arama', 'Yandex'], ['tr.search.yahoo.com', 'arama', 'Yahoo'],
  // Sosyal: alt alan adı, kısa adres ve etiket tek satırda
  ['instagram.com', 'sosyal', 'Instagram'], ['l.instagram.com', 'sosyal', 'Instagram'], ['Instagram', 'sosyal', 'Instagram'], ['ig', 'sosyal', 'Instagram'],
  ['m.facebook.com', 'sosyal', 'Facebook'], ['lm.facebook.com', 'sosyal', 'Facebook'], ['tr.pinterest.com', 'sosyal', 'Pinterest'],
  ['t.co', 'sosyal', 'X (Twitter)'], ['x.com', 'sosyal', 'X (Twitter)'], ['wa.me', 'sosyal', 'WhatsApp'], ['t.me', 'sosyal', 'Telegram'],
  // Site içi: ödeme ve giriş dönüşü, kendi alan adımız
  ['accounts.google.com', 'ic', 'Site içi'], ['entegrasyon.tosla.com', 'ic', 'Site içi'],
  ['nbsteelora.com.', 'ic', 'Site içi'], ['goguvenliodeme.bkm.com.tr', 'ic', 'Site içi'],
  // E-posta
  ['mail.google.com', 'eposta', 'E-posta'], ['com.google.android.gm', 'eposta', 'E-posta'],
  // Benzer yazılan ama başka siteler: uydurma sınıf yok
  ['dropbox.com', 'diger', 'dropbox.com'], ['netflix.com', 'diger', 'netflix.com'], ['notinstagram.com', 'diger', 'notinstagram.com'],
  ['trendyol.com', 'diger', 'Trendyol'], ['onedio.com', 'diger', 'onedio.com'],
  [null, 'dogrudan', 'Doğrudan'], ['', 'dogrudan', 'Doğrudan'],
]
for (const [ham, grup, ad] of BEKLENEN) esit(`${ham || '(boş)'} → ${ad}`, [kaynakGrubu(ham), kaynakAdi(ham)], [grup, ad])

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
