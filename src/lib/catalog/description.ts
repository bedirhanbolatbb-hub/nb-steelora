/**
 * Pazaryeri açıklamasını okunur hâle getirir — YALNIZCA görüntüleme katmanı.
 * Hiçbir sonuç DB'ye yazılmaz; trendyol_description ham hâliyle korunur.
 *
 * Ham metin iç içe boş div'ler, <br> yığınları, emoji span'ları ve
 * "Öne Çıkan Özellikler:" gibi pazaryeri kalıpları içeriyor.
 */

export type CleanDescription = {
  paragraphs: string[]
  bullets: string[]
}

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&rsquo;': '’',
  '&hellip;': '…',
}

// Pazaryeri kalıpları — tek başına satır oluşturduklarında atılır.
const BOILERPLATE = [
  /^öne çıkan özellikler:?$/i,
  /^ürün özellikleri:?$/i,
  /^özellikler:?$/i,
  /^açıklama:?$/i,
  /^hızlı (ve güvenli )?kargo!?$/i,
  /^aynı gün kargo!?$/i,
  /^stokla(rımız)? sınırlıdır!?$/i,
  /^mağazamızı takip ed(in|iniz)!?$/i,
  /^trendyol$/i,
]

/**
 * Malzeme beyanı yalnız tek kanonik yerde durur: başlık altı satır ve
 * "Malzeme & Bakım" sekmesi (lib/catalog/material.ts). Açıklama metnindeki
 * malzeme cümleleri buradan ayıklanır — aksi hâlde çelik ürünün açıklamasında
 * "pirinçtir" yazan çelişkiler ekranda kalıyor.
 */
const MATERIAL_SENTENCES = [
  /ürün(ün)? materyali/i,
  /materyali\s*:?\s*(pirinç|çelik)/i,
  /(pirinçtir|çeliktir)\.?$/i,
  /malzemeden üretilmiştir/i,
  /^\s*\(?316l\)?\s*paslanmaz çelik\b/i,
  /paslanmaz çelik malzeme/i,
  /ürün zinciri/i,
  // 22 Ara 2026: yeni şablonun malzeme satırları. Tablodaki "Malzeme" satırı
  // material_type'tan basılır; üç üründe açıklama başka malzeme yazıyordu
  // (NBY027, NBB073-1, NBK110) ve ikisi aynı ekranda çelişiyordu.
  /^malzeme\s*:/i,
  /^(çelik takıdır|bijuteri üründür)/i,
  // Çelik + su cevabı da tek yerden gelir (material.ts `materialCare`).
  /^paslanmaz çelik,? bijuteriye göre/i,
  // Eski tedarikçi metni: "Gümüş materyali ile…" kaplama pirinç üründe,
  // "Çelik materyali sayesinde … kararmaya karşı dirençlidir" 9 üründe yazıyordu.
  /(çelik|gümüş|altın|pirinç)\s+(materyali|malzemeden|yapısı)/i,
  /materyali hakkında/i,
]

/**
 * DOĞRULANAMAZ ÜRETİM/TASARIM İDDİALARI (5 Eyl 2026, Merchant Center denetimi).
 *
 * Tedarikçiden gelen şablon metin 280 üründen 246'sında "NB Steelora'nın özel
 * tasarımıyla hazırlanmış" diyordu. Ürünler hazır alınıp kendi markamız altında
 * satılıyor; tasarım iddiası doğru değil ve Google'ın "yanlış beyan" politikası
 * tam olarak bunu kapsıyor. İddia cümleden çıkarılır, kalan metin korunur.
 *
 * "bu premium çelik kolye" gibi malzeme sıfatları da atılır: malzeme tek
 * kanonik yerde (başlık altı satır + g:material) yazar ve katalogda kaplama
 * pirinç ürünler de var — açıklamada "çelik" demek onlarda yanlış olurdu.
 */
const IDDIA_DESENLERI: [RegExp, string][] = [
  [/\s*NB\s*Steelora['’`]?n[ıi]n\s+özel\s+tasarım(ı|ıyla|ımızla)\s+(hazırlanmış|üretilmiş)\s*/gi, ' '],
  [/\s*özel\s+tasarım(ı|ıyla|ımızla)\s+(hazırlanmış|üretilmiş)\s*/gi, ' '],
  [/\s*kendi\s+(üretimimiz\w*|atölyemizde\s+üretilen)\s*/gi, ' '],
  [/\s*el\s+işçiliğiyle\s+üretilen\s*/gi, ' '],
  // Faz 36: '' idi — öncesindeki boşluğu da yiyip "getiriyor.bu parça"
  // yapıştırıyordu; boşluk bırakılır, fazlası aşağıda toplanır.
  [/\s*Her\s+detayında\s+ince\s+işçilik\s+barındıran\s+/gi, ' '],
  // Faz 36: "bu premium küpe/bileklik/yüzük" (95 ürün) de kapsanır — "premium"
  // doğrulanamaz bir sıfat; malzeme adı varsa o da düşer (eski davranış).
  [/\bbu\s+premium\s+((çelik|altın|gümüş)\s+)?/gi, 'bu '],
  // MENŞEİ CÜMLESİ (14 Eyl 2026). Tedarikçi şablonu "Menşei bilgisi
  // belirtilmemiş olup, yerel üretim veya ithal ürün olabilir." diyordu.
  // Yanlış değil ama müşteriye söylenecek bir şey de değil: ürünün nereden
  // geldiğini bilmediğimizi ilan ediyor ve Google'ın besleme denetiminde
  // gereksiz bir soru işareti bırakıyor. Cümlenin tamamı atılır.
  [/\s*Menşei\s+bilgisi[^.]*\.\s*/gi, ' '],
  // "Kadınlara özel tasarlanmış olup, her türlü kıyafetle uyum sağlar."
  // Cümle tedarikçi dolgusu; "özel tasarlanmış" ifadesi tasarımın bize ait
  // olduğu izlenimini verebiliyor. Cümlenin tamamı atılır, kalan metin durur.
  [/\s*[^.]*özel\s+tasarlanmış\s+olup[^.]*\.\s*/gi, ' '],
  // DAYANIKLILIK VAATLERİ (6 Kas 2026, Merchant Center açıklama raporu + besleme
  // taraması). Tedarikçi şablonu 141 üründe "Dikkatli kullanımda kararma, renk
  // atma olmaz." diyor — katalogun yarısı kaplama pirinç ve aynı metin bir sonraki
  // cümlede "bazı tenlerin karartma yaptığını" söylüyor: kendi içinde çelişen,
  // doğrulanamaz bir vaat. ~99 üründeki "Uzun ömürlü parlaklık ve renk koruması"
  // da aynı türden. İkisi de atılır; tene dair uyarı (dürüst bilgi) kalır.
  [/\s*Dikkatli\s+kullanımda\s+kararma,?\s*renk\s+atma\s+olmaz\.?\s*/gi, ' '],
  [/\s*Uzun\s*ömürlü\s*parlaklık\s*ve\s*renk\s*koruması\.?\s*/gi, ' '],
  // Vaat atılınca "Ayrıca" boşta kalıyor.
  [/\bAyrıca\s+teninizin\b/g, 'Teninizin'],
  // 22 Ara 2026: panelde ESKİ üreticiden kalan açıklamalar (14 ürün). "Suya …
  // parfüme dayanıklıdır" artık söylenmiyor (bkz. material.ts); "Premium" 24
  // Kasım'da kanıtlanamayan sıfat diye düşmüştü ama kayıtlı metinde duruyordu.
  [/\s*Suya,\s*terlemeye\s+ve\s+parfüme\s+dayanıklıdır\.\s*/gi, ' '],
  [/(^|\s)Premium\s+(?=kaplama\s+pirinç)/gi, '$1'],
  // "Kutup yıldızı ve figürlü" — aradaki kelime ("kalp") açıklama kuralı yüzünden
  // Trendyol'da silinmişti; bağlaç boşta kaldı (5 ürün).
  [/\s+ve\s+(figürlü|detaylı)(?=[\s,.]|$)/gi, ' $1'],
  [/\bitalyan\b/g, 'İtalyan'],
  // Ad ve bilgi tablosu "Altın rengi" yazar; "gold" altın kaplama sanılabiliyordu (360 ürün).
  // "gold renk" önce: yalın "gold" önce çevrilince setlerde "altın rengi renk" kalıyordu.
  [/(^|[\s,])gold renk(?=[\s,.;]|$)/gi, '$1altın rengi'],
  [/(^|[\s,])gümüş renk(?=[\s,.;]|$)/gi, '$1gümüş rengi'],
  [/,\s*gold(?=[\s,.;]|$)/gi, ', altın rengi'],
]

export function iddiaTemizle(line: string): string {
  let text = line
  for (const [desen, yerine] of IDDIA_DESENLERI) text = text.replace(desen, yerine)
  text = text.replace(/\s{2,}/g, ' ').replace(/\s+([,.;:])/g, '$1').trim()
  // Faz 36: iddia cümlenin başından atılınca yeni cümle küçük harfle
  // başlıyordu ("…bir araya getiriyor. bu parça", 242 üründe). Cümle sonu
  // (. ! ? …) ve satır başından sonraki ilk küçük harf büyütülür.
  return text.replace(/(^|[.!?…]\s+)([a-zçğıöşü])/g, (_, once: string, harf: string) => once + harf.toLocaleUpperCase('tr-TR'))
}

/**
 * Panelde yazılan ürün anlatımının son paragrafı başka sayfalara bağlantı verir
 * (`<p data-ilgili="1">`, 31 Ara 2026). Müşteri sayfada görür; ürün beslemesi,
 * yapısal veri ve ölçü okuması ALMAZ: o cümleler başka ürünleri anlatıyor.
 * NBKP004'te büyük boyun "6 cm"i küçük küpenin ölçüsü diye basılmıştı.
 */
export function ilgiliSiz(html: string | null | undefined): string {
  return String(html ?? '').replace(/<p\b[^>]*\bdata-ilgili\b[^>]*>[\s\S]*?<\/p>/gi, ' ')
}

/** Kargo & İade sekmesinin zaten kapsadığı pazaryeri cümleleri. */
const POLICY_SENTENCES = [
  /hijyenik nedenlerle/i,
  // "S adece" yazım hatalı kopyası da var (9 ürün, Faz 36).
  /s\s?adece hasarlı,? yanlış veya eksik gönderim/i,
  /sipariş vermeden önce açıklamayı dikkatle okuyunuz/i,
  // 22 Ara 2026: Trendyol'un soru-cevap bölümünü anlatıyor (365 ürün); sitede
  // karşılığı ürün sayfasındaki WhatsApp düğmesi.
  /ürün sayfasından bize (yaz|sor)abilirsiniz/i,
  // Bilgi vermeyen ya da yanlış olan tedarikçi kalıpları: "Taş cinsi
  // belirtilmemiş", "Bakım talimatları hakkında genel bilgi…", "Ürün kutusu ile
  // birlikte gelmemektedir" (her sipariş kutusunda gider).
  /taş cinsi belirtilmemiş/i,
  /bakım talimat/i,
  /kutusu ile birlikte gelmemektedir/i,
  /^ürünün menşei/i,
  /^kadınlar için özel olarak tasarlanmıştır/i,
]

/**
 * Paragrafın içinden çıkarılan cümleler (22 Ara 2026): kutu sözü sayfada ayrı
 * satırda yazar; harf cümlesi Trendyol'un seçenek listesini tarif ediyor.
 */
const TEKRAR_CUMLELERI = [
  // Büyük harfle: setteki "Her parça kendi kutusunda gönderilir" ayrı bir bilgi.
  /\s*Kendi kutusunda gönderilir[;,][^.]*\./g,
  /\s*Harf seçeneği ürün seçeneklerinden seçilir\./g,
]

function decodeEntities(text: string): string {
  return text.replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? ' ')
}

function stripEmoji(text: string): string {
  // Emoji ve süs sembolleri; Türkçe harfler etkilenmez.
  return text.replace(
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{20E3}]/gu,
    ''
  )
}

const KUCUK_HARF = /[a-zçğıöşü]/

function toLines(raw: string): string[] {
  const isHtml = /<[a-z!/]/i.test(raw)

  // Ürünlerin bir kısmında açıklama HTML değil, ";" ve "•" ile ayrılmış düz
  // metin geliyor; bunlar da paragraf/madde satırlarına bölünür.
  const withBreaks = isHtml
    ? raw
        .replace(/<\s*br\s*\/?\s*>/gi, '\n')
        .replace(/<\/\s*(p|div|li|tr|h[1-6])\s*>/gi, '\n')
        .replace(/<\s*li[^>]*>/gi, '\n• ')
        .replace(/<[^>]+>/g, ' ')
    : raw
        // Cümlenin içindeki ";" ayırıcı değildir ("Bakımı kolaydır; yumuşak bir
        // bezle…"): iki yanı da küçük harfse bölünmez.
        .replace(/\s*;\s*/g, (ayrac, yer: number, tum: string) =>
          KUCUK_HARF.test(tum[yer - 1] ?? '') && KUCUK_HARF.test(tum[yer + ayrac.length] ?? '') ? ayrac : '\n'
        )
        .replace(/\s+•\s*/g, '\n• ')

  return decodeEntities(stripEmoji(withBreaks))
    .split('\n')
    .map((line) => cleanFragments(line))
}

/** Bölme sonrası ortada kalan parantez kırıntılarını toparlar. */
function cleanFragments(line: string): string {
  let text = line.replace(/\s+/g, ' ').trim()
  // Kapanmayan açılış parantezi: "(Bazı tenlerin …" → parantez atılır
  if (text.startsWith('(') && !text.includes(')')) text = text.slice(1).trim()
  // Baştaki yetim kapanış: ") • Şık kutusunda …" → atılır
  text = text.replace(/^\)\s*/, '').trim()
  // İçi boş parantezler
  text = text.replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim()
  // Faz 36: maddeler virgülle bitiyordu ("…hediye etmeye hazırdır,")
  text = text.replace(/\s*[,;:]+$/, '').trim()
  return text
}

function isJunk(line: string): boolean {
  // Madde işareti önekini SOY: kalıp desenlerinin çoğu satır başına bağlı ve
  // "• 316L paslanmaz çelik …" satırı bu yüzden süzgeçten kaçıyordu.
  line = line.replace(/^[•·*\-–]\s*/, '')
  if (line.length < 3) return true
  // Yalnız noktalama/süs karakterinden ibaret satırlar
  if (!/[a-zçğıöşüA-ZÇĞİÖŞÜ0-9]/.test(line)) return true
  if (BOILERPLATE.some((pattern) => pattern.test(line))) return true
  if (MATERIAL_SENTENCES.some((pattern) => pattern.test(line))) return true
  if (POLICY_SENTENCES.some((pattern) => pattern.test(line))) return true
  return false
}

/** Açıklamanın bölümleri — kaynaktaki sırayla, başlıksız (başlığı sayfa basar). */
export type AciklamaBloklari = {
  /** Ürünü anlatan cümleler. */
  giris: string[]
  /** "Set içeriği" altındaki parçalar. */
  icerik: string[]
  /** "Ürün bilgileri" maddeleri: "Renk: gold", "Zincir uzunluğu: 45 cm". */
  bilgiler: string[]
  /** "Kullanım ve bakım" maddeleri. */
  bakim: string[]
}

const BOLUM_BASLIKLARI: [RegExp, keyof AciklamaBloklari][] = [
  [/^set içeriği$/i, 'icerik'],
  [/^ürün bilgileri$/i, 'bilgiler'],
  [/^kullanım ve bakım$/i, 'bakim'],
]

/** Bölüm başlığı olmasa da bilgi satırı sayılan adlar (panelde elle de yazılır). */
const BILGI_SATIRI =
  /^(renk|zincir uzunluğu|uzunluk|ölçü|boy|genişlik|çap|ağırlık|detay|taş|küpe çivisi|paket içeriği)\s*:/i

/**
 * Açıklamayı bölümlerine ayırır (22 Ara 2026).
 *
 * KUSUR: paragraflar ve maddeler iki ayrı listede toplanıyor, sayfa önce bütün
 * paragrafları sonra bütün maddeleri basıyordu. 411 ürünün 367'sinde "Ürün
 * bilgileri" ve "Kullanım ve bakım" başlıkları alt alta BOŞ duruyor, bilgi ve
 * bakım maddeleri en sonda karışıyordu; aynı metin beslemeye de gidiyordu.
 *
 * Tek kaynak: ürün sayfası, yapısal veri ve `cleanDescription` buradan okur.
 */
export function aciklamaBloklari(raw: string | null | undefined): AciklamaBloklari {
  const b: AciklamaBloklari = { giris: [], icerik: [], bilgiler: [], bakim: [] }
  let bolum: keyof AciklamaBloklari = 'giris'

  for (const ham of toLines(raw ?? '')) {
    const baslik = BOLUM_BASLIKLARI.find(([desen]) => desen.test(ham))
    if (baslik) {
      bolum = baslik[1]
      continue
    }

    const madde = /^[•·*\-–]\s*/.test(ham)
    const satir = TEKRAR_CUMLELERI.reduce((m, desen) => m.replace(desen, ''), ham.replace(/^[•·*\-–]\s*/, ''))
    const metin = iddiaTemizle(satir)

    // Küpe çivisi malzeme satırının içinde yazıyor; satır düşer, bilgi kalır.
    if (bolum === 'bilgiler' && /çivisi 925 ayar gümüş/i.test(metin)) {
      const civi = 'Küpe çivisi: 925 ayar gümüş'
      if (!b.bilgiler.includes(civi)) b.bilgiler.push(civi)
      continue
    }

    // Sette her parçanın malzemesi kendi satırında yazar; orada süzülmez.
    if (madde && bolum === 'icerik' ? metin.length < 3 : isJunk(metin)) continue

    const bilgiMi = BILGI_SATIRI.test(metin) || (bolum === 'bilgiler' && /^[^:.]{2,30}:\s/.test(metin))
    // Maddelerin arasındaki düz paragraf bölüme değil, giriş metnine aittir.
    const hedef = bilgiMi && bolum !== 'icerik' && bolum !== 'bakim' ? 'bilgiler' : madde ? bolum : 'giris'
    if (!b[hedef].includes(metin)) b[hedef].push(metin)
  }

  return b
}

/**
 * Düz liste hâli — bölüm ayrımı istemeyen yerler için. Bakım maddeleri yer
 * almaz: açıklama ürünü anlatır.
 *
 * @param raw trendyol_description (ham HTML)
 * @returns paragraflar + madde listesi; içerik yoksa ikisi de boş
 */
export function cleanDescription(raw: string | null | undefined): CleanDescription {
  const b = aciklamaBloklari(raw)
  return { paragraphs: b.giris, bullets: [...b.icerik, ...b.bilgiler] }
}

export function hasContent(description: CleanDescription): boolean {
  return description.paragraphs.length > 0 || description.bullets.length > 0
}
