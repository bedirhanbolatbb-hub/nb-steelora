/**
 * Slaytın gösterileceği günler (22 Ara 2026; panel → Kürasyon). Yılbaşı slaytı
 * elle kaldırılmazsa bütün ocak ana sayfanın ilk ekranında kalıyordu.
 *
 * Günler İstanbul takvimiyle YYYY-AA-GG; boş uç sınırsız, son gün dâhildir.
 */
export type SlaytGunleri = { baslangic?: string | null; bitis?: string | null }

export const istanbulBugun = (an: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(an)

export type SlaytDurumu = 'gosteriliyor' | 'baslamadi' | 'bitti'

export function slaytDurumu(s: SlaytGunleri, bugun: string = istanbulBugun()): SlaytDurumu {
  if (s.baslangic && bugun < s.baslangic) return 'baslamadi'
  if (s.bitis && bugun > s.bitis) return 'bitti'
  return 'gosteriliyor'
}

/** Panelden gelen değer: geçerli bir gün ya da null. */
export const slaytGunuOku = (v: unknown): string | null =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null
