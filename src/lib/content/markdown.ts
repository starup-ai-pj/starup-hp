/**
 * content/<種類>/<ID>.md を読む共通の部品（お知らせ・求人）
 *
 * 1 記事 = 1 ファイル。先頭の --- で囲んだところ（frontmatter）に題・日付などを書き、その下に本文を Markdown で書く。
 * ファイル名の数字が記事の ID で、URL（/news/16 など）になる。書き方は docs/content/README.md。
 */

import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'

export interface MarkdownEntry {
  /** ファイル名の数字（URL になる） */
  id: string
  /** frontmatter */
  data: Record<string, unknown>
  /** 本文（Markdown） */
  body: string
}

function contentDir(kind: string): string {
  return path.join(process.cwd(), 'content', kind)
}

/** content/<kind>/ の記事を全部読む。並び順はファイル名順 */
export function readEntries(kind: string): MarkdownEntry[] {
  const dir = contentDir(kind)
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d+\.md$/.test(f))
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, f), 'utf8'))
      return { id: f.replace(/\.md$/, ''), data, body: content.trim() }
    })
}

/** 1 記事を読む。無ければ null */
export function readEntry(kind: string, id: string): MarkdownEntry | null {
  if (!/^\d+$/.test(id)) return null
  return readEntries(kind).find((e) => e.id === id) ?? null
}

/** frontmatter の値を文字列にする（YAML が日付を Date に読むので、YYYY-MM-DD に戻す） */
export function str(v: unknown): string {
  if (v == null) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return String(v).trim()
}

/** frontmatter の値を文字列の配列にする（1 つだけ書かれていても配列にする） */
export function list(v: unknown): string[] {
  if (v == null || v === '') return []
  return (Array.isArray(v) ? v : [v]).map((x) => str(x)).filter(Boolean)
}

/** frontmatter の order（任意）を数にする。書いていなければ null */
export function order(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(v)
  return v == null || v === '' || Number.isNaN(n) ? null : n
}

/**
 * 一覧の並び順。order を書いたものが先（小さい順）、書いていないものはその後に日付の新しい順。
 * Notion で使っていた並び（Order 優先・未設定は Date 降順）と同じ。
 */
export function byOrderThenDateDesc<T extends { date: string; order: number | null }>(a: T, b: T): number {
  const oa = a.order ?? Number.POSITIVE_INFINITY
  const ob = b.order ?? Number.POSITIVE_INFINITY
  if (oa !== ob) return oa - ob
  return b.date.localeCompare(a.date)
}
