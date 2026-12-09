/**
 * News データレイヤー
 * content/news/<ID>.md から読む。書き方は docs/content/README.md。
 */

import { readEntries, readEntry, str, list, order, byOrderThenDateDesc, type MarkdownEntry } from '@/lib/content/markdown'
import { NewsPost, NewsListItem } from './types'

export type { NewsPost, NewsListItem } from './types'

const DEFAULT_IMAGE = '/images/news/news-detail.webp'

function toPost(e: MarkdownEntry): NewsPost {
  return {
    id: e.id,
    title: str(e.data.title),
    date: str(e.data.date),
    tags: list(e.data.tags),
    summary: str(e.data.summary),
    thumbnail: str(e.data.thumbnail) || DEFAULT_IMAGE,
    order: order(e.data.order),
    body: e.body,
  }
}

function toListItem(e: MarkdownEntry): NewsListItem {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { body, ...item } = toPost(e)
  return item
}

/** ニュース一覧を取得（order 優先、その後は日付の新しい順） */
export async function getAllNewsForList(): Promise<NewsListItem[]> {
  return readEntries('news').map(toListItem).sort(byOrderThenDateDesc)
}

/** IDでニュース記事を取得（見つからなければ null） */
export async function getNewsPostById(id: string): Promise<NewsPost | null> {
  const e = readEntry('news', id)
  return e ? toPost(e) : null
}

/** 全記事の ID（詳細ページをビルド時に作るため） */
export function getAllNewsIds(): string[] {
  return readEntries('news').map((e) => e.id)
}

/** 最新のニュースを指定件数取得 */
export async function getLatestNews(limit: number = 3): Promise<NewsListItem[]> {
  const allNews = await getAllNewsForList()
  return allNews.slice(0, limit)
}
