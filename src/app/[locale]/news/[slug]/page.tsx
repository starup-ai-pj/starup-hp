import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { pageMetadata } from '@/lib/seo'
import { getNewsPostById, getAllNewsIds } from '@/lib/news'
import { routing } from '@/i18n/routing'
import MarkdownBody from '@/components/content/MarkdownBody'
import NewsDetailContentSection from '@/components/sections/news/NewsDetailContentSection'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'

interface NewsPostPageProps {
  params: Promise<{ locale: string; slug: string }>
}

/** 記事はリポジトリのファイルなので、ビルド時に全部作る */
export function generateStaticParams() {
  return routing.locales.flatMap((locale) => getAllNewsIds().map((slug) => ({ locale, slug })))
}

export async function generateMetadata({ params }: NewsPostPageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const post = await getNewsPostById(slug)
  if (!post) return { robots: { index: false, follow: false } }
  const t = await getTranslations({ locale, namespace: 'metadata.pages' })
  return pageMetadata({
    locale,
    path: `/news/${post.id}`,
    title: `${post.title} | ${t('newsTitleSuffix')}`,
    description: post.summary || post.title,
    image: post.thumbnail,
    type: 'article',
    publishedTime: post.date,
  })
}

export default async function NewsPostPage({ params }: NewsPostPageProps) {
  const { locale, slug } = await params
  setRequestLocale(locale)

  const post = await getNewsPostById(slug)

  if (!post) {
    notFound()
  }

  return (
    <div className="min-h-screen">
      <Header />
      <NewsDetailContentSection post={post} body={<MarkdownBody body={post.body} />} />
      <Footer />
    </div>
  )
}