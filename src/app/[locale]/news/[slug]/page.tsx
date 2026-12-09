import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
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