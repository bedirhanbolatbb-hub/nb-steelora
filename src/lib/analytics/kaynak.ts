/**
 * Trafik kaynağı sınıflandırması (Faz 23-B).
 *
 * Panel "Kaynaklar" listesi ham `referrer_host` basıyordu. Canlı veride ilk
 * beş satırın ikisi trafik kaynağı DEĞİLDİ: `api.iyzipay.com` ödeme dönüşü,
 * `nbsteelora.com.` kendi sitemiz. İkisi de "dışarıdan gelen ziyaretçi" diye
 * okunuyordu. Artık iç kaynaklar ayıklanıyor, kalanı gruplara düşüyor.
 *
 * 22 Ara 2026 — ÖLÇÜLEN KUSUR: eşleşme "içerir" ile yapılıyordu. Twitter'ın
 * kısa adresi 't.co', 'chatgpt.com' metninin İÇİNDE geçtiği için ChatGPT'den
 * gelen herkes "Sosyal medya" sayılıyordu (dropbox.com da). Google ile girişten
 * dönen ve Gmail'den gelen "Arama motoru", Instagram'ın 'ig' etiketi "Diğer
 * siteler" oluyordu. Alan adı artık bütün olarak ya da alt alan adı olarak
 * eşleşir. Ham kayıt değişmediği için geçmiş dönemler de düzelir.
 *
 * Tanımadığımız her alan adı "Diğer siteler"e düşer, uydurma sınıflandırma
 * yapılmaz.
 */

export type KaynakGrubu = 'dogrudan' | 'arama' | 'yapayzeka' | 'sosyal' | 'eposta' | 'diger' | 'ic'

export const KAYNAK_ADI: Record<KaynakGrubu, string> = {
  dogrudan: 'Doğrudan',
  arama: 'Arama motoru',
  yapayzeka: 'Yapay zekâ asistanları',
  sosyal: 'Sosyal medya',
  eposta: 'E-posta',
  diger: 'Diğer siteler',
  ic: 'Site içi',
}

type Kaynak = {
  ad: string
  grup: KaynakGrubu
  /** Alan adları; alt alan adları da eşleşir (l.instagram.com). */
  alanlar: string[]
  /** Bağlantı etiketi (utm_source) karşılıkları. */
  etiketler?: string[]
}

/** Sıra önemli: dar olan önce gelir (gemini.google.com, Google'dan önce). */
const KAYNAKLAR: Kaynak[] = [
  // Dışarıdan gelmiş sayılmaz: kendi alan adımız, ödeme ve giriş dönüşü.
  // iyzico alan adları eski (7 Kas 2026 öncesi) ziyaretler için duruyor.
  {
    ad: 'Site içi',
    grup: 'ic',
    alanlar: ['nbsteelora.com', 'tosla.com', 'bkm.com.tr', 'iyzipay.com', 'iyzico.com', 'accounts.google.com', 'localhost', 'vercel.app'],
  },
  { ad: 'ChatGPT', grup: 'yapayzeka', alanlar: ['chatgpt.com', 'openai.com'], etiketler: ['chatgpt'] },
  { ad: 'Gemini', grup: 'yapayzeka', alanlar: ['gemini.google.com'], etiketler: ['gemini'] },
  { ad: 'Perplexity', grup: 'yapayzeka', alanlar: ['perplexity.ai'], etiketler: ['perplexity'] },
  { ad: 'Copilot', grup: 'yapayzeka', alanlar: ['copilot.microsoft.com', 'copilot.com'], etiketler: ['copilot'] },
  { ad: 'Claude', grup: 'yapayzeka', alanlar: ['claude.ai'], etiketler: ['claude'] },
  { ad: 'Grok', grup: 'yapayzeka', alanlar: ['grok.com', 'x.ai'], etiketler: ['grok'] },
  {
    ad: 'E-posta',
    grup: 'eposta',
    alanlar: ['mail.google.com', 'com.google.android.gm', 'outlook.live.com', 'outlook.office.com', 'mail.yahoo.com'],
    etiketler: ['email', 'eposta', 'e-posta', 'bulten', 'newsletter'],
  },
  { ad: 'Instagram', grup: 'sosyal', alanlar: ['instagram.com', 'com.instagram.android'], etiketler: ['instagram', 'ig'] },
  { ad: 'Facebook', grup: 'sosyal', alanlar: ['facebook.com', 'fb.com', 'fb.me', 'messenger.com'], etiketler: ['facebook', 'fb'] },
  { ad: 'TikTok', grup: 'sosyal', alanlar: ['tiktok.com'], etiketler: ['tiktok'] },
  { ad: 'Pinterest', grup: 'sosyal', alanlar: ['pinterest.com', 'pinterest.de', 'pinterest.co.uk', 'pin.it'], etiketler: ['pinterest'] },
  { ad: 'X (Twitter)', grup: 'sosyal', alanlar: ['x.com', 'twitter.com', 't.co'], etiketler: ['x', 'twitter'] },
  { ad: 'YouTube', grup: 'sosyal', alanlar: ['youtube.com', 'youtu.be'], etiketler: ['youtube'] },
  { ad: 'WhatsApp', grup: 'sosyal', alanlar: ['whatsapp.com', 'wa.me'], etiketler: ['whatsapp'] },
  { ad: 'LinkedIn', grup: 'sosyal', alanlar: ['linkedin.com', 'lnkd.in'], etiketler: ['linkedin'] },
  { ad: 'Reddit', grup: 'sosyal', alanlar: ['reddit.com'], etiketler: ['reddit'] },
  { ad: 'Telegram', grup: 'sosyal', alanlar: ['telegram.org', 't.me'], etiketler: ['telegram'] },
  { ad: 'Threads', grup: 'sosyal', alanlar: ['threads.net', 'threads.com'], etiketler: ['threads'] },
  { ad: 'Trendyol', grup: 'diger', alanlar: ['trendyol.com', 'ty.gl'], etiketler: ['trendyol'] },
  { ad: 'Google', grup: 'arama', alanlar: ['com.google.android.googlequicksearchbox'], etiketler: ['google'] },
  { ad: 'Bing', grup: 'arama', alanlar: ['bing.com'], etiketler: ['bing'] },
  { ad: 'DuckDuckGo', grup: 'arama', alanlar: ['duckduckgo.com'], etiketler: ['duckduckgo'] },
  { ad: 'Brave', grup: 'arama', alanlar: ['search.brave.com'] },
  { ad: 'Ecosia', grup: 'arama', alanlar: ['ecosia.org'] },
]

/** Ülke uzantısı değişen arama motorları: google.com.tr, yandex.com.tr, tr.search.yahoo.com. */
const ULKELI_ARAMA = /^(?:[a-z0-9-]+\.)*(google|yandex|yahoo)\.[a-z]{2,3}(?:\.[a-z]{2})?$/
const ULKELI_ARAMA_ADI: Record<string, string> = { google: 'Google', yandex: 'Yandex', yahoo: 'Yahoo' }

/** Alan adının sonundaki nokta ve `www.` öneki normalize edilir. */
function sadelestir(host: string): string {
  return host.trim().toLowerCase().replace(/\.$/, '').replace(/^www\./, '')
}

function kaynagiBul(ham: string | null | undefined): { ad: string; grup: KaynakGrubu } {
  const h = sadelestir(ham ?? '')
  if (!h) return { ad: 'Doğrudan', grup: 'dogrudan' }
  const bilinen = KAYNAKLAR.find(
    (k) => k.etiketler?.includes(h) || k.alanlar.some((alan) => h === alan || h.endsWith(`.${alan}`))
  )
  if (bilinen) return bilinen
  const arama = ULKELI_ARAMA.exec(h)
  if (arama) return { ad: ULKELI_ARAMA_ADI[arama[1]], grup: 'arama' }
  return { ad: h, grup: 'diger' }
}

/** Kaynak grubu; girdi yönlendiren alan adı ya da bağlantı etiketidir (utm_source). */
export function kaynakGrubu(ham: string | null | undefined): KaynakGrubu {
  return kaynagiBul(ham).grup
}

/** Panelde görünen ad: l.instagram.com, instagram.com ve 'ig' tek satırda "Instagram". */
export function kaynakAdi(ham: string | null | undefined): string {
  return kaynagiBul(ham).ad
}
