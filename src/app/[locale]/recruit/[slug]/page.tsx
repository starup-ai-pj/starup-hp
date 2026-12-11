import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { getRecruitPostById, getAllRecruitsForList, getAllRecruitIds } from '@/lib/recruit'
import { routing } from '@/i18n/routing'
import MarkdownBody from '@/components/content/MarkdownBody'
import RecruitDetailContentSection from '@/components/sections/recruit/detail/RecruitDetailContentSection'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import { SITE_URL, pageMetadata } from '@/lib/seo'
import { ORGANIZATION_ID, breadcrumbLd, jsonLdGraph } from '@/lib/structured-data'
import JsonLd from '@/components/seo/JsonLd'

interface RecruitPostPageProps {
  params: Promise<{ locale: string; slug: string }>
}

export async function generateMetadata({ params }: RecruitPostPageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const t = await getTranslations({ locale, namespace: 'sections.recruit.detail.metadata' })
  const post = await getRecruitPostById(slug)

  if (!post) {
    return {
      title: t('notFoundTitle'),
      robots: { index: false, follow: false },
    }
  }

  const title = `${post.title} | ${t('titleSuffix')}`
  const description =
    post.summary ||
    t('descriptionTemplate', {
      jobType: post.jobType[0] || post.title,
      location: post.location || '—',
    })
  const url = `/recruit/${post.id}`
  const image = post.thumbnail || '/images/recruit/hero.jpg'

  const keywords = [
    t('keywordPrefix'),
    post.title,
    ...post.jobType,
    ...post.category,
    post.location,
    ...(post.employmentType || []),
  ].filter(Boolean) as string[]

  // 画像は同じフォルダの opengraph-image.tsx が作る（ファイルの画像のほうが優先される）
  return pageMetadata({ locale, path: url, title, description, image, keywords, type: 'article' })
}

/** 求人はリポジトリのファイルなので、ビルド時に全部作る */
export function generateStaticParams() {
  return routing.locales.flatMap((locale) => getAllRecruitIds().map((slug) => ({ locale, slug })))
}

export default async function RecruitPostPage({ params }: RecruitPostPageProps) {
  const { locale, slug } = await params
  setRequestLocale(locale)
  const t = await getTranslations({ locale, namespace: 'sections.recruit.detail.metadata' })

  const post = await getRecruitPostById(slug)

  if (!post) {
    notFound()
  }

  const allRecruits = await getAllRecruitsForList()
  const tb = await getTranslations({ locale, namespace: 'breadcrumb' })

  const imageUrl = post.thumbnail?.startsWith('http')
    ? post.thumbnail
    : `${SITE_URL}${post.thumbnail || '/images/recruit/hero.jpg'}`

  const jobPostingLd = {
    '@type': 'JobPosting',
    title: post.title,
    description: [post.summary, post.benefits, post.workingHours && `${t('workingHoursLabel')}: ${post.workingHours}`, post.holidays && `${t('holidaysLabel')}: ${post.holidays}`]
      .filter(Boolean)
      .join('\n\n'),
    datePosted: post.date,
    employmentType: post.employmentType,
    hiringOrganization: {
      '@id': ORGANIZATION_ID,
      '@type': 'Organization',
      name: '株式会社STAR UP',
      sameAs: SITE_URL,
      logo: `${SITE_URL}/images/logo.png`,
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: post.location || t('locationFallback'),
        addressCountry: 'JP',
      },
    },
    ...(post.salary && { baseSalary: post.salary }),
    ...(post.jobType.length > 0 && { occupationalCategory: post.jobType.join(', ') }),
    image: imageUrl,
    url: `${SITE_URL}/recruit/${post.id}`,
    identifier: {
      '@type': 'PropertyValue',
      name: 'STARUP',
      value: post.id,
    },
  }

  return (
    <div className="min-h-screen">
      <JsonLd
        json={jsonLdGraph(
          jobPostingLd,
          breadcrumbLd(locale, [
            { name: tb('home'), path: '/' },
            { name: tb('recruit'), path: '/recruit' },
            { name: tb('jobs'), path: '/recruit/jobs' },
            { name: post.title, path: `/recruit/${post.id}` },
          ])
        )}
      />
      <Header />
      <RecruitDetailContentSection post={post} allRecruits={allRecruits} body={<MarkdownBody body={post.body} />} />
      <Footer />
    </div>
  )
}
