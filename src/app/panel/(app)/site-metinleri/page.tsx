import type { Metadata } from 'next'
import { createServiceClient } from '@/lib/supabase/service'
import { okunmusOlmali } from '@/lib/panel/veri'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import { oncelikliVesile } from '@/lib/metin/vesile'
import { slaytDurumu } from '@/lib/home/slaytGunu'
import type { HeroSlide } from '@/lib/home/homeData'
import SiteMetinleriClient from './SiteMetinleriClient'

export const metadata: Metadata = { title: 'Site Metinleri' }
export const dynamic = 'force-dynamic'

export default async function PanelSiteMetinleriPage() {
  const supabase = createServiceClient()
  const [sonuc, slaytlar] = await Promise.all([
    supabase.from('site_content').select('key, value').order('key'),
    supabase.from('homepage_settings').select('payload').eq('section', 'hero_slides').maybeSingle(),
  ])
  okunmusOlmali(sonuc)
  // Slayt yayındayken açılış bölümünün yazıları ana sayfada görünmez (lib/home/homeData).
  const slaytYayinda = ((slaytlar.data?.payload?.slides ?? []) as HeroSlide[]).some(
    (s) => s.is_active && s.image_url && slaytDurumu(s) === 'gosteriliyor'
  )
  const { data } = sonuc

  return (
    <SiteMetinleriClient
      metinler={(data || []).map((r: any) => ({ key: r.key, value: r.value ?? '' }))}
      slaytYayinda={slaytYayinda}
      heroBaglami={{ vesile: oncelikliVesile(), kampanyaMetni: (await vitrinIndirimiGetir())?.metin ?? null }}
    />
  )
}
