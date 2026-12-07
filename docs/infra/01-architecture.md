# 01. インフラの構成（AWS）

starup-hp を Vercel から AWS へ移す（#80）。**構成は archaive-hp と同じ**にしてある。元の設計と、作ったときの記録は archaive-hp の `docs/infra/` にある（`02-architecture.md`・`04-golive-worklog.md`・`07-golive-2026-12.md`）。この文書には、starup-hp で**違うところ**を中心に書く。

- 最初にやる手作業: [02-setup.md](./02-setup.md)
- DNS を Route 53 へ移し、ドメインを向ける: [03-cutover.md](./03-cutover.md)

---

## 全体

```
            www.starup01.jp（正規）／ starup01.jp（→ www へ 301）
                              │
                    ┌─────────▼──────────┐
                    │     CloudFront     │  証明書は ACM（us-east-1）
                    └─────────┬──────────┘
        ┌──────────────┬──────┴───────┬─────────────────────┐
        ▼              ▼              ▼                     ▼
 /_next/static/*   /images/* 等    /_next/image*         それ以外（ページ・/api/*）
   S3（1年）       S3（1日）      Lambda（キャッシュ）    Lambda（キャッシュなし）
                                       │
                         Lambda（Docker / Lambda Web Adapter で node server.js）
                                       │
                               Notion API ・ Slack API

 GitHub Actions ──OIDC──▶ IAM ロール ──▶ ECR へ push ／ Lambda 更新 ／ S3 同期 ／ CloudFront のキャッシュ削除
```

| もの | 名前 |
|---|---|
| AWS アカウント | lp-hosting（`103731055161`）。archaive-hp・sendai LP・EdgeVision LP・TechBlog と同居。名前とスタックで分けている |
| リージョン | ap-northeast-1（証明書だけ us-east-1） |
| CDK スタック | `StarupHpGitHubOidcStack`・`StarupHpAppStack`・`StarupHpCertificateStack`（us-east-1。ドメインを向けてから） |
| Lambda | `starup-hp-nextjs`（x86_64・1024MB・30 秒） |
| ECR | `starup-hp`（手で作る。直近 10 個だけ残す） |
| S3 | `starup-hp-assets-103731055161` |
| SSM | `/starup-hp/prod/*` |
| アラームの通知 | SNS `starup-hp-alerts` |
| IAM ロール | `starup-hp-infra-deploy`・`starup-hp-app-deploy` |

## archaive-hp と違うところ

| | archaive-hp | starup-hp | 理由 |
|---|---|---|---|
| 正規のホスト | `archaive.net`（www → 素へ 301） | `www.starup01.jp`（素 → www へ 301） | Vercel のときと同じにして、検索の評価を動かさない |
| Route 53 のレコード | 素は A、www は CNAME | 素も www も A / AAAA（Alias） | www を CloudFront に直接向けるため |
| 証明書 | `archaive.net` ＋ `*.archaive.net` | `starup01.jp` ＋ `www.starup01.jp` | `tech.starup01.jp`（TechBlog）など別のサービスと混ぜない |
| リポジトリ | `frontend/` と `infra/` | アプリは直下、`infra/` を足しただけ | 直下のまま動くので、動かす理由がない |
| パッケージ | pnpm | npm（`package-lock.json`） | もとのまま |
| CloudFront のキャッシュ | `/_next/static` だけ | ほかに `/_next/image`・`/api/notion-image/*`・`public/` の画像など | 画像が多い（`public/` が 34MB）。毎回 Lambda で変換・転送しない |
| GitHub の OIDC | ID 入りの sub（`repo:starup-ai-pj@…/archaive-hp@…`） | 既定の sub（`repo:starup-ai-pj/starup-hp`） | リポジトリの設定が違う（`gh api repos/starup-ai-pj/starup-hp/actions/oidc/customization/sub`） |
| メール（SES）・配布資料 | あり | なし | starup-hp は使っていない |
| ビルド時の Notion | なし（Notion をやめた） | **ビルドでは読まない** | 下の「Notion はリクエストのたびに読む」 |

## CloudFront の振り分け

| パス | 返すところ | キャッシュ |
|---|---|---|
| `/_next/static/*` | S3 | 1 年（名前にハッシュが入っている） |
| `/images/*`・`/fonts/*`・`/icons/*`・`/docs/*` | S3（app-deploy が `public/` から同期） | 1 日（同じ名前で差し替えることがある） |
| `/_next/image*` | Lambda | URL のクエリ（元画像・幅・画質）と `Accept` ごとに。期限は Next.js の `minimumCacheTTL`（1 日） |
| `/api/notion-image/*` | Lambda | 1 年（URL に版が入っていて、中身は変わらない） |
| `/api/*` | Lambda | なし（お問い合わせ・応募） |
| それ以外（ページ） | Lambda | なし |

- `public/` のフォルダを増やしたら、`infra/lib/app-stack.ts` の `PUBLIC_DIRS_ON_S3` と `.github/workflows/app-deploy.yml` の `PUBLIC_DIRS_ON_S3` の両方に足す。足さなくても Lambda が返すので壊れはしない（遅いだけ）
- `www` 以外のホスト（`starup01.jp`・CloudFront の素の URL）で来たら、CloudFront Function `starup-hp-canonical-host` が `https://www.starup01.jp` の同じパス・クエリへ 301 にする。ドメインを向けたあとだけ付く

## Notion はリクエストのたびに読む

ページは Notion を毎回読みにいく（Vercel のときから `cache: 'no-store'`）。AWS のビルドには Notion の鍵を渡さないので、ビルドのときに Notion を読もうとすると失敗する。そのため:

- `src/lib/notion/repository.ts`・`client.ts` で、Notion を読む前に `connection()` を呼び、「リクエストのたびに作る」ことを先に Next.js に伝えている
- お知らせ・求人の DB ID は、モジュールを読み込んだときではなく、取得するときに読む
- `sitemap.xml` も `dynamic = 'force-dynamic'`。新しいお知らせ・求人がデプロイなしで載る

## 設定値（SSM）

| パラメータ `/starup-hp/prod/…` | 入れる人 | 渡し方 |
|---|---|---|
| `NOTION_API_KEY` | 手 | Lambda の環境変数 |
| `NOTION_NEWS_DATABASE_ID` | 手 | Lambda の環境変数 |
| `NOTION_RECRUIT_DATABASE_ID` | 手 | Lambda の環境変数 |
| `NOTION_DATA_SOURCE_ID` | 手 | Lambda の環境変数（お問い合わせの登録先） |
| `NOTION_RECRUIT_DATA_SOURCE_ID` | 手 | Lambda の環境変数（応募の登録先） |
| `SLACK_BOT_TOKEN` | 手 | Lambda の環境変数 |
| `SLACK_CHANNEL_ID` | 手 | Lambda の環境変数 |
| `NEXT_PUBLIC_SITE_URL` | 手 | ビルド時（Docker の build-arg）。`https://www.starup01.jp` |
| `CLOUDFRONT_DISTRIBUTION_ID`・`ASSET_BUCKET_NAME`・`ECR_REPOSITORY_URI`・`LAMBDA_FUNCTION_NAME` | CDK | app-deploy が読む |

- 型は String にそろえる（archaive-hp と同じ。SecureString は Lambda の環境変数に渡せない）。保護は IAM で
- **CDK が読むパラメータが 1 つでも無いと、Infra Deploy 全体が失敗する。** `param('…')` を足したら、main に入れる前に SSM に入れる

## デプロイ

| ワークフロー | いつ走るか | やること |
|---|---|---|
| `app-deploy.yml` | main の `src/`・`public/`・`messages/` などが変わったとき／手で | ビルド → ECR → `_next/static` と `public/` の画像などを S3 へ → Lambda を新しいイメージに → CloudFront のキャッシュを消す |
| `infra-deploy.yml` | main の `infra/` が変わったとき／手で | `cdk deploy --all`。`SKIP_DOMAIN` でドメインを向けるかを切り替える |

- `.github/` だけを変えた PR では Infra Deploy は走らない。手で回す（`gh workflow run infra-deploy.yml --ref main`）
- 前の版に急いで戻すときは、ECR に残っている前のイメージに Lambda を向け直す（[03-cutover.md](./03-cutover.md) の「戻し方」）

## 費用の目安

archaive-hp の見積もりと同じく、月 $3〜7（Lambda・CloudFront・S3・ECR・Route 53 のゾーン $0.50）。Vercel Pro は月 $20。
