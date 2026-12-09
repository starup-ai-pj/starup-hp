# starup-hp

株式会社STAR UP コーポレートサイト（[starup01.jp](https://www.starup01.jp/)）のソースコード。

会社紹介・メンバー・サービス・採用・お知らせを掲載する Next.js 製の企業サイト。
お知らせ（News）と採用情報（Recruit）は Notion をヘッドレス CMS として運用し、
非エンジニアでも Notion 上で記事を追加・編集できる。

## 技術スタック

| 領域 | 採用技術 |
|---|---|
| フレームワーク | Next.js 15（App Router, Turbopack） |
| 言語 / UI | TypeScript 5 / React 19 |
| スタイル | Tailwind CSS v4 |
| アニメーション | GSAP（ScrollTrigger）、three.js（3D演出） |
| CMS / データ | Markdown（お知らせ・求人・インタビュー。`content/`）、静的データ（`src/data`）。フォームの登録先だけ Notion API |
| 通知 | Slack（お問い合わせ受信時） |

## セットアップ

前提: Node.js 20 以上。

```bash
npm install
cp .env.local.example .env.local   # 値を埋める（下記参照）
npm run dev                         # http://localhost:3000
```

### 環境変数（`.env.local`）

Notion はフォームの登録先にだけ使う。Notion で作成した Integration を、登録先のデータベースに接続（Connections に追加）しておく必要がある。

| 変数 | 用途 |
|---|---|
| `NOTION_API_KEY` | Notion Integration トークン（フォームの登録で使用） |
| `NOTION_DATA_SOURCE_ID` | お問い合わせフォームの登録先（`/api/contact`） |
| `NOTION_RECRUIT_DATA_SOURCE_ID` | 採用応募フォームの登録先（`/api/recruit`） |
| `SLACK_BOT_TOKEN` | お問い合わせ受信を Slack 通知する Bot トークン |
| `SLACK_CHANNEL_ID` | 通知先 Slack チャンネル ID |
| `NEXT_PUBLIC_SITE_URL` | 絶対 URL 生成（OGP 画像・Slack 通知アイコン等） |

## スクリプト

```bash
npm run dev     # 開発サーバー（0.0.0.0 で待受）
npm run build   # 本番ビルド（Turbopack）
npm run start   # ビルド成果物を起動
npm run lint    # ESLint
```

## ディレクトリ構成

```
src/
  app/                     # App Router（ルーティング・各ページ・メタデータ）
    api/contact/           #   お問い合わせ送信 → Notion 登録 + Slack 通知
    api/recruit/           #   採用応募送信 → Notion 登録
  components/
    layout/                # アプリ外枠（Header / Footer / PageTransition / CustomCursor）
    ui/                    # 汎用プリミティブ（Breadcrumb / Select / TransitionLink / TypingText / ShareButtons）
    content/               # お知らせ・求人の本文（Markdown）の表示（MarkdownBody）
    animation/             # 重めの 3D 演出（interactive-blackhole）
    sections/              # 画面単位のセクション
      common/              #   複数ページ共有（ContactSection / JoinUsSection）
      home/ about/ member/ news/ service/
      recruit/             #   landing / jobs / apply / detail / culture（URL構造をミラー）
  data/                    # 静的コンテンツ（members / services / company / history / culture）
  lib/
    content/               # content/<種類>/*.md を読む共通部品・日付の表示
    news/  recruit/        # content/news・content/recruit のデータ層（index + types）
    interview/             # content/interview/*.md のパース
content/news/              # お知らせ（Markdown。1 記事 1 ファイル。書き方は docs/content/README.md）
content/recruit/           # 求人（同上）
content/interview/         # メンバーインタビュー本文（Markdown）
public/                    # 画像・フォント・iframe 演出 HTML・規程 PDF
```

## ページ一覧

| ルート | 内容 |
|---|---|
| `/` | トップ |
| `/about` | 会社紹介・沿革・会社情報 |
| `/service` | サービス（ARCHAIVE） |
| `/member`, `/member/[id]` | メンバー一覧・詳細（インタビュー付き） |
| `/news`, `/news/[slug]` | お知らせ一覧・詳細（Notion） |
| `/recruit` | 採用トップ |
| `/recruit/jobs` | 募集職種一覧（Notion） |
| `/recruit/[slug]` | 募集職種詳細（Notion） |
| `/recruit/culture` | カルチャー |
| `/recruit/apply` | 応募フォーム |
| `/contact` | お問い合わせフォーム |
| `/information-security-policy` | 情報セキュリティ方針 |
| `/recruitment-disclosure` | 有料職業紹介事業 情報公開 |

## コンテンツの編集

- **お知らせ / 採用情報** … `content/news/<番号>.md`・`content/recruit/<番号>.md` を足す・直して PR を出す。main に入るとサイトに出る。書き方は [docs/content/README.md](docs/content/README.md)。
- **メンバーインタビュー** … `content/interview/<member-id>.md` を追加・編集。`src/data/members.ts` の `id` と一致させると、メンバー詳細にインタビューが表示される。
- **メンバー / サービス / 会社情報 / 沿革 / カルチャー** … `src/data/` 配下の各ファイルを編集。

## デプロイ

AWS（CloudFront + Lambda）へ移している最中（#80）。構成と手順は `docs/infra/` を見ること。

- main に入ると GitHub Actions の `App Deploy` がアプリを、`infra/` が変わると `Infra Deploy` がインフラ（AWS CDK）を出す
- お知らせ・採用はリクエストのたびに Notion から取る。ビルドには Notion の環境変数は要らない（本番の値は SSM `/starup-hp/prod/*` から Lambda に渡る）
- 切り替えが終わるまでは、`starup01.jp` は Vercel が返している（Vercel への手動デプロイは `.claude/skills/deploy`）
