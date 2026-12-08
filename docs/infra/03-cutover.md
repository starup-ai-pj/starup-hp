# 03. starup01.jp を Route 53 へ移し、AWS に向ける

[02-setup.md](./02-setup.md) が終わり、CloudFront の仮の URL で動いていることが前提。

2 段に分ける。**1 段目（DNS の引っ越し）ではサイトもメールも止めない。** 止まるのは 2 段目の 10〜15 分だけ。

| 段 | やること | 止まるもの |
|---|---|---|
| A. DNS の引っ越し | Route 53 に同じレコードを作り、お名前.com でネームサーバーを Route 53 に替える | なし（Vercel のまま） |
| B. 切り替え | Vercel 向けの A / CNAME を消し、CDK に CloudFront 向けを作らせる | サイトだけ 10〜15 分 |

archaive-hp で引っかかったこと（同じことをしないように）:

- **お名前.com の管理画面でレコードを必ず目で見る。** `dig` では名前を知っているものしか見えない（archaive では `lp.archaive.net` を見落としかけた）
- **CDK が作るレコードと同じ名前・種類のものを先に作っておくと、デプロイが失敗する**（`it already exists`）。暫定の A / CNAME は、B の直前に消す
- **`.github/` だけを変えた PR では Infra Deploy が走らない。** マージしたら手で回す

---

## A. DNS の引っ越し

### A-1. お名前.com のレコードを書き出して照らし合わせる

お名前.com Navi → ドメイン → DNS 設定 → `starup01.jp` の「DNS レコード設定」の一覧を全部見る。
[route53-starup01jp.json](./route53-starup01jp.json) は 2026-12-07 に `dig` で見えたものから作ってある。**一覧にあって JSON に無いものがあれば、JSON に足す。**

JSON に入っているもの:

| 名前 | 種類 | 中身 | 何のため |
|---|---|---|---|
| `starup01.jp` | MX | `1 smtp.google.com.` | 会社のメール（Google Workspace） |
| `starup01.jp` | TXT | Google の確認・`MS=…`・SPF | Search Console・Microsoft・メールの送信元の確認 |
| `_dmarc` | TXT | `v=DMARC1; p=none;` | メール |
| `hs1-242831790._domainkey`・`hs2-…` | CNAME | HubSpot | HubSpot から送るメールの DKIM |
| `<SES のトークン>._domainkey` × 3 | CNAME | `…dkim.amazonses.com` | archaive-hp の自動返信（送信元 `info-archaive@starup01.jp`） |
| `tech` | NS | Route 53 の 4 つ | TechBlog（`tech.starup01.jp`。同じアカウントの別のゾーンに任せている） |
| `starup01.jp` | A | `216.150.1.1`（TTL 300） | **暫定。** Vercel。B で消す |
| `www` | CNAME | `…vercel-dns-016.com.`（TTL 300） | **暫定。** Vercel。B-1 の前に A `216.150.1.1` に替えた（CAA のため）。B で消す |

### A-2. Route 53 にゾーンを作り、レコードを入れる（2026-12-07 実施済み。ゾーン ID `Z0610877982YFLSEOI1C`）

```bash
export AWS_PROFILE=103731055161_AdministratorAccess AWS_REGION=ap-northeast-1
ZONE_ID=$(aws route53 create-hosted-zone --name starup01.jp --caller-reference "starup01-$(date +%s)" \
  --hosted-zone-config Comment="starup01.jp（#80）" --query 'HostedZone.Id' --output text | sed 's#/hostedzone/##')
echo $ZONE_ID
aws route53 change-resource-record-sets --hosted-zone-id $ZONE_ID \
  --change-batch file://docs/infra/route53-starup01jp.json
aws route53 get-hosted-zone --id $ZONE_ID --query 'DelegationSet.NameServers' --output text   # 新しいネームサーバー 4 つ
```

### A-3. 切り替える前に、Route 53 の答えが今と同じか確かめる

```bash
NS=$(aws route53 get-hosted-zone --id $ZONE_ID --query 'DelegationSet.NameServers[0]' --output text)
while read -r name type; do
  diff <(dig +short "$name" "$type" @01.dnsv.jp | sort) <(dig +short "$name" "$type" @"$NS" | sort) > /dev/null \
    && echo "OK  $name $type" || echo "NG  $name $type"
done <<'EOF'
starup01.jp A
starup01.jp MX
starup01.jp TXT
_dmarc.starup01.jp TXT
www.starup01.jp CNAME
hs1-242831790._domainkey.starup01.jp CNAME
hs2-242831790._domainkey.starup01.jp CNAME
zysftglbgu5z5qwclsb46yrn47v5wvga._domainkey.starup01.jp CNAME
oag4vxvzrvto54paoyqnvveh7akkkb5d._domainkey.starup01.jp CNAME
a7ktahdbeitb3ty4rbiwqyu5s2gccad6._domainkey.starup01.jp CNAME
EOF
```

SES の DKIM のトークンは `aws sesv2 get-email-identity --email-identity starup01.jp --query 'DkimAttributes.Tokens'` と同じであること。
`tech.starup01.jp NS` は委任なので `+short` だと空で返ることがある。`dig NS tech.starup01.jp @$NS` で 4 つ出れば OK。

### A-4. お名前.com でネームサーバーを Route 53 に替える（2026-12-07 実施済み。約 20 分で JPRS に反映）

お名前.com Navi → ドメイン → ネームサーバーの変更 → `starup01.jp` → 「他のネームサーバーを利用」に A-2 の 4 つを入れる。

- `.jp` の委任の情報は最大 1 日キャッシュされる。替えてから 1〜2 日は、古い（お名前.com）と新しい（Route 53）の両方に問い合わせが来る。中身は同じなので困らない
- **この間、お名前.com のレコードは消さない。** 古い答えを見ている人がいるため

替わったか:

```bash
dig +short NS starup01.jp @a.dns.jp      # → awsdns の 4 つ
dig +short NS starup01.jp @8.8.8.8       # → awsdns の 4 つ（キャッシュが切れたら）
```

替わったら、メールが届くこと（社外から 1 通）・HubSpot と archaive-hp の自動返信が届くことを確かめる。

---

## B. 切り替え（サイトが 10〜15 分止まる）

以下のコマンドは、ゾーン ID を入れてから使う:

```bash
export AWS_PROFILE=103731055161_AdministratorAccess AWS_REGION=ap-northeast-1
ZONE_ID=Z0610877982YFLSEOI1C
```

A-4 から 2 日以上たってから。アクセスの少ない時間に。

### B-1. 前もって証明書を作っておく（止まる時間を短くする）（2026-12-08 実施済み）

```bash
cd infra
eval "$(aws configure export-credentials --profile 103731055161_AdministratorAccess --format env)"; unset AWS_PROFILE   # CDK は SSO のプロファイルを直接読めない
npx cdk deploy StarupHpCertificateStack --exclusively -c skipDomain=false
```

証明書（`starup01.jp`・`www.starup01.jp`）が us-east-1 にでき、Route 53 で検証される（数分）。

> **2026-12-08 に引っかかった（CAA）。** www が Vercel への CNAME のままだと、ACM は CNAME の先（Vercel のドメイン）の CAA を見る。そこには Let's Encrypt・Google・Sectigo・GlobalSign しか許されていないので、検証が即 `FAILED` になる。
> www を、素のドメインと同じ Vercel の A（`216.150.1.1`）に替えてから作り直したら通った（Vercel はその IP でも www を正しい証明書で返す。`curl --resolve www.starup01.jp:443:216.150.1.1 https://www.starup01.jp/` で確かめた）。`cdk.context.json` にゾーンの引き当てが書き込まれるので、コミットする。

### B-2. `SKIP_DOMAIN` を外す PR を作っておく（まだマージしない）

`.github/workflows/infra-deploy.yml` の `SKIP_DOMAIN: 'true'` を `'false'` にする（B-1 の `cdk.context.json` も一緒に）。

### B-3. Vercel 向けの暫定レコードを消す（**ここから止まる**）

```bash
aws route53 change-resource-record-sets --hosted-zone-id $ZONE_ID --change-batch '{"Changes":[
  {"Action":"DELETE","ResourceRecordSet":{"Name":"starup01.jp.","Type":"A","TTL":300,"ResourceRecords":[{"Value":"216.150.1.1"}]}},
  {"Action":"DELETE","ResourceRecordSet":{"Name":"www.starup01.jp.","Type":"A","TTL":300,"ResourceRecords":[{"Value":"216.150.1.1"}]}}]}'
```

`DELETE` は今の値・TTL と完全に同じでないと失敗する。`aws route53 list-resource-record-sets --hosted-zone-id $ZONE_ID` で先に見る。

### B-4. すぐ PR をマージし、Infra Deploy を手で回す

```bash
gh workflow run infra-deploy.yml --ref main
gh run watch $(gh run list --workflow infra-deploy.yml --limit 1 --json databaseId -q '.[0].databaseId') --exit-status
```

CDK が CloudFront に `www.starup01.jp`・`starup01.jp` と証明書を付け、Route 53 に A / AAAA（Alias）を作る。素のドメインと CloudFront の URL を www へ転送する CloudFront Function も付く。

### B-5. 確かめる

```bash
curl -sI https://www.starup01.jp/ | grep -iE '^(HTTP|server|x-cache)'            # 200・CloudFront
curl -sI 'https://starup01.jp/about?utm_source=test' | grep -iE '^(HTTP|location)' # 301 → https://www.starup01.jp/about?utm_source=test
curl -sI https://<仮の URL>.cloudfront.net/ | grep -iE '^(HTTP|location)'           # 301 → https://www.starup01.jp/
dig +short MX starup01.jp                                                          # 1 smtp.google.com.
dig +short NS tech.starup01.jp                                                     # TechBlog のまま
```

ブラウザで、お知らせ・求人・画像・お問い合わせ・応募を一通り見る（[02-setup.md](./02-setup.md) §5）。
古い答えを覚えている DNS やブラウザでは、しばらく Vercel が見える／開けないことがある（archaive-hp `07-golive-2026-12.md` の「引っかかったところ 2」）。

---

## 戻し方

### Vercel に戻す

Vercel のプロジェクトとドメインの設定を残している間だけ使える。**順番を逆にしない**（先に手で A を作ると、CDK のものとぶつかってデプロイが失敗する）。

1. `infra-deploy.yml` の `SKIP_DOMAIN` を `'true'` に戻して main にマージし、**Infra Deploy を手で回す**。CDK が CloudFront 向けの A / AAAA を消す
2. 終わったらすぐ、Vercel 向けを作る
   ```bash
   aws route53 change-resource-record-sets --hosted-zone-id $ZONE_ID --change-batch '{"Changes":[
     {"Action":"UPSERT","ResourceRecordSet":{"Name":"starup01.jp.","Type":"A","TTL":300,"ResourceRecords":[{"Value":"216.150.1.1"}]}},
     {"Action":"UPSERT","ResourceRecordSet":{"Name":"www.starup01.jp.","Type":"A","TTL":300,"ResourceRecords":[{"Value":"216.150.1.1"}]}}]}'
   ```

### AWS の中で前の版に戻すだけ

ドメインは触らない。原因のマージを Revert して main に入れる（App Deploy が走る）。急ぐときは ECR に残っている前のイメージ（直近 10 個）に向け直す:

```bash
aws ecr describe-images --repository-name starup-hp \
  --query 'sort_by(imageDetails,&imagePushedAt)[-5:].[imageTags,imagePushedAt]'
aws lambda update-function-code --function-name starup-hp-nextjs \
  --image-uri 103731055161.dkr.ecr.ap-northeast-1.amazonaws.com/starup-hp:<前のコミットのハッシュ>
aws cloudfront create-invalidation --paths "/*" --distribution-id \
  "$(aws ssm get-parameter --name /starup-hp/prod/CLOUDFRONT_DISTRIBUTION_ID --query Parameter.Value --output text)"
```

---

## 落ち着いたらやること

- お名前.com の DNS レコード（もう使われていない）を残すか決める。消すのは、NS が替わってから 1 週間ほどたってから
- Vercel の starup-hp プロジェクトからドメインを外し、プロジェクトを消す（チームには `shintairiku-ig-4` もあるので、チームや Pro の契約はそのまま）
- `.claude/skills/deploy` を、GitHub Actions（App Deploy）で出す手順に書き換える
- アプリを `frontend/` に移して archaive-hp と同じ形にする（別 PR）。Dockerfile・`.dockerignore`・`app-deploy.yml` の `paths`・`.claude/skills` のパスも合わせて直す。Vercel を止めてからやる（Vercel はルートを前提にしているため）
- Search Console でエラーが増えていないかを 2 週間ほど見る
