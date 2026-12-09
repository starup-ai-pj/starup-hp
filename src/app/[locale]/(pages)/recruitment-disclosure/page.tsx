import { pageMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import RecruitmentDisclosureSection from '@/components/sections/recruitment-disclosure/RecruitmentDisclosureSection'

interface RecruitmentDisclosurePageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: RecruitmentDisclosurePageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'metadata.pages.recruitmentDisclosure' })
  return pageMetadata({ locale, path: '/recruitment-disclosure', title: t('title'), description: t('description') })
}

export default async function RecruitmentDisclosurePage({ params }: RecruitmentDisclosurePageProps) {
  const { locale } = await params
  setRequestLocale(locale)

  return (
    <div className="min-h-screen">
      <Header />
      <RecruitmentDisclosureSection locale={locale} />
      <Footer />
    </div>
  )
}
