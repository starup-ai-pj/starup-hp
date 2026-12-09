import type { Metadata } from 'next'

/** 本番の URL。canonical・OGP・sitemap・robots・構造化データはすべてここから作る */
export const SITE_URL = 'https://www.starup01.jp'
export const SITE_NAME = 'STARUP'

/** SNS で共有したときに出す画像（ページに画像が無いとき） */
export const DEFAULT_OG_IMAGE = '/images/ogp.jpg'

/** 日本語はプレフィックスなし、英語は /en を付けたパスにする */
export function localizedPath(locale: string, path: string): string {
  if (locale === 'ja') return path
  return path === '/' ? '/en' : `/en${path}`
}

type PageMetadataInput = {
  locale: string
  /** 日本語版のパス（例: '/about'、トップは '/'） */
  path: string
  title: string
  description: string
  /** SNS 用の説明。無ければ description */
  ogDescription?: string
  /** SNS 用の画像。無ければサイト共通の画像 */
  image?: string
  keywords?: string[]
  type?: 'website' | 'article'
  publishedTime?: string
}

/**
 * ページごとの title・description・canonical・hreflang・OGP をまとめて作る。
 * Next は openGraph などを親から子へ丸ごと置き換えるので、ページごとに全部入れる。
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
  ogDescription,
  image,
  keywords,
  type = 'website',
  publishedTime,
}: PageMetadataInput): Metadata {
  const url = localizedPath(locale, path)
  const images = [image || DEFAULT_OG_IMAGE]
  const ogDesc = ogDescription || description

  return {
    title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: url,
      languages: {
        ja: localizedPath('ja', path),
        en: localizedPath('en', path),
        'x-default': localizedPath('ja', path),
      },
    },
    openGraph: {
      title,
      description: ogDesc,
      url,
      siteName: SITE_NAME,
      locale: locale === 'ja' ? 'ja_JP' : 'en_US',
      type,
      images,
      ...(type === 'article' && publishedTime ? { publishedTime } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: ogDesc,
      images,
      creator: '@starup01',
    },
  }
}
