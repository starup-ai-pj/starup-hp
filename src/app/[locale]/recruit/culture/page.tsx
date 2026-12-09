import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { pageMetadata } from '@/lib/seo'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import CultureSection from '@/components/sections/recruit/culture/CultureSection'

interface RecruitCulturePageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: RecruitCulturePageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'sections.recruit.culture.metadata' })

  return {
    ...pageMetadata({
      locale,
      path: '/recruit/culture',
      title: t('title'),
      description: t('description'),
      ogDescription: t('ogDescription'),
      image: '/images/recruit/office.jpg',
      keywords: t('keywords').split(','),
    }),
  }
}

export default async function RecruitCulturePage({ params }: RecruitCulturePageProps) {
  const { locale } = await params
  setRequestLocale(locale)

  return (
    <div className="min-h-screen">
      <Header />
      <CultureSection locale={locale} />
      <Footer />
    </div>
  )
}
