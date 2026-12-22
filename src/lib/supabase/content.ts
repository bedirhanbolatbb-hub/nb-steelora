import { cache } from 'react'
import { createServiceClient } from '@/lib/supabase/service'

export const getSiteContent = cache(async (): Promise<Record<string, string>> => {
  const supabase = createServiceClient()
  const { data, error } = await supabase.from('site_content').select('key, value')
  if (error) throw new Error(`site_content okunamadı: ${error.message}`)
  return Object.fromEntries(data?.map((r) => [r.key, r.value]) || [])
})
