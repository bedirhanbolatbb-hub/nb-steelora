import { beslemeYaniti } from '@/lib/besleme/yanit'

/**
 * Google Merchant Center ürün beslemesi (Faz 18; 3. tur 22 Ara 2026). İçerik ve
 * hata kuralı lib/besleme/yanit.ts'te. Pinterest aynı adresi `?kanal=pinterest`
 * ile okur (onbellek/pinterest.xml).
 */

export const revalidate = 3600

export const GET = () => beslemeYaniti('google')
