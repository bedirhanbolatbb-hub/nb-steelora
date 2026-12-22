/**
 * Liste sayfalarının adresteki parametreleri — tek liste. next.config.ts de
 * buradan okur: bunlardan birini taşıyan adres istek anında kurulur, taşımayan
 * önbellekten verilir (/onbellek/…). Bu yüzden içe aktarma yok.
 */
export const LISTE_PARAMETRELERI = [
  'kategori',
  'tip',
  'malzeme',
  'renk',
  'min_fiyat',
  'max_fiyat',
  'siralama',
  'sayfa',
] as const
