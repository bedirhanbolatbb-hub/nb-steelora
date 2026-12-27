import { createServiceClient } from '@/lib/supabase/service'
import { kaynakAdi, kaynakGrubu, KAYNAK_ADI, type KaynakGrubu } from './kaynak'
import { kisiHunisi, type KisiHunisi } from './kisiHunisi'
import { sepetKaynagiMi, yeniEklemeMi, type SepetKaynagi } from './olayMeta'
import { makineleriBul } from './makine'

/**
 * Panel raporlama sorguları (Faz 12).
 *
 * Tüm temel metrikler KATMAN A'dan (anonim, rıza gerekmeyen) hesaplanır ki
 * rıza oranından bağımsız olarak tam olsunlar. Yalnız "tekrar gelen ziyaretçi"
 * Katman B'ye dayanır ve panelde bu not düşülür.
 */

export type Donem = { baslangic: Date; bitis: Date; etiket: string }

export const ISTANBUL = 'Europe/Istanbul'

/**
 * Tarayıcı doğrulamasının yayına girdiği gün. Bu tarihten ÖNCEKİ dönemlerde
 * "doğrulanmış ziyaretçi" sayısı eksik olur; panel bunu gizlemek yerine
 * açıkça yazar.
 */
export const DOGRULAMA_BASLANGICI = '2026-09-13'

/**
 * Dönem sınırları İstanbul takvimine göre kurulur (Faz 17).
 *
 * Önceki sürümde "bugün/dün/son7" doğru çalışıyordu ama ay ve yıl sınırları
 * (`setDate(1)`, `setMonth(0,1)`) SUNUCUNUN yerel takviminde hesaplanıyordu;
 * Vercel UTC çalıştığı için ayın ilk günü TR'de 02:00'a, yılın ilk günü 2 Ocak
 * 00:00'a kayıyordu. Özel aralıkta da "2026-08-18" metni UTC gece yarısı
 * sayılıp TR 03:00'a düşüyordu — akşam saatlerindeki kayıtlar yanlış güne
 * giriyordu. Artık tüm sınırlar tek bir yerden, İstanbul saatiyle üretiliyor.
 */

/** Verilen anın İstanbul UTC farkı (ms). Yaz saati uygulanırsa da doğru kalır. */
function istanbulOfsetMs(d: Date): number {
  const parca = new Intl.DateTimeFormat('en-US', {
    timeZone: ISTANBUL,
    timeZoneName: 'longOffset',
  })
    .formatToParts(d)
    .find((p) => p.type === 'timeZoneName')?.value // "GMT+03:00"
  const eslesme = /GMT([+-])(\d{2}):(\d{2})/.exec(parca ?? '')
  if (!eslesme) return 3 * 3600000
  const isaret = eslesme[1] === '-' ? -1 : 1
  return isaret * (Number(eslesme[2]) * 3600000 + Number(eslesme[3]) * 60000)
}

/** Verilen anın İstanbul takvimindeki yıl/ay/gün değerleri. */
function istanbulTakvim(d: Date): { yil: number; ay: number; gun: number } {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: ISTANBUL,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const al = (t: string) => Number(p.find((x) => x.type === t)?.value)
  return { yil: al('year'), ay: al('month'), gun: al('day') }
}

/** İstanbul takvimindeki bir günün 00:00'ı — UTC Date olarak. */
function istanbulGunBasi(yil: number, ay: number, gun: number): Date {
  const kaba = new Date(Date.UTC(yil, ay - 1, gun, 0, 0, 0, 0))
  // Ofset, hedef anın kendisine göre hesaplanır (yaz saati sınırında da doğru).
  return new Date(kaba.getTime() - istanbulOfsetMs(kaba))
}

/** Verilen anın İstanbul gününün 00:00'ı. */
function gunBasi(d: Date): Date {
  const t = istanbulTakvim(d)
  return istanbulGunBasi(t.yil, t.ay, t.gun)
}

/** "YYYY-MM-DD" metnini İstanbul gün başına çevirir (özel aralık girdisi). */
function metindenGunBasi(metin: string): Date | null {
  const e = /^(\d{4})-(\d{2})-(\d{2})$/.exec(metin.trim())
  if (!e) return null
  return istanbulGunBasi(Number(e[1]), Number(e[2]), Number(e[3]))
}

export function donemCoz(anahtar: string, ozelBas?: string, ozelBit?: string): Donem {
  const simdi = new Date()
  const bugun = gunBasi(simdi)
  const t = istanbulTakvim(simdi)
  const gun = 86400000

  switch (anahtar) {
    case 'dun':
      return { baslangic: new Date(bugun.getTime() - gun), bitis: bugun, etiket: 'Dün' }
    case 'son7':
      return { baslangic: new Date(bugun.getTime() - 6 * gun), bitis: simdi, etiket: 'Son 7 gün' }
    case 'son30':
      return { baslangic: new Date(bugun.getTime() - 29 * gun), bitis: simdi, etiket: 'Son 30 gün' }
    case 'buay':
      return { baslangic: istanbulGunBasi(t.yil, t.ay, 1), bitis: simdi, etiket: 'Bu ay' }
    case 'gecenay': {
      const oncekiAy = t.ay === 1 ? 12 : t.ay - 1
      const oncekiYil = t.ay === 1 ? t.yil - 1 : t.yil
      return {
        baslangic: istanbulGunBasi(oncekiYil, oncekiAy, 1),
        bitis: istanbulGunBasi(t.yil, t.ay, 1),
        etiket: 'Geçen ay',
      }
    }
    case 'buyil':
      return { baslangic: istanbulGunBasi(t.yil, 1, 1), bitis: simdi, etiket: 'Bu yıl' }
    case 'ozel': {
      const b = (ozelBas && metindenGunBasi(ozelBas)) || new Date(bugun.getTime() - 6 * gun)
      const bitGun = ozelBit && metindenGunBasi(ozelBit)
      // Bitiş günü aralığa DAHİL: ertesi günün 00:00'ına kadar.
      const s = bitGun ? new Date(bitGun.getTime() + gun) : simdi
      return { baslangic: b, bitis: s, etiket: 'Özel aralık' }
    }
    default:
      return { baslangic: bugun, bitis: simdi, etiket: 'Bugün' }
  }
}

/**
 * Bir önceki eşit uzunlukta dönem (değişim yüzdesi için).
 *
 * TAM GÜN kadar geri gidilir (22 Ara 2026). Süre kadar gidildiğinde "Bugün
 * 00.00–12.00" dünün 12.00–24.00'ı ile karşılaşıyor, trafik hiç değişmese de ok
 * yanlış yönü gösteriyordu.
 */
export function oncekiDonem(d: Donem): Donem {
  const gun = 86400000
  const geri = Math.max(1, Math.ceil((d.bitis.getTime() - d.baslangic.getTime()) / gun)) * gun
  return {
    baslangic: new Date(d.baslangic.getTime() - geri),
    bitis: new Date(d.bitis.getTime() - geri),
    etiket: 'önceki dönem',
  }
}

type HamOlay = {
  event: string
  session_id: string
  visitor_id: string | null
  occurred_at: string
  path: string | null
  referrer_host: string | null
  device: string | null
  product_id: string | null
  search_query: string | null
  value: number | null
  order_id: string | null
  user_id: string | null
  meta: any
}

/**
 * Bu satır bir "gerçek tarayıcı" işareti mi? (Faz 32)
 *
 * TarayiciDogrula bileşeni oturum başına bir kez `page_view` + `meta.js=1`
 * gönderir. Bu satır SAYFA GÖRÜNTÜLEME DEĞİLDİR; yalnız oturumun JavaScript
 * çalıştıran gerçek bir tarayıcıdan geldiğini söyler. Her yerde ayıklanır ki
 * sayfa sayısı, cihaz kırılımı ve saat yoğunluğu şişmesin.
 */
function tarayiciIsaretiMi(o: { event: string; meta: any }): boolean {
  return o.event === 'page_view' && Number(o.meta?.js) === 1
}

/**
 * Satın alma satırının oturumu 'order:NBS-…' (lib/odeme/odemeSonrasi): bir
 * ziyaret değil, siparişin kendisidir. Ziyaretçi sayılınca her sipariş panelde
 * fazladan bir "masaüstü, doğrudan" ziyaretçi üretiyordu (22 Ara 2026).
 */
function siparisSatiriMi(o: { session_id: string }): boolean {
  return o.session_id.startsWith('order:')
}

const KOLONLAR =
  'event, session_id, visitor_id, occurred_at, path, referrer_host, device, product_id, search_query, value, order_id, meta'

/**
 * `user_id` sütunu DDL çalışana kadar yoktur (bkz. docs/analiz/02-uye-baglantisi.sql).
 * Emniyet: sütun yoksa PostgREST tüm sorguyu reddeder ve analiz paneli
 * TAMAMEN boş kalırdı. Bir kez denenir, olmazsa sütunsuz sürüme düşülür ve
 * bir daha denenmez.
 */
let uyeSutunuVar: boolean | null = null

/** Dönemdeki ham olaylar (sayfalama ile — 50 bin satıra kadar). */
async function olaylariCek(d: Donem): Promise<HamOlay[]> {
  const supabase = createServiceClient()
  const hepsi: HamOlay[] = []
  const adim = 1000
  for (let bas = 0; bas < 50000; bas += adim) {
    const cek = (uyeli: boolean) =>
      supabase
        .from('analytics_events')
        .select(uyeli ? `${KOLONLAR}, user_id` : KOLONLAR)
        .gte('occurred_at', d.baslangic.toISOString())
        .lt('occurred_at', d.bitis.toISOString())
        .order('occurred_at', { ascending: true })
        .range(bas, bas + adim - 1)

    let { data, error } = await cek(uyeSutunuVar !== false)
    if (error && uyeSutunuVar === null) {
      uyeSutunuVar = false
      ;({ data, error } = await cek(false))
    } else if (!error && uyeSutunuVar === null) {
      uyeSutunuVar = true
    }

    if (error || !data || data.length === 0) break
    hepsi.push(...(data as unknown as HamOlay[]))
    if (data.length < adim) break
  }
  return hepsi
}

/** Üye bağlantısı canlıda açık mı — panel notu bunu okur. */
export function uyeBaglantisiAcikMi(): boolean {
  return uyeSutunuVar === true
}

export type Metrikler = {
  /**
   * GÜNLÜK TEKİL ZİYARETÇİ. Çerezsiz Katman A'da kimlik günlük tuzla
   * hesaplanır: aynı kişinin sabahki ve akşamki ziyareti AYNI kimliğe düşer.
   * Bu yüzden metriğin adı "oturum" değil — bir günde kaç FARKLI kişi
   * geldiğini sayar, kaç kez geldiğini değil.
   */
  ziyaretci: number
  sayfaGoruntuleme: number
  /**
   * Aynı gün içinde ilk ve son hareket arası (saniye), 30 dakikayla
   * KIRPILMIŞ. Kimlik günlük olduğu için kırpma olmadan "145 dakika" gibi
   * anlamsız değerler çıkıyordu; sabah bakıp akşam dönen kişinin arası
   * ziyaret süresi değildir.
   */
  ortAktiflikSaniye: number
  urunGoruntuleme: number
  sepeteEkleme: number
  favori: number
  uyelik: number
  odemeBaslama: number
  /** İptal/iade edilmemiş sipariş adedi. */
  siparis: number
  /** İptal/iade edilmiş sipariş adedi — ayrı gösterilir. */
  iptalIade: number
  /** Tahsil edilen toplam (iptal/iade dahil). */
  brutCiro: number
  /** İptal ve iadeler düşülmüş ciro — panelde asıl gösterilen. */
  ciro: number
  donusumOrani: number
  sepeteEklemeOrani: number
  sepettenOdemeOrani: number
  /**
   * Tek sayfa görüp ayrılan ziyaretçi oranı: ikinci sayfaya geçmemiş, arama,
   * sepet ya da favori de kullanmamış olanlar. Yüksekliği giriş sayfasının ya
   * da trafiğin niteliğinin sorunlu olduğunu söyler.
   */
  tekSayfaOrani: number
  /**
   * Siteyi o gün YENİ AÇTIĞI doğrulanan ziyaretçi (TarayiciDogrula işareti,
   * sekme başına bir kez). 14 Kas 2026'dan beri sayfa görüntüleme de tarayıcıda
   * yazılıyor; toplamla aradaki fark artık robot değil, önceki günden ya da
   * başka bir ağdan süren ziyarettir. Daha eski dönemlerde fark robotları da
   * içerir (sayfa görüntüleme sunucuda yazılıyordu).
   */
  dogrulanmisZiyaretci: number
}

/** Ziyaret süresi kırpma sınırı — bkz. ortAktiflikSaniye. */
const AKTIFLIK_TAVANI_SN = 30 * 60

/**
 * Purchase olaylarına bağlı siparişlerin bugünkü hâli.
 *
 * `iptal`: ölçüm olayı satın alma anında yazılır; siparişin sonradan iptal ya
 * da iade edilmesi olayı geri almaz, bu yüzden durum sipariş tablosundan okunur.
 * `kalemler`, `uyeli`: satın alma satırı ürün ve üye taşımaz; panelin "Satış"
 * sütunu ile "Üye siparişi" kartı bu yüzden hep 0'dı. İkisi de siparişin
 * kendisinden okunur (22 Ara 2026).
 */
async function siparisleriOku(olaylar: HamOlay[]) {
  const iptal = new Set<string>()
  const uyeli = new Set<string>()
  const kalemler = new Map<string, { productId: string; adet: number }[]>()
  const kimlikler = [...new Set(olaylar.filter((o) => o.event === 'purchase' && o.order_id).map((o) => o.order_id as string))]
  if (kimlikler.length > 0) {
    try {
      const { data } = await createServiceClient()
        .from('orders')
        .select('id, user_id, status, payment_refunded_at, items')
        .in('id', kimlikler)
      for (const o of data ?? []) {
        if (o.status === 'cancelled' || o.status === 'refunded' || o.payment_refunded_at) iptal.add(o.id)
        if (o.user_id) uyeli.add(o.id)
        const satirlar = (Array.isArray(o.items) ? o.items : []) as { productId?: string; quantity?: number }[]
        kalemler.set(
          o.id,
          satirlar
            .filter((k) => k?.productId && k.productId !== 'KARGO')
            .map((k) => ({ productId: String(k.productId), adet: Math.max(1, Number(k.quantity) || 1) }))
        )
      }
    } catch {
      // Durum okunamazsa ciro OLDUĞU GİBİ kalır; sessizce sıfırlamak daha kötü.
    }
  }
  return { iptal, uyeli, kalemler }
}

/**
 * @param iptalEdilenSiparisler İptal/iade edilmiş sipariş kimlikleri. Ciro ve
 *   sipariş sayısı bunları saymaz — panel iptal edilmiş tek siparişi ciro diye
 *   gösteriyordu (₺664,86), oysa parası iade edilmişti.
 */
function metrikHesapla(olaylar: HamOlay[], iptalEdilenSiparisler: Set<string> = new Set()): Metrikler {
  const ziyaretciler = new Set<string>()
  const aktiflik = new Map<string, { ilk: number; son: number }>()
  const sayfalar = new Map<string, number>()
  const eylemli = new Set<string>()
  const dogrulanmis = new Set<string>()
  let sayfa = 0, urun = 0, sepet = 0, favori = 0, uyelik = 0, odeme = 0
  let siparis = 0, iptalIade = 0, ciro = 0, brutCiro = 0

  for (const o of olaylar) {
    // TEK KİMLİK UZAYI. Eskiden `visitor_id || session_id` iki ayrı uzayı bir
    // kümede topluyordu: aynı kişinin rıza öncesi (visitor_id yok) ve rıza
    // sonrası (visitor_id var) olayları İKİ ziyaretçi sayılıyor, bu yüzden
    // "tekil ziyaretçi > oturum" gibi imkânsız bir sonuç çıkıyordu
    // (canlı veride 355 > 350; 9 oturumda her iki tür olay birden vardı).
    // Artık herkes session_id ile sayılır — Katman A'da kimlik zaten günlük
    // tekil kişidir; visitor_id yalnız üye kırılımı için kullanılır.
    const ziyaret = !siparisSatiriMi(o)
    if (ziyaret) ziyaretciler.add(o.session_id)
    if (tarayiciIsaretiMi(o)) {
      // İşaret satırı: oturumu doğrular ama hareket olarak sayılmaz — yoksa
      // "tek sayfada ayrılan" oranı ve sayfa sayısı yanlış olurdu.
      dogrulanmis.add(o.session_id)
      continue
    }
    if (ziyaret) {
      // Ürün sayfası iki satır bırakır (sayfa + ürün görüntüleme); satır
      // sayılınca ürüne inip çıkan kişi "tek sayfa" sayılmıyordu (22 Ara 2026).
      if (o.event === 'page_view') sayfalar.set(o.session_id, (sayfalar.get(o.session_id) || 0) + 1)
      else if (o.event !== 'product_view') eylemli.add(o.session_id)

      const t = new Date(o.occurred_at).getTime()
      const mevcut = aktiflik.get(o.session_id)
      if (!mevcut) aktiflik.set(o.session_id, { ilk: t, son: t })
      else aktiflik.set(o.session_id, { ilk: Math.min(mevcut.ilk, t), son: Math.max(mevcut.son, t) })
    }

    switch (o.event) {
      case 'page_view': sayfa++; break
      case 'product_view': urun++; break
      case 'add_to_cart': if (yeniEklemeMi(o.meta)) sepet++; break
      case 'favorite_add': favori++; break
      case 'signup': uyelik++; break
      case 'begin_checkout': odeme++; break
      case 'purchase': {
        const tutar = Number(o.value) || 0
        brutCiro += tutar
        if (o.order_id && iptalEdilenSiparisler.has(o.order_id)) {
          iptalIade++
        } else {
          siparis++
          ciro += tutar
        }
        break
      }
    }
  }

  const sureler = [...aktiflik.values()]
    .map((s) => Math.min((s.son - s.ilk) / 1000, AKTIFLIK_TAVANI_SN))
    .filter((s) => s > 0)
  const ortSure = sureler.length ? sureler.reduce((a, b) => a + b, 0) / sureler.length : 0

  const ziyaretciSayisi = ziyaretciler.size
  const tekSayfa = [...ziyaretciler].filter((z) => (sayfalar.get(z) || 0) <= 1 && !eylemli.has(z)).length
  return {
    ziyaretci: ziyaretciSayisi,
    sayfaGoruntuleme: sayfa,
    ortAktiflikSaniye: Math.round(ortSure),
    urunGoruntuleme: urun,
    sepeteEkleme: sepet,
    favori,
    uyelik,
    odemeBaslama: odeme,
    siparis,
    iptalIade,
    brutCiro: Math.round(brutCiro * 100) / 100,
    ciro: Math.round(ciro * 100) / 100,
    // Dönüşüm de iptal edilmiş siparişi saymaz.
    donusumOrani: ziyaretciSayisi ? Math.round((siparis / ziyaretciSayisi) * 10000) / 100 : 0,
    sepeteEklemeOrani: urun ? Math.round((sepet / urun) * 10000) / 100 : 0,
    sepettenOdemeOrani: sepet ? Math.round((odeme / sepet) * 10000) / 100 : 0,
    tekSayfaOrani: ziyaretciSayisi ? Math.round((tekSayfa / ziyaretciSayisi) * 10000) / 100 : 0,
    dogrulanmisZiyaretci: dogrulanmis.size,
  }
}

export type UrunSatiri = {
  productId: string
  goruntuleme: number
  sepeteEkleme: number
  satis: number
  favori: number
  oran: number
}

export type Rapor = {
  donem: { etiket: string; baslangic: string; bitis: string }
  metrikler: Metrikler
  onceki: Metrikler
  /** Önceki dönemde hiç ölçüm yoksa karşılaştırma "0'a göre artış" değil, "veri yok"tur. */
  oncekiVeriVar: boolean
  huni: { ad: string; adet: number; oran: number }[]
  urunler: UrunSatiri[]
  firsatlar: UrunSatiri[]
  favoriler: UrunSatiri[]
  /** Kaynakların tek tek adı (Instagram, ChatGPT, Google …); tanınmayan alan adı ham yazılır. */
  kaynaklar: { ad: string; adet: number }[]
  /** Arama / sosyal / doğrudan kırılımı (Faz 23-B). Site içi dönüşler hariç. */
  kaynakGruplari: { ad: string; anahtar: KaynakGrubu; adet: number; oran: number }[]
  /** Haftanın günü × saat yoğunluğu — 7 satır, her satırda 24 kutu. */
  saatlik: { gun: string; saatler: number[] }[]
  /** En yoğun tek kutu; panelde renk ölçeğinin tepesi. */
  saatlikTavan: number
  /** Üye / misafir kırılımı. Üye bağlantısı kapalıyken null. */
  uyeKirilimi: { uyeZiyaretci: number; misafirZiyaretci: number; uyeSiparis: number } | null
  koleksiyonlar: { ad: string; adet: number }[]
  /**
   * Sepete eklemenin yapıldığı yer (Faz 36) — olaydaki `meta.kaynak`.
   * Kaynağı yazılmadan önceki eklemeler ayrı satırda sayılır.
   */
  sepetKaynaklari: { ad: string; adet: number }[]
  /** Dönemde en az bir kez sepete ekleyen farklı ziyaretçi. */
  sepeteEkleyenZiyaretci: number
  /** sonucsuz: birebir karşılık yok; yakin: benzer ürün gösterildi; ayrilan: aramadan sonra başka sayfaya geçmeyen. */
  aramalar: { sorgu: string; adet: number; sonucsuz: boolean; yakin: boolean; ayrilan: number }[]
  seri: { gun: string; ziyaretci: number; ciro: number }[]
  rizaOrani: number
  katmanBOlay: number
  /** Kişi bazlı huni (giriş sayfası, kaynak, cihaz) ve yarım kalan sepetler. */
  kisiHunisi: KisiHunisi
  /**
   * Sayının nasıl oluştuğunu gösteren denetim bilgisi (Faz 32). Panelde
   * "Ölçüm sağlığı" kutusunda basılır: ne kadar makine trafiği ayıklandı,
   * geriye ne kaldı. Rakam güvenilir mi sorusunun cevabı burada.
   */
  olcumSagligi: {
    hamOlay: number
    hamOturum: number
    ayiklananOturum: number
    ayiklananOlay: number
    /** Ayıklananın ham hareketlere oranı (%). */
    ayiklananOran: number
    /** Tarayıcı doğrulamasının yayına girdiği gün (öncesi için sayı eksiktir). */
    dogrulamaBaslangici: string
    /** Dönem tamamen doğrulama başladıktan sonra mı? */
    dogrulamaGecerli: boolean
  }
}

const SEPET_KAYNAK_ADI: Record<SepetKaynagi, string> = {
  pdp: 'Ürün sayfası · Sepete Ekle düğmesi',
  yapiskan: 'Ürün sayfası · alt çubuk (mobil)',
  kart: 'Ürün kartı',
  paylasim: 'Paylaşılan sepet bağlantısı',
}

/** Kartın bulunduğu sayfanın türü — "kart" kaynağını ayrıştırır. */
function kartSayfasi(path: string | null): string {
  if (!path || path === '/') return 'ana sayfa'
  if (path.startsWith('/urun/')) return 'ürün sayfası önerileri'
  if (path.startsWith('/urunler') || path.startsWith('/kategori/') || path.startsWith('/koleksiyon/')) return 'liste'
  if (path.startsWith('/favorilerim')) return 'favoriler'
  return 'diğer sayfalar'
}

function sepetKaynakAdi(kaynak: unknown, path: string | null): string {
  if (!sepetKaynagiMi(kaynak)) return 'Kaynak kaydı yok'
  return kaynak === 'kart' ? `${SEPET_KAYNAK_ADI.kart} · ${kartSayfasi(path)}` : SEPET_KAYNAK_ADI[kaynak]
}

export async function raporUret(d: Donem): Promise<Rapor> {
  const [hamOlaylar, hamOncekiOlaylar] = await Promise.all([
    olaylariCek(d),
    olaylariCek(oncekiDonem(d)),
  ])

  // ── Makine trafiği ayıklanır (Faz 32) ──
  //
  // Ölçülen kusur: 18 Ağu – 13 Eyl arası 20.187 hareketin 13.607'si TEK bir
  // oturumdandı (91 dakikada 485 farklı sayfa). Dört benzer oturum tüm
  // trafiğin %75'ini oluşturuyordu; ürün sıralaması, cihaz kırılımı ve saat
  // yoğunluğu bu tarayıcıların eseriydi. Satır silinmez, yalnız hesaba
  // katılmaz — ayrıntı için lib/analytics/makine.ts.
  const ayiklama = makineleriBul(hamOlaylar)
  const oncekiAyiklama = makineleriBul(hamOncekiOlaylar)
  const olaylar = hamOlaylar.filter((o) => !ayiklama.makineOturumlar.has(o.session_id))
  const oncekiOlaylar = hamOncekiOlaylar.filter(
    (o) => !oncekiAyiklama.makineOturumlar.has(o.session_id)
  )
  const hamOturumSayisi = new Set(hamOlaylar.map((o) => o.session_id)).size

  // İptal/iade edilmiş siparişler ciroyu ve dönüşümü şişirmesin (Faz 23).
  // Panel iptal edilmiş tek siparişi ₺664,86 ciro diye gösteriyordu.
  const {
    iptal: iptalEdilenler,
    uyeli: uyeSiparisleri,
    kalemler: siparisKalemleri,
  } = await siparisleriOku([...olaylar, ...oncekiOlaylar])
  const metrikler = metrikHesapla(olaylar, iptalEdilenler)
  const onceki = metrikHesapla(oncekiOlaylar, iptalEdilenler)

  // Ürün kırılımı
  const urunHarita = new Map<string, UrunSatiri>()
  const al = (id: string): UrunSatiri => {
    if (!urunHarita.has(id)) {
      urunHarita.set(id, { productId: id, goruntuleme: 0, sepeteEkleme: 0, satis: 0, favori: 0, oran: 0 })
    }
    return urunHarita.get(id)!
  }
  /**
   * Trafik kaynağı artık SAYFA değil ZİYARETÇİ sayar (Faz 32).
   *
   * Ölçülen kusur: 11.421 sayfa görüntülemenin 11.270'i "doğrudan" yazıyordu.
   * Sebep, yönlendiren adresin yalnız siteye İLK girişte dolu olması; ziyaretçi
   * içeride her sayfaya geçtiğinde kayıt yine düşüyor ama kaynağı boş oluyordu.
   * Böylece Instagram'dan gelen bir kişi 1 "Instagram" + 12 "doğrudan"
   * üretiyordu. Artık her oturumun İLK dış kaynağı o oturumun kaynağı sayılır;
   * hiç dış kaynak yoksa oturum gerçekten doğrudandır.
   */
  const oturumKaynagi = new Map<string, string>()
  const kaynaklar = new Map<string, number>()
  const kaynakGrup = new Map<KaynakGrubu, number>()
  // 7 gün × 24 saat, İstanbul saatiyle. Pazartesi 0. satır.
  const saatlik: number[][] = Array.from({ length: 7 }, () => new Array(24).fill(0))
  const uyeZiyaretciler = new Set<string>()
  const misafirZiyaretciler = new Set<string>()
  let uyeSiparis = 0
  const aramalar = new Map<string, { adet: number; sonucsuz: number; yakin: number; ayrilan: number }>()
  // Oturumun arama dışındaki son hareketi: aramadan sonra sitede kaldı mı?
  const sonHareket = new Map<string, number>()
  for (const o of olaylar) {
    if (o.event !== 'search') sonHareket.set(o.session_id, Math.max(sonHareket.get(o.session_id) ?? 0, new Date(o.occurred_at).getTime()))
  }
  const sepetKaynak = new Map<string, number>()
  const sepeteEkleyenler = new Set<string>()
  const gunluk = new Map<string, { oturumlar: Set<string>; ciro: number }>()

  for (const o of olaylar) {
    const yeniEkleme = o.event === 'add_to_cart' && yeniEklemeMi(o.meta)
    if (yeniEkleme) {
      sepeteEkleyenler.add(o.session_id)
      const ad = sepetKaynakAdi(o.meta?.kaynak, o.path)
      sepetKaynak.set(ad, (sepetKaynak.get(ad) || 0) + 1)
    }
    if (o.product_id) {
      const s = al(o.product_id)
      if (o.event === 'product_view') s.goruntuleme++
      if (yeniEkleme) s.sepeteEkleme++
      if (o.event === 'favorite_add') s.favori++
    }
    if (o.event === 'purchase' && o.order_id && !iptalEdilenler.has(o.order_id)) {
      for (const k of siparisKalemleri.get(o.order_id) ?? []) al(k.productId).satis += k.adet
      if (uyeSiparisleri.has(o.order_id)) uyeSiparis++
    }
    // Oturumun kaynağı bir kez belirlenir. Kampanya etiketi (utm_source)
    // yönlendiren adresten ÖNCE gelir: bağlantıyı biz etiketlediysek kaynağı
    // kesin biliyoruz, tahmine gerek yok. Site içi dönüşler (ödeme sağlayıcısı,
    // kendi alan adımız) kaynak değildir.
    if (!oturumKaynagi.has(o.session_id)) {
      const utm = typeof o.meta?.utm_source === 'string' ? o.meta.utm_source.trim() : ''
      if (utm) {
        oturumKaynagi.set(o.session_id, utm)
      } else if (o.referrer_host && kaynakGrubu(o.referrer_host) !== 'ic') {
        oturumKaynagi.set(o.session_id, o.referrer_host)
      }
    }

    if (o.event === 'page_view' && !tarayiciIsaretiMi(o)) {
      // Yoğunluk haritası yalnız sayfa görüntülemeden — diğer olaylar
      // sayfa başına birden çok kez düşüp saati şişirirdi.
      const yerel = new Date(
        new Date(o.occurred_at).toLocaleString('en-US', { timeZone: ISTANBUL })
      )
      saatlik[(yerel.getDay() + 6) % 7][yerel.getHours()]++
    }

    if (o.user_id) uyeZiyaretciler.add(o.session_id)
    else if (!siparisSatiriMi(o)) misafirZiyaretciler.add(o.session_id)
    if (o.event === 'search' && o.search_query) {
      const mevcut = aramalar.get(o.search_query) || { adet: 0, sonucsuz: 0, yakin: 0, ayrilan: 0 }
      mevcut.adet++
      // meta.sonuc = 0 ise sonuçsuz arama (fırsat: eksik ürün/eşleşme).
      if (Number(o.meta?.sonuc) === 0) mevcut.sonucsuz++
      if (Number(o.meta?.yakin) > 0) mevcut.yakin++
      if ((sonHareket.get(o.session_id) ?? 0) <= new Date(o.occurred_at).getTime()) mevcut.ayrilan++
      aramalar.set(o.search_query, mevcut)
    }

    const gun = new Date(o.occurred_at).toLocaleDateString('sv-SE', { timeZone: ISTANBUL })
    if (!gunluk.has(gun)) gunluk.set(gun, { oturumlar: new Set(), ciro: 0 })
    const g = gunluk.get(gun)!
    // Kart metrikleriyle AYNI kimlik uzayı — burada da `visitor_id || session_id`
    // kullanılıyordu, günlük grafik kartlardan farklı ziyaretçi sayıyordu.
    if (!siparisSatiriMi(o)) g.oturumlar.add(o.session_id)
    // Grafikteki ciro da net: iptal/iade edilen sipariş çizgiyi şişirmesin.
    if (o.event === 'purchase' && !(o.order_id && iptalEdilenler.has(o.order_id))) {
      g.ciro += Number(o.value) || 0
    }
  }

  // Her oturum bir kez sayılır: kaynağı bilinmeyenler "doğrudan".
  for (const oturum of new Set(olaylar.filter((o) => !siparisSatiriMi(o)).map((o) => o.session_id))) {
    const ham = oturumKaynagi.get(oturum)
    kaynaklar.set(kaynakAdi(ham), (kaynaklar.get(kaynakAdi(ham)) || 0) + 1)
    kaynakGrup.set(kaynakGrubu(ham), (kaynakGrup.get(kaynakGrubu(ham)) || 0) + 1)
  }

  const urunler = [...urunHarita.values()]
    .map((u) => ({ ...u, oran: u.goruntuleme ? Math.round((u.satis / u.goruntuleme) * 10000) / 100 : 0 }))
    .sort((a, b) => b.goruntuleme - a.goruntuleme)
    .slice(0, 20)

  const firsatlar = [...urunHarita.values()]
    .filter((u) => u.sepeteEkleme > 0 && u.satis === 0)
    .sort((a, b) => b.sepeteEkleme - a.sepeteEkleme)
    .slice(0, 10)

  const favoriler = [...urunHarita.values()]
    .filter((u) => u.favori > 0)
    .sort((a, b) => b.favori - a.favori)
    .slice(0, 10)

  const huniAdim = [
    { ad: 'Ürün görüntüleme', adet: metrikler.urunGoruntuleme },
    { ad: 'Sepete ekleme', adet: metrikler.sepeteEkleme },
    { ad: 'Ödemeye başlama', adet: metrikler.odemeBaslama },
    { ad: 'Satın alma', adet: metrikler.siparis },
  ]
  const huni = huniAdim.map((a, i) => ({
    ...a,
    oran: i === 0 ? 100 : huniAdim[0].adet ? Math.round((a.adet / huniAdim[0].adet) * 10000) / 100 : 0,
  }))

  // Rıza oranı: son 500 rıza kaydının kaçı Katman B'ye izin vermiş.
  const supabase = createServiceClient()
  const { data: rizalar } = await supabase
    .from('consent_logs')
    .select('categories')
    .order('occurred_at', { ascending: false })
    .limit(500)
  const toplamRiza = rizalar?.length ?? 0
  const kabul = (rizalar || []).filter((r: any) => r.categories?.analitik_gelismis).length

  return {
    donem: { etiket: d.etiket, baslangic: d.baslangic.toISOString(), bitis: d.bitis.toISOString() },
    metrikler,
    onceki,
    oncekiVeriVar: oncekiOlaylar.length > 0,
    huni,
    urunler,
    firsatlar,
    favoriler,
    kaynaklar: [...kaynaklar.entries()].map(([ad, adet]) => ({ ad, adet })).sort((a, b) => b.adet - a.adet).slice(0, 10),
    kaynakGruplari: (() => {
      const toplam = [...kaynakGrup.values()].reduce((a, b) => a + b, 0)
      return [...kaynakGrup.entries()]
        .map(([anahtar, adet]) => ({
          anahtar,
          ad: KAYNAK_ADI[anahtar],
          adet,
          oran: toplam ? Math.round((adet / toplam) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.adet - a.adet)
    })(),
    saatlik: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((gun, i) => ({
      gun,
      saatler: saatlik[i],
    })),
    saatlikTavan: Math.max(1, ...saatlik.flat()),
    // Bir ziyaretçi hem üyeli hem üyesiz olay bırakmışsa (giriş yaptığı an)
    // ÜYE sayılır; misafir kümesinden düşülür, iki yerde birden sayılmaz.
    uyeKirilimi: uyeBaglantisiAcikMi()
      ? {
          uyeZiyaretci: uyeZiyaretciler.size,
          misafirZiyaretci: [...misafirZiyaretciler].filter((s) => !uyeZiyaretciler.has(s)).length,
          uyeSiparis,
        }
      : null,
    koleksiyonlar: [],
    sepetKaynaklari: [...sepetKaynak.entries()]
      .map(([ad, adet]) => ({ ad, adet }))
      .sort((a, b) => b.adet - a.adet),
    sepeteEkleyenZiyaretci: sepeteEkleyenler.size,
    aramalar: [...aramalar.entries()]
      .map(([sorgu, v]) => ({ sorgu, adet: v.adet, sonucsuz: v.sonucsuz > 0, yakin: v.yakin > 0, ayrilan: v.ayrilan }))
      // Bulunamayan sözcük önce: 15 satırın dışında kalırsa kimse görmez.
      .sort((a, b) => Number(b.sonucsuz) - Number(a.sonucsuz) || b.adet - a.adet)
      .slice(0, 15),
    seri: [...gunluk.entries()]
      .map(([gun, v]) => ({ gun, ziyaretci: v.oturumlar.size, ciro: Math.round(v.ciro * 100) / 100 }))
      .sort((a, b) => a.gun.localeCompare(b.gun)),
    rizaOrani: toplamRiza ? Math.round((kabul / toplamRiza) * 1000) / 10 : 0,
    katmanBOlay: olaylar.filter((o) => o.visitor_id).length,
    kisiHunisi: kisiHunisi(olaylar),
    olcumSagligi: {
      hamOlay: hamOlaylar.length,
      hamOturum: hamOturumSayisi,
      ayiklananOturum: ayiklama.oturum,
      ayiklananOlay: ayiklama.olay,
      ayiklananOran: hamOlaylar.length
        ? Math.round((ayiklama.olay / hamOlaylar.length) * 1000) / 10
        : 0,
      dogrulamaBaslangici: DOGRULAMA_BASLANGICI,
      dogrulamaGecerli: d.baslangic.getTime() >= new Date(`${DOGRULAMA_BASLANGICI}T00:00:00+03:00`).getTime(),
    },
  }
}
