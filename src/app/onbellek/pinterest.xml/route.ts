import { beslemeYaniti } from '@/lib/besleme/yanit'

/**
 * Pinterest'in ürün beslemesi: /feed.xml?kanal=pinterest buraya yönlenir
 * (next.config.ts rewrites). Adres /feed.xml olarak kalır ki güvenlik kuralının
 * Pinterest okuyucusuna verdiği izin aynen geçerli olsun.
 */

export const revalidate = 3600

export const GET = () => beslemeYaniti('pinterest')
