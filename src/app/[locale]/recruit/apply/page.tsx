import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { pageMetadata } from '@/lib/seo'
import RecruitApplyFormSection from '@/components/sections/recruit/apply/RecruitApplyFormSection'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import { getAllRecruitsForList } from '@/lib/recruit'

interface RecruitApplyPageProps {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ position?: string }>
}

export async function generateMetadata({ params }: RecruitApplyPageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'sections.recruit.apply.metadata' })

  return {
    ...pageMetadata({
      locale,
      path: '/recruit/apply',
      title: t('title'),
      description: t('description'),
      ogDescription: t('ogDescription'),
      image: '/images/recruit/hero.jpg',
      keywords: t('keywords').split(','),
    }),
    robots: { index: false, follow: true },
  }
}

export default async function RecruitApplyPage({ params, searchParams }: RecruitApplyPageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const { position } = await searchParams
  const recruits = await getAllRecruitsForList()
  const positions = recruits.map((r) => r.title)
  return (
    <div className="min-h-screen">
      <Header />
      <RecruitApplyFormSection positions={positions} initialPosition={position} />
      <Footer />
    </div>
  )
}
