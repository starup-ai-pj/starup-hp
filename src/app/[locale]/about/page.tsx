import { pageMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import HeroSection from '@/components/sections/about/HeroSection'
import VisionSection from '@/components/sections/about/VisionSection'
import InformationSection from '@/components/sections/about/InformationSection'
import HistorySection from '@/components/sections/about/HistorySection'
import JoinUsSection from '@/components/sections/common/JoinUsSection'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import { getHistory } from '@/data/history'
import { getTranslations, setRequestLocale } from 'next-intl/server'

interface AboutPageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: AboutPageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'metadata.pages.about' })
  return pageMetadata({ locale, path: '/about', title: t('title'), description: t('description') })
}

export default async function About({ params }: AboutPageProps) {
  const { locale } = await params
  setRequestLocale(locale)

  const historyEvents = await getHistory(locale)

  return (
    <div className="relative">
      <Header />
      <HeroSection />
      <VisionSection />
      <InformationSection locale={locale} />
      <HistorySection events={historyEvents} />
      <JoinUsSection />
      <Footer />
    </div>
  );
}
