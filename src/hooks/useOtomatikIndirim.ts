'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useCart } from '@/hooks/useCart'
import { useOturumVar } from '@/hooks/useOturumVar'
import { epostaAdresi } from '@/lib/odeme/eposta'

export type SepetOzeti = {
  araToplam: number
  uygulananlar: { kampanyaId: string; ad: string; tutar: number }[]
  indirimToplami: number
  tavanUygulandi: boolean
  tavanTutari: number
  ucretsizKargo: boolean
  yaklasanlar: { kampanyaId: string; ad: string; kalanTutar: number; oran: number | null }[]
  toplam: number
}

const BOS: SepetOzeti = {
  araToplam: 0,
  uygulananlar: [],
  indirimToplami: 0,
  tavanUygulandi: false,
  tavanTutari: 0,
  ucretsizKargo: false,
  yaklasanlar: [],
  toplam: 0,
}

/** Sunucudan gelen özetin ekranın kullandığı kısmı. */
type Yanit = {
  ozet: SepetOzeti
  kodHatasi: string | null
  /** Uyarının tonu — "daha avantajlı kampanya var" hata değildir (Faz 25). */
  kuponBilgiMi: boolean
  /** Kupon GERÇEKTEN kazandı mı — sunucu söyler, istemci tahmin etmez. */
  kuponUygulandi: boolean
  /** Kodun süresi dolduysa ya da daha önce kullanıldıysa: kutu kendini boşaltır. */
  kodBitti: boolean
  /** Kupon kutusu altındaki hatırlatma — sunucu karar verir, istemci basar. */
  ilkSiparisMetni: string | null
  /** Ek havale/EFT indirimi (7 Kas 2026) — sunucu hesaplar; yoksa null. */
  havale: { oran: number; tutar: number } | null
  /**
   * Kartla ödeme açık mı (12 Kas 2026) — sunucu söyler (lib/tosla/client
   * `kartOdemesiKimligi`), istemci tahmin etmez. Kart açıkken sepet KART
   * tutarını gösterir; havale indirimi yalnız müşteri havaleyi seçince düşer.
   */
  kartAcik: boolean
  /** Misafir üye olursa ne öder (22 Ara 2026) — teklif yoksa null. */
  uyeTeklifi: { indirim: number; toplam: number } | null
}

const BOS_YANIT: Yanit = {
  ozet: BOS,
  kodHatasi: null,
  kuponBilgiMi: false,
  kuponUygulandi: false,
  kodBitti: false,
  ilkSiparisMetni: null,
  havale: null,
  kartAcik: false,
  uyeTeklifi: null,
}

/** Yanıt gelmezse yeniden deneme araları (ms). */
const TEKRAR_ARALARI = [800, 2500, 6000]
const AZAMI_BEKLEME_MS = 12_000

/**
 * Son özet sayfa içinde bir kez tutulur: çekmece, sepet ve ödeme adımı aynı
 * soruyu ayrı ayrı sormasın, çekmece yeniden açılınca tutar bir an tam fiyata
 * dönmesin. Anahtar sepetin içeriğidir; içerik değişince geçersiz kalır.
 */
let sonYanit: { anahtar: string; yanit: Yanit; an: number } | null = null
const ONBELLEK_MS = 60_000

/**
 * Sepet özetini SUNUCUDAN alır (Faz 17'de yeniden yazıldı).
 *
 * Önceden istemci sepet tutarını ve fiyat listesini kendisi gönderiyordu;
 * ödeme ekranı `quantity` bilgisini taşımadığı için X al Y öde gibi
 * kampanyalarda ekran ile tahsilat ayrışabiliyordu. Artık yalnız "hangi
 * üründen kaç adet" gönderilir, indirim/tavan/toplam sunucuda hesaplanır —
 * ödeme başlatma ucuyla birebir aynı fonksiyondan.
 *
 * 22 Ara 2026 — bağlantı kopması. Tek istek düşünce `kartAcik` yanlış kalıyor,
 * ekran kart seçeneğini kaldırıp müşteriyi havaleye ve Trendyol'a
 * yönlendiriyordu. Artık yanıt gelene kadar "bilinmiyor" sayılır: üç kez
 * yeniden denenir, bağlantı geri gelince bir kez daha sorulur; hiçbiri
 * olmazsa `hata` döner ve ekran "yeniden dene" der. Eski özet silinmez.
 */
export function useOtomatikIndirim(
  kalemler: { productId: string; adet: number }[],
  kod?: string | null,
  /** Kişiye özel kuponların sahiplik kontrolü için. */
  eposta?: string | null,
  secenekler?: {
    /** false iken istek atılmaz (kapalı sepet çekmecesi). */
    etkin?: boolean
    /** Üye kimliği değişince (ödeme adımında üye olunca) özet yeniden sorulur. */
    uye?: string | null
  }
) {
  const etkin = secenekler?.etkin ?? true
  // Yarım yazılmış adres sorulmaz: her harfte bir istek gidiyordu.
  const gecerliEposta = eposta ? epostaAdresi(eposta) : null
  /**
   * Tutar sunucuda değiştiyse (409 TUTAR_DEGISTI) ekrandaki özeti yeniler.
   * Sepet ve kod aynı kaldığı için anahtar değişmez; sayaç olmadan müşteri
   * eski tutarı görüp her denemede aynı uyarıyı alırdı.
   */
  const [yenileme, setYenileme] = useState(0)
  // Giriş ve çıkış sayfa yenilemeden olur: misafirin özeti üyeye gösterilmesin.
  const oturum = useOturumVar()
  const icerik =
    kalemler.map((k) => `${k.productId}x${k.adet}`).join('|') +
    `|${kod ?? ''}|${gecerliEposta ?? ''}|${secenekler?.uye ?? ''}|${oturum ? 'uye' : 'misafir'}`
  const anahtar = `${icerik}|${yenileme}`

  const [yanit, setYanitDurumu] = useState<Yanit>(BOS_YANIT)
  /** Ekrandaki yanıtın ait olduğu içerik; farklıysa yenisi yoldadır. */
  const [yanitAnahtari, setYanitAnahtari] = useState<string | null>(null)
  /** İlk özet geldi mi — ödeme seçenekleri ondan önce çizilmez (sıçrama olmasın). */
  const [yuklendi, setYuklendi] = useState(false)
  const [hata, setHata] = useState(false)

  /**
   * Sepet sunucuyla eşitlendiyse müşteriye gösterilecek tek satır (21 Kas 2026):
   * fiyatı güncellenen ya da satıştan kalktığı için çıkarılan kalem. Not sepet
   * deposunda tutulur: eşitlemeyi sepet çekmecesi yapsa da ödeme adımı gösterir.
   */
  const esitlemeNotu = useCart((s) => s.esitlemeNotu)

  // Son içerik; etki yalnız anahtar değişince çalışsın diye ref'te durur.
  const sonKalemler = useRef(kalemler)
  useEffect(() => {
    sonKalemler.current = kalemler
  })

  useEffect(() => {
    if (!etkin) return
    const setYanit = (y: Parameters<typeof setYanitDurumu>[0]) => {
      setYanitDurumu(y)
      setYanitAnahtari(anahtar)
    }
    if (sonKalemler.current.length === 0) {
      setYanit((y) => ({ ...BOS_YANIT, kartAcik: y.kartAcik }))
      setHata(false)
      return
    }
    // İçeriği ayırmak için anahtar içerikle karşılaştırılır; "yenile" (409
    // sonrası) önbelleği bilerek atlar.
    if (sonYanit && sonYanit.anahtar === anahtar && Date.now() - sonYanit.an < ONBELLEK_MS) {
      setYanit(sonYanit.yanit)
      setYuklendi(true)
      setHata(false)
      return
    }

    let iptal = false
    let deneme = 0
    let zamanlayici: ReturnType<typeof setTimeout>
    let denetim: AbortController | null = null

    const sor = async () => {
      denetim = new AbortController()
      const sure = setTimeout(() => denetim?.abort(), AZAMI_BEKLEME_MS)
      try {
        const r = await fetch('/api/discount/auto-apply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: sonKalemler.current.map((k) => ({ productId: k.productId, quantity: k.adet })),
            kod: kod ?? null,
            eposta: gecerliEposta,
          }),
          signal: denetim.signal,
        })
        if (!r.ok) throw new Error(`sepet özeti ${r.status}`)
        const d = await r.json()
        if (iptal) return
        const durum = d?.kuponDurumu?.tip
        const yeni: Yanit = {
          ozet: d?.ozet ?? BOS,
          kodHatasi: d?.kodHatasi ?? null,
          kuponBilgiMi: durum === 'golgelendi' || durum === 'eposta_bekleniyor',
          kuponUygulandi: durum === 'uygulandi',
          kodBitti: durum === 'suresi_dolmus' || durum === 'kapali',
          ilkSiparisMetni: d?.ilkSiparisMetni ?? null,
          havale: d?.havale && Number(d.havale.tutar) > 0 ? d.havale : null,
          kartAcik: d?.kartAcik === true,
          uyeTeklifi: d?.uyeTeklifi && Number(d.uyeTeklifi.indirim) > 0 ? d.uyeTeklifi : null,
        }
        sonYanit = { anahtar, yanit: yeni, an: Date.now() }
        setYanit(yeni)
        setHata(false)
        setYuklendi(true)
        // 21 Kas 2026 · sepetteki fiyat eklendiği günde kalmasın: özet her
        // geldiğinde kalemler sunucudaki güncel fiyatla eşitlenir, satışta
        // olmayan kalem çıkar (lib/campaigns/sepetEsitleme). Eskiden ödeme
        // ucu eski fiyatı her denemede reddediyordu.
        if (Array.isArray(d?.fiyatlar)) {
          const { degisti } = useCart
            .getState()
            .sunucuylaEsitle(d.fiyatlar, Array.isArray(d?.gecersizler) ? d.gecersizler : [])
          // Sepet değiştiyse bu yanıt eskidi: tükenen ürün yeniden eklenince
          // önbellekten geçip ödeme formuna kadar sepette kalıyordu.
          if (degisti) sonYanit = null
        }
      } catch {
        if (iptal) return
        if (deneme < TEKRAR_ARALARI.length) {
          zamanlayici = setTimeout(sor, TEKRAR_ARALARI[deneme++])
        } else {
          setHata(true)
        }
      } finally {
        clearTimeout(sure)
      }
    }

    zamanlayici = setTimeout(sor, 180)
    const baglantiGeldi = () => {
      clearTimeout(zamanlayici)
      deneme = 0
      void sor()
    }
    window.addEventListener('online', baglantiGeldi)
    return () => {
      iptal = true
      clearTimeout(zamanlayici)
      denetim?.abort()
      window.removeEventListener('online', baglantiGeldi)
    }
    // anahtar; kalemlerin, kodun, e-postanın ve üyenin içeriğini temsil eder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anahtar, etkin])

  const yenile = useCallback(() => setYenileme((n) => n + 1), [])
  return {
    ...yanit,
    indirim: yanit.ozet.uygulananlar[0] ?? null,
    yuklendi,
    /** false iken ekrandaki tutar bir önceki içeriğe aittir, yenisi yoldadır. */
    guncel: yanitAnahtari === anahtar,
    hata,
    yenile,
    esitlemeNotu,
  }
}
