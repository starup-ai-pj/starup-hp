/**
 * News 型定義
 */

/**
 * ニュース記事の完全なデータ型（詳細ページで使用）
 */
export interface NewsPost {
  /** 記事ID（content/news/<ID>.md のファイル名） */
  id: string
  /** 記事タイトル */
  title: string
  /** 公開日（YYYY-MM-DD形式） */
  date: string
  /** カテゴリタグ（複数） */
  tags: string[]
  /** 記事概要 */
  summary: string
  /** 記事本文（Markdown） */
  body: string
  /** サムネイル画像URL */
  thumbnail: string
  /** 一覧の並び順（任意。小さいほど上。書いていなければ日付の新しい順で後ろ） */
  order: number | null
}

/**
 * ニュース一覧表示用のデータ型（本文を含まない軽量版）
 */
export type NewsListItem = Omit<NewsPost, 'body'>
