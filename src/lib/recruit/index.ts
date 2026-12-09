/**
 * Recruit データレイヤー
 * content/recruit/<ID>.md から読む。書き方は docs/content/README.md。
 */

import { readEntries, readEntry, str, list, order, byOrderThenDateDesc, type MarkdownEntry } from '@/lib/content/markdown'
import { RecruitPost, RecruitListItem } from './types'

export type { RecruitPost, RecruitListItem } from './types'

const DEFAULT_IMAGE = '/images/recruit/detail/business.jpg'

/** status がこの値の求人だけをサイトに出す（「下書き」「募集終了」などは出さない） */
const STATUS_OPEN = '募集中'

function isOpen(e: MarkdownEntry): boolean {
  return str(e.data.status) === STATUS_OPEN
}

function toPost(e: MarkdownEntry): RecruitPost {
  return {
    id: e.id,
    title: str(e.data.title),
    date: str(e.data.date),
    category: list(e.data.category),
    summary: str(e.data.summary),
    jobType: list(e.data.jobType),
    location: str(e.data.location),
    employmentType: list(e.data.employmentType),
    salary: str(e.data.salary),
    workingHours: str(e.data.workingHours),
    holidays: str(e.data.holidays),
    benefits: str(e.data.benefits),
    thumbnail: str(e.data.thumbnail) || DEFAULT_IMAGE,
    order: order(e.data.order),
    body: e.body,
  }
}

function toListItem(e: MarkdownEntry): RecruitListItem {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { body, workingHours, holidays, benefits, ...item } = toPost(e)
  return item
}

/** 募集中の採用情報一覧を取得（order 優先、その後は日付の新しい順） */
export async function getAllRecruitsForList(): Promise<RecruitListItem[]> {
  return readEntries('recruit').filter(isOpen).map(toListItem).sort(byOrderThenDateDesc)
}

/** IDで採用情報を取得（募集中でない・見つからなければ null） */
export async function getRecruitPostById(id: string): Promise<RecruitPost | null> {
  const e = readEntry('recruit', id)
  return e && isOpen(e) ? toPost(e) : null
}

/** 募集中の求人の ID（詳細ページをビルド時に作るため） */
export function getAllRecruitIds(): string[] {
  return readEntries('recruit').filter(isOpen).map((e) => e.id)
}
