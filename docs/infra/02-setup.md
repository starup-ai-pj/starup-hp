# 02. 最初にやる手作業（AWS で動かすまで）

CloudFront の仮の URL で starup-hp が動くところまで。**この間も starup01.jp は Vercel のまま**なので、サイトは止まらない。ドメインを向けるのは [03-cutover.md](./03-cutover.md)。

順番を守ること。CDK は「ECR にイメージがある」「SSM に値がある」前提で作られている。

---

## 0. AWS にログインする

lp-hosting の SSO のプロファイル（archaive-hp と同じ）。作り方は archaive-hp の `docs/infra/07-golive-2026-12.md` §2。

```bash
aws sso login --profile 103731055161_AdministratorAccess
export AWS_PROFILE=103731055161_AdministratorAccess AWS_REGION=ap-northeast-1
aws sts get-caller-identity --query Account --output text   # → 103731055161
```

## 1. ECR のリポジトリを作る（2026-12-07 実施済み）

Lambda を作るときにイメージが要るので、CDK より先に作る（CDK は名前で引くだけ）。

```bash
aws ecr create-repository --repository-name starup-hp
```

## 2. SSM に設定値を入れる（2026-12-07 実施済み）

値は Vercel の starup-hp プロジェクト（Settings → Environment Variables の Production）と同じもの。手元の `.env.local` はダミーなので使わない。

```bash
put() { aws ssm put-parameter --name "/starup-hp/prod/$1" --type String --value "$2" --overwrite --query Version --output text; }
put NOTION_API_KEY                '<Vercel の値>'
put NOTION_NEWS_DATABASE_ID       '<Vercel の値>'
put NOTION_RECRUIT_DATABASE_ID    '<Vercel の値>'
put NOTION_DATA_SOURCE_ID         '<Vercel の値>'
put NOTION_RECRUIT_DATA_SOURCE_ID '<Vercel の値>'
put SLACK_BOT_TOKEN               '<Vercel の値>'
put SLACK_CHANNEL_ID              '<Vercel の値>'
put NEXT_PUBLIC_SITE_URL          'https://www.starup01.jp/'   # Vercel と同じ（末尾の / も）
```

入ったか（8 個あること）:

```bash
aws ssm get-parameters-by-path --path /starup-hp/prod --query 'Parameters[].Name' --output table
```

## 3. 1 回目のデプロイを手元から行う（2026-12-07 実施済み）

GitHub Actions が使う IAM ロールはまだ無いので、1 回目だけは手元から入れる。このブランチ（または main）で:

```bash
# Lambda を作るための仮のイメージ（あとで App Deploy が本物に置き換える）
REG=103731055161.dkr.ecr.ap-northeast-1.amazonaws.com
aws ecr get-login-password | docker login --username AWS --password-stdin $REG
docker pull --platform linux/amd64 public.ecr.aws/lambda/nodejs:22
docker tag public.ecr.aws/lambda/nodejs:22 $REG/starup-hp:latest
docker push $REG/starup-hp:latest

cd infra
npm ci
# CDK は SSO のプロファイルをそのまま読めない（"no credentials have been configured" で何もせずに終わる）。
# 一時的な認証情報を環境変数に書き出してから動かす
eval "$(aws configure export-credentials --profile 103731055161_AdministratorAccess --format env)"
unset AWS_PROFILE
npx cdk deploy --all -c skipDomain=true
```

2026-12-07 に実施済み。仮の URL は `https://d2x4r5y8v6jar0.cloudfront.net`（Distribution `E2CGQTUY5KE2MB`）。
App Deploy が本物のイメージに置き換えるまでは、仮のイメージなので 502 が返る。

10 分ほど（CloudFront が大半）。できるもの: IAM ロール 2 つ・Lambda・CloudFront・S3・SNS・アラーム・CDK が書き出す SSM 4 つ。
最後に出る `StarupHpAppStack.DistributionDomainName`（`xxxx.cloudfront.net`）が仮の URL。

## 4. PR を main に入れて、App Deploy を走らせる

マージすると `app-deploy.yml`（アプリ）と `infra-deploy.yml`（インフラ。手元で入れたものと同じなので差分なし）が走る。
App Deploy が本物のイメージを作り、Lambda を置き換える。

走らなかったら手で:

```bash
gh workflow run app-deploy.yml --ref main
```

## 5. 仮の URL で確かめる

| 確かめること | 見方 |
|---|---|
| トップ・英語版・会社概要・サービス・メンバー | `https://xxxx.cloudfront.net/`・`/en`・`/about`・`/service`・`/member` |
| お知らせ・求人（Notion） | `/news`・`/news/<id>`・`/recruit/jobs`・`/recruit/<id>`。画像が出ること |
| 画像のキャッシュ | 2 回目の `curl -sI 'https://xxxx.cloudfront.net/_next/image?url=%2Fimages%2Fservices%2Farchaive%2Fhero.jpg&w=640&q=75' -H 'Accept: image/webp'` が `x-cache: Hit from cloudfront` |
| public の画像が S3 から | `curl -sI https://xxxx.cloudfront.net/images/services/archaive/hero.jpg` に `server: AmazonS3` |
| sitemap | `/sitemap.xml` にお知らせ・求人が並ぶ |
| お問い合わせ | `/contact` から送る → Slack に通知・Notion に登録される |
| 応募 | `/recruit/apply` から送る → Notion に登録される |
| エラー | `aws logs tail /aws/lambda/starup-hp-nextjs --since 30m` |

送ったテストのお問い合わせ・応募は、Notion から消しておく。

## 6. アラームの通知先を登録する

CDK はトピック `starup-hp-alerts` を作るが、購読者は 0 人。archaive-hp と同じく、Slack の「メールを Slack に転送する」アドレスを登録する（CDK の管理外。Infra Deploy をし直しても消えない）。

```bash
aws sns subscribe --topic-arn arn:aws:sns:ap-northeast-1:103731055161:starup-hp-alerts \
  --protocol email --notification-endpoint <Slack の転送用アドレス>
```

確認のメールが Slackbot の DM に届くので、Confirm subscription を押す。
