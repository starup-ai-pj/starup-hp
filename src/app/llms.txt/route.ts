/**
 * /llms.txt — AI（ChatGPT・Perplexity など）向けのサイト案内（https://llmstxt.org）。
 * 会社の説明・主なページ・事業・お知らせ・募集中の求人を Markdown で返す。
 * お知らせ・求人はビルドのときに content/ から読むので、記事を足せば自動で載る。
 */
import { getTranslations } from 'next-intl/server'
import { SITE_URL } from '@/lib/seo'
import { getAllNewsForList } from '@/lib/news'
import { getAllRecruitsForList } from '@/lib/recruit'
import { companySNS, techBlogUrl } from '@/data/company'

export const dynamic = 'force-static'

const url = (path: string) => `${SITE_URL}${path}`
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()

export async function GET() {
  const tp = await getTranslations({ locale: 'ja', namespace: 'data.company.profile' })
  const ts = await getTranslations({ locale: 'ja', namespace: 'data.services.archaive' })
  const [news, recruits] = await Promise.all([getAllNewsForList(), getAllRecruitsForList()])

  const newsByDate = [...news].sort((a, b) => b.date.localeCompare(a.date))
  const businessLines = [0, 1, 2, 3].map((i) => tp(`business.lines.${i}`))

  const lines = [
    '# 株式会社STAR UP（STARUP）',
    '',
    '> 「産業と文化の構造を再構築する」をミッションに、AI を使った共同開発・新規事業開発、AI プロダクトの開発、製造業向け AI SaaS「ARCHAIVE」、人材紹介を行う京都のスタートアップ。',
    '',
    `- 会社名: ${tp('company.lines.0')}（英語: STAR UP, Inc.）`,
    `- 代表者: ${tp('representative.lines.0')}`,
    `- 設立: ${tp('established.lines.0')}`,
    `- 従業員: ${tp('employees.lines.0')}`,
    `- 所在地: ${tp('address.lines.0')} ${tp('address.lines.1')}`,
    `- 認証: ${tp('certification.lines.0')}`,
    `- 許認可: ${tp('license.lines.0')}（${tp('license.lines.1')}）`,
    '',
    '## 事業',
    '',
    ...businessLines.map((l) => `- ${l}`),
    '',
    '## プロダクト・グループ会社',
    '',
    `- [ARCHAIVE](https://archaive.net): ${ts('subtitle')}。${oneLine(ts('description'))}`,
    `- EdgeVision: 完全オフラインで動く、製造現場向けの AI 異常検知プラットフォーム（[お知らせ](${url('/news/15')})）`,
    `- SPIN UX inc.: カナダの現地子会社（[お知らせ](${url('/news/10')})）`,
    '',
    '## 主なページ',
    '',
    `- [トップ](${url('/')}): ミッション・ビジョン・事業の概要`,
    `- [会社概要](${url('/about')}): ビジョン・会社情報・沿革`,
    `- [サービス](${url('/service')}): ARCHAIVE の機能と対象業界`,
    `- [メンバー](${url('/member')}): メンバーと顧問の経歴・インタビュー`,
    `- [お知らせ](${url('/news')}): プレスリリース・メディア掲載・受賞・出展`,
    `- [採用情報](${url('/recruit')}): 代表メッセージ・カルチャー・募集職種・選考の流れ`,
    `- [お問い合わせ](${url('/contact')})`,
    `- [情報セキュリティ基本方針](${url('/information-security-policy')})`,
    `- [Tech Blog](${techBlogUrl}): エンジニアチームの技術ブログ`,
    `- 英語版: ${url('/en')}`,
    '',
    '## お知らせ',
    '',
    ...newsByDate.map((n) => `- [${n.title}](${url(`/news/${n.id}`)}) (${n.date}): ${oneLine(n.summary)}`),
    '',
    '## 募集中の求人',
    '',
    ...recruits.map((r) => {
      const meta = [r.jobType.join('・'), r.location, (r.employmentType || []).join('・')].filter(Boolean).join(' / ')
      return `- [${r.title}](${url(`/recruit/${r.id}`)})${meta ? `（${meta}）` : ''}: ${oneLine(r.summary)}`
    }),
    '',
    '## Optional',
    '',
    `- [X](${companySNS.twitter})`,
    `- [note](${companySNS.note})`,
    `- [LinkedIn](${companySNS.linkedin})`,
    '',
  ]

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
