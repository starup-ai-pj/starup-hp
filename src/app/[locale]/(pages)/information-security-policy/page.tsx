import { pageMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import InformationSecurityPolicySection from '@/components/sections/information-security-policy/InformationSecurityPolicySection'

interface InformationSecurityPolicyPageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: InformationSecurityPolicyPageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'metadata.pages.informationSecurityPolicy' })
  return pageMetadata({ locale, path: '/information-security-policy', title: t('title'), description: t('description') })
}

export default async function InformationSecurityPolicyPage({ params }: InformationSecurityPolicyPageProps) {
  const { locale } = await params
  setRequestLocale(locale)

  return (
    <div className="min-h-screen">
      <Header />
      <InformationSecurityPolicySection locale={locale} />
      <Footer />
    </div>
  )
}
