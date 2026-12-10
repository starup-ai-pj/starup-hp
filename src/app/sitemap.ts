import type { MetadataRoute } from 'next'
import { getAllRecruitsForList } from '@/lib/recruit'
import { getAllNewsForList } from '@/lib/news'
import { memberAssets } from '@/data/members'

import { SITE_URL } from '@/lib/seo'

type RouteMeta = Omit<MetadataRoute.Sitemap[number], 'url' | 'alternates'>

/** 1 パスにつき ja(プレフィックスなし) と en(/en) の 2 エントリを hreflang 付きで生成する */
function localizedEntries(path: string, meta: RouteMeta): MetadataRoute.Sitemap {
  const jaUrl = `${SITE_URL}${path === '/' ? '/' : path}`
  const enUrl = `${SITE_URL}/en${path === '/' ? '' : path}`
  const languages = { ja: jaUrl, en: enUrl, 'x-default': jaUrl }
  return [
    { url: jaUrl, alternates: { languages }, ...meta },
    { url: enUrl, alternates: { languages }, ...meta },
  ]
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 固定ページ・メンバーは本当の更新日が分からないので lastModified を出さない。
  // ビルドした日時を入れると、毎回「全部更新された」と伝わり、Google に信用されなくなる。
  const staticPaths: { path: string; meta: RouteMeta }[] = [
    { path: '/', meta: { changeFrequency: 'weekly', priority: 1.0 } },
    { path: '/about', meta: { changeFrequency: 'monthly', priority: 0.8 } },
    { path: '/service', meta: { changeFrequency: 'monthly', priority: 0.8 } },
    { path: '/member', meta: { changeFrequency: 'monthly', priority: 0.7 } },
    { path: '/news', meta: { changeFrequency: 'weekly', priority: 0.7 } },
    { path: '/contact', meta: { changeFrequency: 'yearly', priority: 0.5 } },
    { path: '/recruit', meta: { changeFrequency: 'weekly', priority: 0.9 } },
    { path: '/recruit/jobs', meta: { changeFrequency: 'weekly', priority: 0.9 } },
    { path: '/recruit/culture', meta: { changeFrequency: 'monthly', priority: 0.7 } },
    { path: '/recruitment-disclosure', meta: { changeFrequency: 'yearly', priority: 0.3 } },
    { path: '/information-security-policy', meta: { changeFrequency: 'yearly', priority: 0.3 } },
  ]

  const staticRoutes = staticPaths.flatMap(({ path, meta }) => localizedEntries(path, meta))

  const memberRoutes = memberAssets.flatMap((m) =>
    localizedEntries(`/member/${m.id}`, { changeFrequency: 'monthly', priority: 0.6 })
  )

  const [recruits, news] = await Promise.all([
    getAllRecruitsForList().catch(() => []),
    getAllNewsForList().catch(() => []),
  ])

  const recruitRoutes = recruits.flatMap((r) =>
    localizedEntries(`/recruit/${r.id}`, {
      ...(r.date ? { lastModified: new Date(r.date) } : {}),
      changeFrequency: 'weekly',
      priority: 0.8,
    })
  )

  const newsRoutes = news.flatMap((n) =>
    localizedEntries(`/news/${n.id}`, {
      ...(n.date ? { lastModified: new Date(n.date) } : {}),
      changeFrequency: 'monthly',
      priority: 0.6,
    })
  )

  return [...staticRoutes, ...memberRoutes, ...recruitRoutes, ...newsRoutes]
}
