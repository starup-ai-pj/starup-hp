/** 構造化データ（JSON-LD）を出す。中身は src/lib/structured-data.ts の jsonLdGraph() で作る */
export default function JsonLd({ json }: { json: string }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}
