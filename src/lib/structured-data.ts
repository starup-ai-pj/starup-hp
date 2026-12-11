/**
 * 構造化データ（JSON-LD）。検索エンジンや AI が、会社・記事・人を機械で読める形で知るためのもの。
 * 値はサイトに出している情報だけを使う（根拠の無い数字や評価は入れない）。
 */
import { SITE_URL, SITE_NAME, localizedPath } from '@/lib/seo'
import { companySNS } from '@/data/company'

export const ORGANIZATION_ID = `${SITE_URL}/#organization`
const WEBSITE_ID = `${SITE_URL}/#website`
const LOGO_URL = `${SITE_URL}/images/logo.png`

const abs = (path: string) => (path.startsWith('http') ? path : `${SITE_URL}${path}`)

type Json = Record<string, unknown>

/** 会社（トップに置く）。会社概要ページと同じ内容 */
export function organizationLd(locale: string): Json {
  const ja = locale === 'ja'
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: ja ? '株式会社STAR UP' : 'STAR UP, Inc.',
    alternateName: ['STAR UP', 'STARUP', ja ? 'STAR UP, Inc.' : '株式会社STAR UP'],
    url: SITE_URL,
    logo: { '@type': 'ImageObject', url: LOGO_URL },
    description: ja
      ? '産業と文化の構造を再構築する。AIを活用した共同開発・新規事業開発、AIプロダクトの開発、製造業向けAI SaaS「ARCHAIVE」、人材紹介を行う京都のスタートアップ。'
      : 'Redesigning the structures of industry and culture. A Kyoto-based startup working on AI joint development, AI products, ARCHAIVE (AI SaaS for manufacturing), and talent placement.',
    foundingDate: '2023-11-30',
    address: {
      '@type': 'PostalAddress',
      streetAddress: ja ? '甲斐守町97 西陣産業創造會舘' : '97 Kaikamori-cho, Nishijin Industrial Creation Hall',
      addressLocality: ja ? '京都市上京区' : 'Kamigyo-ku, Kyoto',
      addressRegion: ja ? '京都府' : 'Kyoto',
      addressCountry: 'JP',
    },
    sameAs: [companySNS.twitter, companySNS.note, companySNS.linkedin],
    subOrganization: { '@type': 'Organization', name: 'SPIN UX inc.', address: { '@type': 'PostalAddress', addressCountry: 'CA' } },
    brand: [
      { '@type': 'Brand', name: 'ARCHAIVE', url: 'https://archaive.net' },
      { '@type': 'Brand', name: 'EdgeVision' },
    ],
  }
}

export function websiteLd(locale: string): Json {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: SITE_URL,
    name: SITE_NAME,
    inLanguage: locale === 'ja' ? 'ja-JP' : 'en-US',
    publisher: { '@id': ORGANIZATION_ID },
  }
}

/** パンくず。items は日本語版のパス（ロケールはここで付ける）。最後の 1 件は今のページ */
export function breadcrumbLd(locale: string, items: { name: string; path: string }[]): Json {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: abs(localizedPath(locale, item.path)),
    })),
  }
}

export function newsArticleLd(
  locale: string,
  post: { id: string; title: string; date: string; summary: string; thumbnail: string }
): Json {
  const url = abs(localizedPath(locale, `/news/${post.id}`))
  return {
    '@type': 'NewsArticle',
    '@id': `${url}#article`,
    headline: post.title,
    description: post.summary || undefined,
    datePublished: post.date,
    dateModified: post.date,
    image: [abs(post.thumbnail)],
    url,
    mainEntityOfPage: url,
    inLanguage: 'ja-JP',
    author: { '@id': ORGANIZATION_ID, '@type': 'Organization', name: '株式会社STAR UP', url: SITE_URL },
    publisher: { '@id': ORGANIZATION_ID, '@type': 'Organization', name: '株式会社STAR UP', logo: { '@type': 'ImageObject', url: LOGO_URL } },
  }
}

export function personLd(
  locale: string,
  member: { id: string; name: string; position: string; description: string; image?: string }
): Json {
  const url = abs(localizedPath(locale, `/member/${member.id}`))
  return {
    '@type': 'Person',
    '@id': `${url}#person`,
    name: member.name,
    jobTitle: member.position,
    description: member.description,
    ...(member.image ? { image: abs(member.image) } : {}),
    url,
    worksFor: { '@id': ORGANIZATION_ID, '@type': 'Organization', name: '株式会社STAR UP', url: SITE_URL },
  }
}

/** 1 つの <script type="application/ld+json"> にまとめる */
export function jsonLdGraph(...nodes: Json[]): string {
  // "</script>" で閉じられないように < をエスケープする
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c')
}
