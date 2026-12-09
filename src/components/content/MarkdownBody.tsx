/**
 * お知らせ・求人の本文（Markdown）を表示する。
 * 見た目は、以前の Notion の本文（NotionBlockRenderer）にそろえている。
 */

import path from 'path'
import Image from 'next/image'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkBreaks from 'remark-breaks'
import sharp from 'sharp'

type Size = { width: number; height: number }

/** 本文の画像（public/ の中）の縦横の大きさを読む。next/image に本当の比率を渡すため */
async function readImageSizes(body: string): Promise<Map<string, Size>> {
  const sizes = new Map<string, Size>()
  const srcs = [...body.matchAll(/!\[[^\]]*\]\((\/[^)\s]+)\)/g)].map((m) => m[1])
  await Promise.all(
    srcs.map(async (src) => {
      try {
        const meta = await sharp(path.join(process.cwd(), 'public', decodeURI(src))).metadata()
        if (meta.width && meta.height) sizes.set(src, { width: meta.width, height: meta.height })
      } catch {
        // 読めなければ既定の大きさで出す（下の FALLBACK）
      }
    })
  )
  return sizes
}

const FALLBACK: Size = { width: 1200, height: 800 }

function components(sizes: Map<string, Size>): Components {
  return {
    h1: ({ children }) => <h1 className="text-4xl font-bold text-gray-900 mt-12 mb-2 leading-tight">{children}</h1>,
    h2: ({ children }) => <h2 className="text-3xl font-bold text-gray-900 mt-10 mb-2 leading-snug">{children}</h2>,
    h3: ({ children }) => <h3 className="text-2xl font-semibold text-gray-900 mt-8 mb-2 leading-normal">{children}</h3>,
    p: ({ children }) => <p className="mb-4 text-[#373530] leading-[1.75] text-base">{children}</p>,
    strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
    a: ({ href, children }) => (
      <a
        href={href}
        className="text-blue-600 hover:text-blue-700 underline decoration-blue-300 underline-offset-2 transition-colors"
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    ),
    ul: ({ children }) => <ul className="list-disc ml-6 mb-4 marker:text-[#37353080]">{children}</ul>,
    ol: ({ children }) => <ol className="list-decimal ml-6 mb-4 marker:text-[#37353080]">{children}</ol>,
    li: ({ children }) => <li className="mb-1 text-[#373530] leading-[1.75]">{children}</li>,
    blockquote: ({ children }) => (
      <blockquote className="border-l-4 border-gray-900 pl-6 py-1 my-4 text-gray-700 text-base italic">{children}</blockquote>
    ),
    hr: () => <hr className="my-10 border-t border-gray-200" />,
    img: ({ src, alt }) => {
      if (typeof src !== 'string') return null
      const size = sizes.get(src) ?? FALLBACK
      return (
        <Image
          src={src}
          alt={alt || ''}
          width={size.width}
          height={size.height}
          // 本文の幅（PC は最大 1500px の 8/12 ≒ 1000px、スマホは画面幅）
          sizes="(max-width: 1024px) 100vw, 1000px"
          // 横長の写真は本文の幅まで。縦長の写真は高さ 480px までにして、本文の幅いっぱいに広がらないようにする
          className="block mx-auto my-6 w-auto max-w-full h-auto max-h-[480px] rounded-sm shadow-sm"
        />
      )
    },
  }
}

interface MarkdownBodyProps {
  body: string
  className?: string
}

export default async function MarkdownBody({ body, className = '' }: MarkdownBodyProps) {
  const sizes = await readImageSizes(body)
  return (
    <div className={`max-w-full ${className}`}>
      {/* 改行はそのまま改行として出す（remark-breaks）。Notion と同じ書き心地にするため */}
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} components={components(sizes)}>
        {body}
      </ReactMarkdown>
    </div>
  )
}
