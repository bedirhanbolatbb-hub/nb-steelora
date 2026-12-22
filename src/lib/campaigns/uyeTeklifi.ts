import type { UyelikTesviki } from './uyelikTesviki'

/**
 * Misafire "üye olursanız bu sepette ne ödersiniz" satırının koşulu
 * (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSUR: her ürün kartı "Üyelere ilk siparişte %25" diyor, ama
 * müşterinin karar verdiği yer olan sepet çekmecesinde indirimin tek sözü
 * geçmiyordu; ₺1.350–2.000'lik sepetler ₺337–500'lük farkı görmeden
 * bırakılıyordu. Tutar sunucudan gelir (sepet özeti `uyeTeklifi`); oran ve
 * tarih kampanyanın kendisinden. Tarih aralığı indirim duyurusunun parçasıdır.
 */
export function uyeIndirimiKosulu(t: UyelikTesviki): string {
  const oran = t.tip === 'fixed' ? `₺${t.oran}` : `%${t.oran}`
  return [t.ilkSiparis ? `İlk siparişe ${oran}` : `Üyelere ${oran}`, t.tarih].filter(Boolean).join(' · ')
}
