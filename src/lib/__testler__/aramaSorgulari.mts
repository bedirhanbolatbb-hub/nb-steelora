/**
 * Arama motorunun etiketli sorgu listeleri (22 Ara 2026).
 *
 * Her satır: [sorgu, ilgili kart mı?]. `null` = katalogda karşılığı yok; o
 * sorguda doğru yanıt sıfır sonuç ya da "yakın sonuç" notudur. Etiketler
 * motordan bağımsızdır: kartın adına, pazaryeri başlığına, rengine,
 * malzemesine ve koduna bakar.
 *
 * Listeler ayrı tutulur ve ayrı raporlanır; yalnız ilkinde iyi olan bir motor
 * ezberlemiş demektir. Parantezde eski arama → yeni motorun İLK koşusu:
 *  · DENETIM: 21 Ara denetiminin 150 sorgusu, gerçek sonuçsuz aramalar dahil (98 → 143).
 *  · BAGIMSIZ: motor yazılmadan önce yazılan 50 sorgu (39 → 48).
 *  · SON_KONTROL: motor bittikten sonra yazılan 32 sorgu (ilk koşuda 31).
 */
export type Kart = {
  /** Gruptaki bütün üyelerin adı + pazaryeri başlığı, sadeleşmiş. */
  metin: string
  /** Trendyol kategorisi, sadeleşmiş. */
  kategori: string
  renkler: Set<string>
  malzeme: string
  cinsiyet: string
  kodlar: Set<string>
  etiketler: Set<string>
}
type Olcut = (k: Kart) => boolean

const kelime = (...desenler: string[]): Olcut => {
  const re = desenler.map((d) => new RegExp(`\\b${d}`))
  return (k) => re.some((r) => r.test(k.metin))
}
const hepsi = (...o: Olcut[]): Olcut => (k) => o.every((f) => f(k))
const biri = (...o: Olcut[]): Olcut => (k) => o.some((f) => f(k))

const hediyeSeti: Olcut = (k) => k.kategori.includes('set')
const kolye = biri((k) => k.kategori.includes('kolye'), hediyeSeti)
const kupe = biri((k) => k.kategori.includes('kupe'), hediyeSeti, kelime('tragus'))
const bileklik = biri((k) => /bileklik|bilezik/.test(k.kategori), hediyeSeti)
const halhal: Olcut = (k) => k.kategori.includes('halhal')
const yuzuk: Olcut = (k) => k.kategori.includes('yuzuk')
const piercing: Olcut = (k) => k.kategori.includes('piercing')
const altin: Olcut = (k) => k.renkler.has('altin')
const gumus: Olcut = (k) => k.renkler.has('gumus')
const celik: Olcut = (k) => k.malzeme === 'stainless_steel'
const pirinc: Olcut = (k) => k.malzeme === 'plated_brass'
const erkek: Olcut = (k) => k.cinsiyet === 'men'
const kadin: Olcut = (k) => k.cinsiyet === 'women'
const set = kelime('set')
const harf = kelime('harf')
const kod = (kodu: string): Olcut => (k) => k.kodlar.has(kodu)

export const DENETIM: [string, Olcut | null][] = [
  // tür
  ['kolye', kolye], ['küpe', kupe], ['bileklik', bileklik], ['yüzük', yuzuk], ['piercing', piercing], ['halhal', halhal], ['set', set],
  ['bilezik', biri(kelime('bilezik'), hepsi(bileklik, kelime('kelepce', 'ajda', 'bilezik')))], ['kelepçe', kelime('kelepce')], ['şahmeran', kelime('sahmeran')],
  // Türkçe harfsiz ve ekli
  ['kupe', kupe], ['yuzuk', yuzuk], ['celik kolye', hepsi(kolye, celik)], ['küpeler', kupe], ['kolyesi', kolye], ['kolyeleri', kolye], ['bileklikleri', bileklik],
  ['yüzüğü', yuzuk], ['bilekliği', bileklik], ['setler', set], ['yüzük modelleri', yuzuk], ['kolye modelleri', kolye], ['küpe modelleri', kupe],
  // malzeme
  ['çelik kolye', hepsi(kolye, celik)], ['çelik küpe', hepsi(kupe, celik)], ['çelik bileklik', hepsi(bileklik, celik)], ['çelik yüzük', hepsi(yuzuk, celik)], ['çelik halhal', null],
  ['paslanmaz çelik', celik], ['paslanmaz çelik kolye', hepsi(kolye, celik)], ['316l', celik], ['316l çelik küpe', hepsi(kupe, celik)], ['kaplama pirinç', pirinc], ['doğal taş', halhal],
  ['kararmayan kolye', hepsi(kolye, celik)], ['kararmaz bileklik', hepsi(bileklik, celik)],
  // renk
  ['altın kolye', hepsi(kolye, altin)], ['altın küpe', hepsi(kupe, altin)], ['altın bileklik', hepsi(bileklik, altin)], ['altın yüzük', hepsi(yuzuk, altin)], ['altın rengi kolye', hepsi(kolye, altin)],
  ['gold kolye', hepsi(kolye, altin)], ['gold küpe', hepsi(kupe, altin)], ['gümüş kolye', hepsi(kolye, gumus)], ['gümüş küpe', hepsi(kupe, gumus)], ['gümüş bileklik', hepsi(bileklik, gumus)],
  ['silver kolye', hepsi(kolye, gumus)], ['gümüş renk yüzük', hepsi(yuzuk, gumus)], ['siyah küpe', hepsi(kupe, kelime('siyah'))], ['kırmızı küpe', hepsi(kupe, kelime('kirmizi', 'bordo'))], ['rose gold', null],
  // tema
  ['kalp kolye', hepsi(kolye, kelime('kalp'))], ['kalpli küpe', hepsi(kupe, kelime('kalp'))], ['yıldız', kelime('yildiz')], ['ay yıldız kolye', hepsi(kolye, kelime('ay\\b'), kelime('yildiz'))],
  ['kelebek kolye', hepsi(kolye, kelime('kelebek'))], ['kelebek bileklik', hepsi(bileklik, kelime('kelebek'))], ['çiçekli küpe', hepsi(kupe, kelime('cicek', 'papatya'))], ['inci kolye', hepsi(kolye, kelime('inci'))],
  ['incili küpe', hepsi(kupe, kelime('inci'))], ['yonca kolye', hepsi(kolye, kelime('yonca'))], ['dört yapraklı yonca', kelime('yonca', 'dort yaprak')], ['nazar boncuğu', kelime('nazar')], ['nazarlık', kelime('nazar')],
  ['güneş kolye', hepsi(kolye, kelime('gunes'))], ['deniz kabuğu', kelime('deniz kabu')], ['melek kanadı', kelime('melek', 'kanat')], ['sonsuzluk', null], ['burç kolyesi', null], ['akrep', null],
  ['kar tanesi', kelime('kar tane')], ['atatürk', kelime('ataturk')], ['ayetel kürsi', kelime('ayetel')], ['kedi', kelime('kedi')], ['gül', kelime('cicek', 'papatya')], ['badem', kelime('damla')],
  // harf
  ['harf kolye', hepsi(kolye, harf)], ['harfli kolye', hepsi(kolye, harf)], ['isim kolye', hepsi(kolye, harf)], ['isimli kolye', hepsi(kolye, harf)], ['baş harf kolye', hepsi(kolye, harf)], ['harf charm', harf],
  ['harf bileklik', harf], ['a harfi', harf], ['harf küpe', hepsi(kupe, harf)],
  // küpe çeşitleri
  ['halka küpe', hepsi(kupe, kelime('halka'))], ['büyük halka küpe', hepsi(kupe, kelime('halka'), kelime('buyuk'))], ['çivi küpe', hepsi(kupe, kelime('civi'))], ['sallantılı küpe', hepsi(kupe, kelime('sallantili'))],
  ['mıknatıslı küpe', kelime('sikistirma', 'kikirdak')], ['klipsli küpe', kelime('sikistirma', 'kikirdak')], ['kıkırdak küpe', kelime('kikirdak')], ['çocuk küpe', null],
  // piercing çeşitleri
  ['göbek piercing', hepsi(piercing, kelime('gobek'))], ['tragus', kelime('tragus')], ['kulak piercing', kelime('tragus')], ['helix piercing', kelime('tragus')], ['kıkırdak piercing', kelime('tragus', 'kikirdak')],
  ['burun piercing', hepsi(piercing, kelime('at nali', 'labret'))], ['hızma', hepsi(piercing, kelime('at nali', 'labret'))], ['septum', hepsi(piercing, kelime('at nali'))],
  // bileklik çeşitleri
  ['charm bileklik', hepsi(bileklik, kelime('charm'))], ['charm', kelime('charm')], ['italyan bileklik', hepsi(bileklik, kelime('italyan'))], ['su yolu bileklik', kod('nbb117')], ['ajda bilezik', kelime('ajda')],
  ['ajda yüzük', kelime('ajda')], ['ayak bilekliği', halhal],
  // yüzük
  ['tektaş yüzük', hepsi(yuzuk, kelime('zirkon'))], ['alyans', hepsi(yuzuk, kelime('duz bant'))], ['nişan yüzüğü', hepsi(yuzuk, kelime('duz bant', 'zirkon'))], ['söz yüzüğü', hepsi(yuzuk, kelime('duz bant', 'zirkon'))],
  ['ayarlanabilir yüzük', hepsi(yuzuk, kelime('ayarlanabilir', 'ayarlanbilir'))], ['yüzük 8 numara', hepsi(yuzuk, (k) => k.etiketler.has('8') || /ayarlana?bilir/.test(k.metin))],
  // erkek
  ['erkek kolye', hepsi(kolye, erkek)], ['erkek bileklik', hepsi(bileklik, erkek)], ['erkek yüzük', null], ['erkek zincir', hepsi(erkek, kelime('zincir'))], ['bay bileklik', hepsi(bileklik, erkek)],
  // kadın
  ['bayan kolye', hepsi(kolye, kadin)], ['kadın bileklik', hepsi(bileklik, kadin)], ['bayan küpe', hepsi(kupe, kadin)],
  // hediye
  ['hediye', hediyeSeti], ['hediye seti', hediyeSeti], ['anneye hediye', hediyeSeti], ['sevgiliye hediye', biri(hediyeSeti, kelime('sevgili'))], ['doğum günü hediyesi', hediyeSeti], ['yılbaşı hediyesi', hediyeSeti],
  ['takı seti', set], ['kombin set', set],
  // kod
  ['NBB117', kod('nbb117')], ['nbk105', kod('nbk105')], ['NBK201', hepsi(kolye, kelime('mektup tuy'))], ['BKP107', kod('nbkp107')], ['nbb 050', kod('nbb050')],
  // marka / olmayan
  ['saat', null], ['pandora', null], ['van cleef', null], ['14 ayar altın', null], ['broş', null],
  // yazım hatası
  ['kolya', kolye], ['bilezk', biri(kelime('bilezik'), hepsi(bileklik, kelime('kelepce')))], ['kelebk', kelime('kelebek')], ['pirsing', piercing], ['percing', piercing], ['yüsük', yuzuk],
  ['blezik', biri(kelime('bilezik'), hepsi(bileklik, kelime('kelepce')))], ['kelepce', kelime('kelepce')], ['charım bileklik', hepsi(bileklik, kelime('charm'))], ['çarm bileklik', hepsi(bileklik, kelime('charm'))],
]

export const BAGIMSIZ: [string, Olcut | null][] = [
  // tema ve tür
  ['kelebekli kolye', hepsi(kolye, kelime('kelebek'))], ['ay kolye', hepsi(kolye, kelime('ay\\b'))], ['güneşli kolye', hepsi(kolye, kelime('gunes'))], ['nazar boncuklu bileklik', hepsi(bileklik, kelime('nazar'))],
  ['incili bileklik', hepsi(bileklik, kelime('inci'))], ['zincir bileklik', hepsi(bileklik, kelime('zincir'))], ['kadın yüzük', yuzuk], ['kelebek yüzük', hepsi(yuzuk, kelime('kelebek'))],
  ['gümüş halka küpe', hepsi(kupe, kelime('halka'), gumus)], ['gold bileklik', hepsi(bileklik, altin)], ['siyah taşlı küpe', hepsi(kupe, kelime('siyah'))], ['çiçek kolye', hepsi(kolye, kelime('cicek'))],
  ['yılan bileklik', hepsi(bileklik, kelime('yilan'))], ['erkek küpe', hepsi(kupe, erkek)], ['erkek çelik bileklik', hepsi(bileklik, erkek)], ['yaprak kolye', hepsi(kolye, kelime('yaprak'))],
  ['tarot', kelime('tarot')], ['melek kolye', hepsi(kolye, kelime('melek'))], ['bombeli küpe', hepsi(kupe, kelime('bombe'))], ['vintage küpe', hepsi(kupe, kelime('vintage'))],
  ['atatürk imzalı kolye', kelime('ataturk')], ['sevgili kolyesi', hepsi(kolye, kelime('sevgili'))], ['kilit kolye', hepsi(kolye, kelime('kilit'))], ['mineli bileklik', hepsi(bileklik, kelime('mineli'))],
  ['leopar küpe', hepsi(kupe, kelime('leopar'))], ['charm kolye', hepsi(kolye, kelime('charm'))], ['yazlık halhal', halhal], ['renkli taşlı küpe', hepsi(kupe, kelime('renkli'))],
  ['yıldız ay küpe', hepsi(kupe, kelime('yildiz'), kelime('ay\\b'))], ['çift sıra kolye', hepsi(kolye, kelime('cift sira'))], ['60 cm kolye', hepsi(kolye, kelime('60 ?cm'))], ['altın kaplama kolye', hepsi(kolye, altin)],
  // dil ve yazım
  ['bilezık', biri(kelime('bilezik'), hepsi(bileklik, kelime('kelepce')))], ['kolyee', kolye], ['sahmaran bileklik', kelime('sahmeran')], ['kupe seti', hepsi(kupe, set)], ['yuzuk ayarlanabilır', hepsi(yuzuk, kelime('ayarlana?bilir'))],
  ['gerdanlık', kolye], ['kelepçe bilezik', hepsi(bileklik, kelime('kelepce', 'bilezik'))], ['göbek halkası', hepsi(piercing, kelime('gobek'))], ['dudak piercing', hepsi(piercing, kelime('labret', 'at nali'))],
  // hediye
  ['hediyelik takı', hediyeSeti], ['kız arkadaşıma hediye', hediyeSeti], ['babaya hediye', erkek],
  // kod
  ['NBSET03', kod('nbset03')], ['nbk-105', kod('nbk105')], ['NBB050-1', kod('nbb050')],
  // katalogda olmayan
  ['toka', null], ['bebek iğnesi', null], ['pırlanta yüzük', null],
]

export const SON_KONTROL: [string, Olcut | null][] = [
  ['gümüş renkli kelebek bileklik', hepsi(bileklik, kelime('kelebek'), gumus)], ['kadınlar için kolye', hepsi(kolye, kadin)], ['inci küpeler', hepsi(kupe, kelime('inci'))], ['taşlı yüzük modelleri', hepsi(yuzuk, kelime('tas'))],
  ['zirkon taşlı kolye', hepsi(kolye, kelime('zirkon'))], ['deniz yıldızlı bileklik', kelime('deniz yildiz')], ['kelebek göbek piercingi', hepsi(piercing, kelime('kelebek'))], ['gold kalp kolye', hepsi(kolye, kelime('kalp'), altin)],
  ['papatya yüzük', hepsi(yuzuk, kelime('papatya'))], ['örgü zincir', kelime('orgu')], ['siyah erkek küpe', hepsi(kupe, erkek, kelime('siyah'))], ['kemik küpe', kelime('kemik')], ['fiyonklu yüzük', kelime('fiyonk')],
  ['el zinciri', kelime('el zinciri')], ['yengeç', kelime('yengec')], ['fotoğraf makineli kolye', kelime('fotograf')], ['kuğu', kelime('kugu')], ['gökkuşağı kolye', kelime('gokkusagi')], ['nota kolye', kelime('nota')],
  ['arı bileklik', hepsi(bileklik, kelime('ari\\b'))], ['ananas', kelime('ananas')], ['gezegen bileklik', kelime('gezegen')], ['madalyon', kelime('madalyon')], ['tek taş küpe', hepsi(kupe, kelime('zirkon', 'tek tas', 'kristal'))],
  ['çift kristal piercing', kelime('cift kristal')], ['bilekllik', bileklik], ['kolyr', kolye], ['yldız kolye', hepsi(kolye, kelime('yildiz'))], ['paslanmaz küpe', hepsi(kupe, celik)],
  ['kemer', null], ['çanta', null], ['güneş gözlüğü', null],
]
