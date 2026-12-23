import { rehberAkisi, type AkisYazisi } from '@/lib/blog/rss'
import { createServiceClient } from '@/lib/supabase/service'

/** Panel kaydı tazeler (lib/cache/vitrin blogTazele); değilse günde bir. */
export const revalidate = 86400

export async function GET() {
  // Okuma düşerse hata yukarı gider ve eldeki son sağlam akış verilir.
  const { data } = await createServiceClient()
    .from('blog_posts')
    .select('slug, title, excerpt, cover_image, published_at, content')
    .eq('published', true)
    .not('published_at', 'is', null)
    .order('published_at', { ascending: false })
    .throwOnError()

  return new Response(rehberAkisi((data ?? []) as AkisYazisi[]), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    },
  })
}
