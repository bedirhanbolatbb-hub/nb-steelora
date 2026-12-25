/**
 * Rehberlerin kısa videoları (23 Ara 2026).
 *
 * NEDEN: "ne anlama gelir", "nasıl alınır", "nasıl takılır" aramalarında Google
 * ilk sayfada video kutusu gösteriyor. Videolar YouTube kanalımızda yayında;
 * rehberin içinde kendi dosyamız oynar (güvenlik politikası yabancı çerçeveye
 * kapalı). Sayfa açılırken yalnız kapak iner, video izlenmek istenince.
 *
 * Yeni video: public/video/<slug>.mp4 (720×1280, 3 MB altı) ve kapağı
 * public/video/<slug>.jpg (360×640) konur, satırı buraya yazılır.
 */
type VideoKaydi = {
  baslik: string
  /** Ekranda yazanlar, sırasıyla. Videoda konuşma yok; arama verisine de bu gider. */
  metin: string
  saniye: number
  /** YouTube'daki kimliği. */
  youtube: string
  /** Yayın anı, saat dilimiyle. */
  tarih: string
}

export const REHBER_VIDEOLARI: Readonly<Record<string, VideoKaydi>> = {
  'italyan-bileklik-anlami-ne-demek-neyi-simgeler': {
    baslik: 'İtalyan bileklik ne anlama gelir?',
    metin:
      'İtalyan bileklik ne anlama gelir? Tek bir anlamı yok. Halkaları değişir, anlamını takan verir. Sevgiliden gelirse: seni yanımda taşıyorum. Arkadaştan gelirse: karşılıklı birer halka. "İlişkisi var" demek mi? Kural değil, sosyal medyada yayılan bir yorum.',
    saniye: 17,
    youtube: 'InimHlEJ5HI',
    tarih: '2026-12-23T07:30:00+03:00',
  },
  'kugu-kolye-anlami': {
    baslik: 'Kuğu kolye ne anlama gelir?',
    metin:
      'Kuğu kolye ne anlama gelir? Sadakat: kuğular çoğunlukla ömür boyu aynı eşle yaşar. Saflık: beyaz kuğu temiz bir başlangıcı anlatır. Değişim: masaldaki çirkin ördek yavrusu kuğuya dönüşür. Kime? Sevgiliye, anneye, arkadaşa, kendinize.',
    saniye: 18,
    youtube: 'IQfrCYb3leI',
    tarih: '2026-12-23T07:35:00+03:00',
  },
  'yuzuk-olcusu-nasil-belirlenir': {
    baslik: 'Yüzük ölçüsü evde nasıl alınır?',
    metin:
      'Yüzük ölçüsü evde nasıl alınır? 1. Kâğıt şeridi parmağınızın dibine sarın; ip değil, ip esner. 2. Birleştiği yeri işaretleyin. 3. Uzunluğu ölçün: 54 mm eksi 40, Türkiye numaranız 14. Arada kalırsanız büyük olanı seçin.',
    saniye: 21,
    youtube: 'nKXZcWKflHA',
    tarih: '2026-12-23T07:45:00+03:00',
  },
  'sahmeran-bileklik-nedir': {
    baslik: 'Şahmeran bileklik nasıl takılır?',
    metin:
      'Şahmeran bileklik nasıl takılır? 1. Zincir halkayı orta parmağınıza geçirin. 2. Bileğinizde kapatın. 3. Yumruk yapıp açın: çekiyorsa bir halka gevşetin, sarkıyorsa bir halka daraltın. 4. Taşı elin üstünde ortalayın. Üç model, aynı takılış.',
    saniye: 20,
    youtube: '5G7MZ0SBJ9M',
    tarih: '2026-12-23T07:57:00+03:00',
  },
  'kulak-piercing-cesitleri': {
    baslik: 'Kulağın haritası: helix, tragus, conch nerede?',
    metin:
      'Kulağın haritası. Helix, tragus, conch nerede? On durak, on piercing yeri: lob, üst lob, snug, helix, ön helix, rook, daith, conch, tragus, antitragus. Lob kulak memesi, helix üst dış kenar, daith kanal üstündeki iç kıvrım, antitragus tragusun karşısı.',
    saniye: 28,
    youtube: 'ZCBxkDSY2AA',
    tarih: '2026-12-25T16:15:00+03:00',
  },
}

export type RehberVideosu = VideoKaydi & { dosya: string; kapak: string; youtubeAdresi: string }

/** Rehberin videosu, dosya adresleriyle; yoksa null. */
export function rehberVideosu(slug: string): RehberVideosu | null {
  const v = REHBER_VIDEOLARI[slug]
  return v
    ? {
        ...v,
        dosya: `/video/${slug}.mp4`,
        kapak: `/video/${slug}.jpg`,
        youtubeAdresi: `https://www.youtube.com/shorts/${v.youtube}`,
      }
    : null
}
