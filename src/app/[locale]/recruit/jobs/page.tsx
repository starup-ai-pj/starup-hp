import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { pageMetadata } from '@/lib/seo'
import JobListSection from '@/components/sections/recruit/jobs/JobListSection'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import { getAllRecruitsForList } from '@/lib/recruit'

interface RecruitJobsPageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: RecruitJobsPageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'sections.recruit.jobs.metadata' })

  return {
    ...pageMetadata({
      locale,
      path: '/recruit/jobs',
      title: t('title'),
      description: t('description'),
      ogDescription: t('ogDescription'),
      image: '/images/recruit/jobs.jpg',
      keywords: t('keywords').split(','),
    }),
  }
}

export default async function RecruitJobsPage({ params }: RecruitJobsPageProps) {
  const { locale } = await params
  setRequestLocale(locale)

  const recruits = await getAllRecruitsForList()

  return (
    <div className="min-h-screen">
      <Header />
      <JobListSection recruits={recruits} />
      <Footer />
    </div>
  )
}
