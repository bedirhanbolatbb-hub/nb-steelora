import type { StateStorage } from 'zustand/middleware'

/**
 * Tarayıcı deposu — hiçbir koşulda fırlatmaz (22 Ara 2026).
 *
 * KUSUR: iPhone'da "Tüm Çerezleri Engelle" açıkken ya da Chrome'da site verisi
 * kapalıyken localStorage'a DOKUNMAK bile hata fırlatır; bazı Android uygulama
 * pencerelerinde depo hiç yoktur (null). Ürün sayfası "son baktıklarınız"
 * listesini yazarken çöküyor, müşteri mağaza yerine hata ekranı görüyordu.
 *
 * Yazılamayan değer sayfa açık kaldığı sürece bellekte durur: sepet, favoriler
 * ve son bakılanlar o ziyarette çalışır, yalnız sonraki ziyarete kalmaz.
 *
 * KULLANIM
 *   zustand   persist(…, { name, storage: createJSONStorage(() => guvenliDepo) })
 *   tek değer oku(ad) · yaz(ad, deger) · sil(ad) → localStorage
 *             oku(ad, 'oturum') … → sessionStorage (sekme kapanınca silinir)
 *   sekmeler  digerSekmeDegisince(ad, () => store.persist.rehydrate())
 *
 * yaz() değerin KALICI olup olmadığını döner; false ise sayfa yenilenince
 * kaybolur (ör. kendiliğinden yenileme bu durumda yapılmaz, döngüye girerdi).
 */
export type DepoTuru = 'kalici' | 'oturum'

const bellek: Record<DepoTuru, Map<string, string>> = { kalici: new Map(), oturum: new Map() }

function depo(tur: DepoTuru): Storage {
  return tur === 'kalici' ? window.localStorage : window.sessionStorage
}

export function oku(ad: string, tur: DepoTuru = 'kalici'): string | null {
  // Bellekteki değer depoya yazılamamış olandır; depodakinden her zaman yenidir.
  const bellekteki = bellek[tur].get(ad)
  if (bellekteki !== undefined) return bellekteki
  try {
    return depo(tur).getItem(ad)
  } catch {
    return null
  }
}

export function yaz(ad: string, deger: string, tur: DepoTuru = 'kalici'): boolean {
  // Sunucuda bellek bütün ziyaretçilerin ortağı olurdu.
  if (typeof window === 'undefined') return false
  try {
    depo(tur).setItem(ad, deger)
    bellek[tur].delete(ad)
    return true
  } catch {
    bellek[tur].set(ad, deger)
    return false
  }
}

export function sil(ad: string, tur: DepoTuru = 'kalici'): void {
  bellek[tur].delete(ad)
  try {
    depo(tur).removeItem(ad)
  } catch {
    // Depo yoksa silinecek bir şey de yok.
  }
}

/** Bu sekmenin son okuduğu ya da yazdığı hâl — başka sekmenin yazdığını ayırt eder. */
const sonHal = new Map<string, string | null>()

/** zustand `persist` deposu (localStorage). */
export const guvenliDepo: StateStorage = {
  getItem: (ad) => {
    const deger = oku(ad)
    sonHal.set(ad, deger)
    return deger
  },
  setItem: (ad, deger) => {
    sonHal.set(ad, deger)
    yaz(ad, deger)
  },
  removeItem: (ad) => {
    sonHal.set(ad, null)
    sil(ad)
  },
}

/**
 * Aynı kaydı BAŞKA bir sekme değiştirdiyse haber verir. Her sekme kendi
 * bellekteki listesini kaydın üstüne yazdığı için iki sekmede gezen müşterinin
 * eklediği ürün siliniyordu. iPhone arka plandaki sekmeye 'storage' olayını
 * göndermeyebilir; sekmeye dönüldüğünde de bakılır. Kayıt değişmediyse hiçbir
 * şey çağrılmaz.
 */
export function digerSekmeDegisince(ad: string, degisti: () => void): void {
  if (typeof window === 'undefined') return
  const bak = () => {
    if (oku(ad) !== (sonHal.get(ad) ?? null)) degisti()
  }
  window.addEventListener('storage', (olay) => {
    if (olay.key === ad || olay.key === null) bak()
  })
  window.addEventListener('pageshow', bak)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') bak()
  })
}
