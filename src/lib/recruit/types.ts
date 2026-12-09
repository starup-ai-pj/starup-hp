/**
 * Recruit 型定義
 */

/**
 * 採用情報の完全なデータ型（詳細ページで使用）
 */
export interface RecruitPost {
  /** 求人ID（content/recruit/<ID>.md のファイル名） */
  id: string
  title: string
  date: string
  category: string[]
  summary: string
  /** 本文（Markdown） */
  body: string
  jobType: string[]
  location: string
  employmentType: string[]
  salary: string
  workingHours: string
  holidays: string
  benefits: string
  thumbnail: string
  /** 一覧の並び順（任意。小さいほど上） */
  order: number | null
}

/**
 * 採用情報一覧表示用のデータ型
 * 本文と詳細ページ専用フィールドを含まない軽量版
 */
export type RecruitListItem = Omit<
  RecruitPost,
  'body' | 'workingHours' | 'holidays' | 'benefits'
>
