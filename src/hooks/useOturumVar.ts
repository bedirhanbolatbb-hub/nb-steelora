'use client'

import { useSyncExternalStore } from 'react'
import { OTURUM_CEREZI_ADI } from '@/lib/auth/oturumCerezi'

/**
 * Üye oturumu açık mı — yalnız GÖRSEL karar için (hesap simgesinin hedefi,
 * altbilgideki hesap bağlantıları).
 *
 * 14 Kas 2026: vitrin önbellekten verildiği için oturum artık sunucuda
 * okunmuyor; Supabase oturum çerezinin tarayıcıdaki varlığına bakılıyor
 * (@supabase/ssr bu çerezi tarayıcıya açık yazar). Yazma yapan her uç kendi
 * doğrulamasını zaten yapıyor; burada güvenlik kararı yok.
 *
 * Sunucu ve hidrasyon çizimi false döner (önbellekteki sayfayla aynı); çerez
 * varsa hidrasyondan hemen sonra "Hesabım"a döner.
 */

// Oturum değişimi (giriş/çıkış) sayfa geçişiyle gelir; anlık abonelik gerekmez.
const abone = () => () => {}

// 19 Ara 2026: yalnız BU projenin çerezi sayılır (lib/auth/oturumCerezi):
// taşımadan önce giriş yapmış tarayıcıda eski projenin çerezi duruyordu ve
// ziyaretçi üye sanılıyordu.
export function oturumCereziVar(): boolean {
  try {
    return document.cookie.split(';').some((parca) => OTURUM_CEREZI_ADI.test(parca.split('=')[0].trim()))
  } catch {
    return false
  }
}

export function useOturumVar(): boolean {
  return useSyncExternalStore(abone, oturumCereziVar, () => false)
}
