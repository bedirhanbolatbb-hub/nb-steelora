import type { CSSProperties } from 'react'

/**
 * Vitrin kadrajı (22 Ara 2026) — kart fotoğrafını takıya yakınlaştırır, sunucu
 * ve görsel üretimi YOK: yalnız üç sayı ve CSS.
 *
 * NEDEN: katalog fotoğraflarında takı karenin ortanca %17'si (çelik küpede %7);
 * telefonda birkaç milimetre. Faz 35'in kadrajı görseli sunucuda kırpıyordu ve
 * 6 Ara'da sunucu süresi yüzünden kapatıldı (docs/vercel-ucretsiz-sinir.md).
 * Aynı kural (lib/gorsel/odakHesapla) artık fotoğraf başına bir kez, panelde
 * tarayıcıda hesaplanır ve sonuç burada saklanır.
 *
 *   site_content.vitrin_odak    {"63ef2797":[1.5,70,47], "919d1f07":null}
 *     anahtar: fotoğrafın adresindeki kimliğin ilk sekiz hanesi (ürün değil:
 *     ilk fotoğraf değişirse eski değer kendiliğinden devre dışı kalır)
 *     değer: [ölçek, dikey %, yatay %]; null = bu fotoğrafta kapalı
 *   site_content.vitrin_kadraj  'kapali' ise hiçbir kartta uygulanmaz
 *
 * Panel karşılığı: Kürasyon → Vitrin kadrajı (genel anahtar, eksikleri hesapla)
 * ve ürün sayfasındaki "Vitrin kadrajı" kartı.
 */
export type Odak = readonly [olcek: number, dikey: number, yatay: number]

export const ODAK_ANAHTARI = 'vitrin_odak'
export const KADRAJ_ANAHTARI = 'vitrin_kadraj'

/** Yakınlaştırma sınırı: üstünde 1200 px'lik kaynak telefonda bulanıklaşır. */
export const EN_COK_OLCEK = 2.4

/** Fotoğrafın kimliği: Trendyol adresindeki UUID'nin ilk sekiz hanesi; başka kaynakta null. */
export const gorselKimligi = (url: string | null | undefined): string | null =>
  url?.match(/\/([0-9a-f]{8})-[0-9a-f]{4}-/)?.[1] ?? null

export function odakGecerliMi(o: unknown): o is Odak {
  if (!Array.isArray(o) || o.length !== 3 || !o.every((n) => typeof n === 'number' && Number.isFinite(n))) return false
  const [olcek, dikey, yatay] = o as number[]
  return olcek >= 1 && olcek <= EN_COK_OLCEK && dikey >= 0 && dikey <= 100 && yatay >= 0 && yatay <= 100
}

/** Kayıtlı değerler; bozuk satır yok sayılır. */
export function odakHaritasi(deger: string | null | undefined): Record<string, Odak | null> {
  try {
    const ham = JSON.parse(deger || '{}') as Record<string, unknown>
    return Object.fromEntries(
      Object.entries(ham).filter(([k, o]) => /^[0-9a-f]{8}$/.test(k) && (o === null || odakGecerliMi(o)))
    ) as Record<string, Odak | null>
  } catch {
    return {}
  }
}

/*
 * Her sayfada yalnız bir metin taşınır (411 fotoğrafta ~3 KB): altı haneli kimlik
 * + üç tek haneli değer. Ölçek 0,04'lük, konum %2,9'luk adımlara yuvarlanır;
 * kartta bir pikselin altında kalan fark.
 */
const HANE = 6
const kod = (deger: number, enCok: number) =>
  Math.max(0, Math.min(35, Math.round((deger / enCok) * 35))).toString(36)

export function odakPaketle(icerik: Record<string, string>): string {
  if ((icerik[KADRAJ_ANAHTARI] ?? '').trim() === 'kapali') return ''
  return Object.entries(odakHaritasi(icerik[ODAK_ANAHTARI]))
    .flatMap(([k, o]) => {
      // Ortadaki ve büyütülmeyen fotoğraf zaten böyle görünüyor.
      if (!o || (o[0] < 1.02 && Math.abs(o[1] - 50) < 3)) return []
      return k.slice(0, HANE) + kod(o[0] - 1, EN_COK_OLCEK - 1) + kod(o[1], 100) + kod(o[2], 100)
    })
    .join('')
}

export function odakAc(paket: string): Map<string, Odak> {
  const harita = new Map<string, Odak>()
  const boy = HANE + 3
  const coz = (i: number, enCok: number) => (parseInt(paket[i], 36) / 35) * enCok
  for (let i = 0; i + boy <= paket.length; i += boy) {
    harita.set(paket.slice(i, i + HANE), [
      1 + coz(i + HANE, EN_COK_OLCEK - 1),
      coz(i + HANE + 1, 100),
      coz(i + HANE + 2, 100),
    ])
  }
  return harita
}

export const odakBul = (harita: ReadonlyMap<string, Odak>, url: string | null | undefined): Odak | null =>
  harita.get(gorselKimligi(url)?.slice(0, HANE) ?? '') ?? null

/** Kare kutuda (kategori kapağı) yükseklik dar: 4:5 için bulunan ölçek takıyı kesmesin. */
export const kareOdagi = (o: Odak | null): Odak | null => (o ? [Math.max(1, o[0] * 0.8), o[1], o[2]] : null)

const yuvarla = (n: number) => Math.round(n * 100) / 100

/** `object-cover` bir görselin stili. Ölçek `transform`da: karttaki hover büyütmesi (`scale`) ayrı özellik. */
export function odakStili(o: Odak | null | undefined): CSSProperties | undefined {
  if (!o) return undefined
  return {
    objectPosition: `50% ${yuvarla(o[1])}%`,
    ...(o[0] > 1.01
      ? { transform: `scale(${yuvarla(o[0])})`, transformOrigin: `${yuvarla(o[2])}% ${yuvarla(o[1])}%` }
      : {}),
  }
}

/**
 * Yakınlaşan fotoğraf daha geniş indirilmeli ki net kalsın. Ölçeğin tamamı
 * istenmez: 1,25 kata kadar telefonun yoğunluğu zaten karşılıyor.
 */
export const odakGenisligi = (o: Odak | null | undefined): number => (o && o[0] > 1.25 ? 1 + (o[0] - 1) * 0.6 : 1)
