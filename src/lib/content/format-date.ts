/**
 * 記事の日付（YYYY-MM-DD）を「2026.9.3」の形にする。
 * 以前は toLocaleDateString('ja-JP') の結果から「年」「月」を消していたため、「202693日」になっていた（#83）。
 */
export function formatDotDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!m) return date
  return `${Number(m[1])}.${Number(m[2])}.${Number(m[3])}`
}
