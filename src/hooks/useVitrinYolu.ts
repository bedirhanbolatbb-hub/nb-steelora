import { usePathname } from 'next/navigation'

/**
 * Adres çubuğundaki yol. Süzgeçsiz listeler önbellekteki ikizinden verilir
 * (/onbellek/…, next.config.ts rewrites): usePathname sunucuda o iç yolu,
 * tarayıcıda gerçek yolu görür. Ön ek atılmazsa iki çizim ayrışır; WhatsApp
 * balonu telefonda kategori sayfasındaki kartların üstünde kalırdı.
 */
export const useVitrinYolu = (): string => (usePathname() ?? '').replace(/^\/onbellek(?=\/)/, '')
