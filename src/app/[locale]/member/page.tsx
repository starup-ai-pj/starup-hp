import { pageMetadata } from '@/lib/seo'
import type { Metadata } from 'next'
import Header from "@/components/layout/Header"
import MemberListSection from "@/components/sections/member/MemberListSection"
import Footer from "@/components/layout/Footer"
import { getMembers } from "@/data/members"
import { getAdvisors } from "@/data/advisors"
import { getInterviewPreview, hasInterview } from "@/lib/interview"
import { getTranslations, setRequestLocale } from "next-intl/server"

interface MemberPageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: MemberPageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'metadata.pages.member' })
  return pageMetadata({ locale, path: '/member', title: t('title'), description: t('description') })
}

export default async function MemberPage({ params }: MemberPageProps) {
  const { locale } = await params
  setRequestLocale(locale)

  const memberData = await getMembers(locale)
  const members = memberData.map(m => ({
    member: m,
    preview: getInterviewPreview(m.id),
    hasInterview: hasInterview(m.id),
  }))
  const advisors = await getAdvisors(locale)
  return (
    <div className="relative">
      <Header />
      <MemberListSection members={members} advisors={advisors} />
      <Footer />
    </div>
  );
}
