import type { Metadata } from 'next'
import { createServiceClient } from '@/lib/supabase/service'
import { okumaSuresi } from '@/lib/blog/kategori'
import { okunmusOlmali } from '@/lib/panel/veri'
import BlogClient, { type YaziSatiri } from './BlogClient'

export const metadata: Metadata = { title: 'Blog' }
export const dynamic = 'force-dynamic'

export default async function PanelBlogPage() {
  const supabase = createServiceClient()

  const sonuc = await supabase
    .from('blog_posts')
    .select('id, title, slug, excerpt, content, cover_image, published, published_at, meta_title, meta_description')
    .order('published_at', { ascending: false })
  okunmusOlmali(sonuc)
  const { data } = sonuc

  const yazilar: YaziSatiri[] = (data || []).map((p: any) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt ?? '',
    content: p.content ?? '',
    coverImage: p.cover_image ?? '',
    published: Boolean(p.published),
    publishedAt: p.published_at,
    readTime: okumaSuresi(p.content),
    metaTitle: p.meta_title ?? '',
    metaDescription: p.meta_description ?? '',
  }))

  return <BlogClient yazilar={yazilar} />
}
