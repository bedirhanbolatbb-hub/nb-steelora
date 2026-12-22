import { oneCikarilirMi, type OneriUrunu } from './oneri'

/**
 * Hediye setleri ve parçaları (22 Ara 2026).
 *
 * KUSUR: setler parçalarının tek tek toplamından 500–730 TL ucuz; bu ne set
 * sayfasında ne parçaların sayfasında yazıyordu. Üç parçayı ayrı ayrı sepete
 * koyup bırakan müşteri, aynısının sette yarı fiyatına durduğunu bilmiyordu.
 *
 * Eşleme panelden gelir (Site Metinleri → Hediye setleri, `set_parcalari`), her
 * satır bir set: "NBSET01 = NBK105, NBB137, NBKP084". Tutarlar elle yazılmaz,
 * parçaların o anki satış fiyatından toplanır. Bir parçası bile satışta olmayan
 * setin toplamı yazılmaz: müşteri o parçayı bugün o fiyata alamaz.
 */
export function setleriOku(metin: string | null | undefined): Map<string, string[]> {
  const setler = new Map<string, string[]>()
  for (const satir of (metin ?? '').split('\n')) {
    const [set, parcalar = ''] = satir.toUpperCase().split('=')
    const kodlar = parcalar.split(/[\s,;]+/).filter(Boolean)
    if (set.trim() && kodlar.length > 1) setler.set(set.trim(), kodlar)
  }
  return setler
}

/** Kayıttan önce biçim denetimi: okunmayan ilk satır söylenir, yoksa null. */
export function setListesiHatasi(metin: string): string | null {
  const bozuk = metin.split('\n').findIndex((s) => s.trim() && setleriOku(s).size === 0)
  return bozuk < 0 ? null : `${bozuk + 1}. satır "NBSET01 = NBK105, NBB137" biçiminde olmalı`
}

const barkod = (u: OneriUrunu) => (u.trendyol_barcode ?? '').trim().toUpperCase()
const fiyat = (u: OneriUrunu) => Number(u.override_price ?? u.trendyol_price) || 0
const satista = (u: OneriUrunu) => Number(u.trendyol_stock) > 0

/** Setin satıştaki parçaları, yazılan sırayla; biri eksikse null. `hepsi` satıştaki katalogdur. */
export function setParcalari<T extends OneriUrunu>(set: OneriUrunu, hepsi: T[], setler: Map<string, string[]>): T[] | null {
  const parcalar = (setler.get(barkod(set)) ?? []).map((kod) => hepsi.find((u) => barkod(u) === kod && satista(u)))
  return parcalar.length > 0 && parcalar.every((p) => p !== undefined) ? parcalar : null
}

/** Parçanın bulunduğu, satıştaki set; birden çoksa parçalarının toplamıyla farkı en büyük olan. */
export function parcaninSeti<T extends OneriUrunu>(
  parca: OneriUrunu,
  hepsi: T[],
  setler: Map<string, string[]>
): { set: T; parcalar: T[] } | null {
  const adaylar = [...setler]
    .filter(([, kodlar]) => kodlar.includes(barkod(parca)))
    .flatMap(([kod]) => {
      const set = hepsi.find((u) => barkod(u) === kod && satista(u))
      const parcalar = set && oneCikarilirMi(set) ? setParcalari(set, hepsi, setler) : null
      return set && parcalar ? [{ set, parcalar, fark: parcalar.reduce((t, p) => t + fiyat(p), 0) - fiyat(set) }] : []
    })
    .sort((a, b) => b.fark - a.fark)
  return adaylar.length > 0 ? { set: adaylar[0].set, parcalar: adaylar[0].parcalar } : null
}
