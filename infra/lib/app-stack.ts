import * as cdk from 'aws-cdk-lib/core';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53Targets from 'aws-cdk-lib/aws-route53-targets';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as cloudwatchActions from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

interface AppStackProps extends cdk.StackProps {
  zoneName?: string;
  canonicalHost?: string;
  certificate?: acm.ICertificate;
  hostedZone?: route53.IHostedZone;
}

/**
 * public/ の中で、CloudFront が S3 から直接返すフォルダ。app-deploy がここを S3 へ同期する。
 * 名前を変えたら .github/workflows/app-deploy.yml の同期も合わせること。
 */
export const PUBLIC_DIRS_ON_S3 = ['images', 'fonts', 'icons', 'docs'];

export class AppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: AppStackProps) {
    super(scope, id, props);

    const useCustomDomain = !!(props.zoneName && props.canonicalHost && props.certificate && props.hostedZone);

    // ── ECR（手で作ったリポジトリを引く）──
    // Lambda を作るときにイメージが要るので、リポジトリはスタックより先に作っておく（docs/infra/02-setup.md）。
    // CDK の管理外なので、ライフサイクルポリシーは infra-deploy が ecr-lifecycle-policy.json を当てる。
    const repository = ecr.Repository.fromRepositoryName(this, 'Repository', 'starup-hp');

    // ── S3: /_next/static と public/ の画像など ──
    const assetBucket = new s3.Bucket(this, 'AssetBucket', {
      bucketName: `starup-hp-assets-${this.account}`,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
    });

    // ── SSM: アプリに渡す設定値 ──
    // 値はリポジトリに持たず、名前だけを書く。無いと deploy が失敗するので、先に入れておく（docs/infra/02-setup.md）。
    const param = (name: string) =>
      ssm.StringParameter.valueForStringParameter(this, `/starup-hp/prod/${name}`);

    // ── Lambda ──
    const fn = new lambda.DockerImageFunction(this, 'NextjsFunction', {
      functionName: 'starup-hp-nextjs',
      code: lambda.DockerImageCode.fromEcr(repository, { tagOrDigest: 'latest' }),
      // arm64 は GitHub Actions でのクロスビルドが不安定（archaive-hp で x86_64 に戻した）
      architecture: lambda.Architecture.X86_64,
      // next/image の変換（sharp）に要る
      memorySize: 1024,
      timeout: cdk.Duration.seconds(30),
      environment: {
        AWS_LWA_ENABLE_COMPRESSION: 'true',
        PORT: '3000',
        // お知らせ・採用情報の表示（Notion）
        NOTION_API_KEY: param('NOTION_API_KEY'),
        NOTION_NEWS_DATABASE_ID: param('NOTION_NEWS_DATABASE_ID'),
        NOTION_RECRUIT_DATABASE_ID: param('NOTION_RECRUIT_DATABASE_ID'),
        // フォームの登録先（Notion）
        NOTION_DATA_SOURCE_ID: param('NOTION_DATA_SOURCE_ID'),
        NOTION_RECRUIT_DATA_SOURCE_ID: param('NOTION_RECRUIT_DATA_SOURCE_ID'),
        // お問い合わせの通知（Slack）
        SLACK_BOT_TOKEN: param('SLACK_BOT_TOKEN'),
        SLACK_CHANNEL_ID: param('SLACK_CHANNEL_ID'),
      },
      logGroup: new logs.LogGroup(this, 'NextjsFunctionLogs', {
        logGroupName: '/aws/lambda/starup-hp-nextjs',
        retention: logs.RetentionDays.ONE_MONTH,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      }),
    });

    const fnUrl = fn.addFunctionUrl({ authType: lambda.FunctionUrlAuthType.NONE });

    // ── CloudFront ──
    const s3Origin = origins.S3BucketOrigin.withOriginAccessControl(assetBucket);
    const lambdaOrigin = new origins.FunctionUrlOrigin(fnUrl);

    // 正規のホスト以外（素のドメイン・CloudFront の素の URL）で来たら、正規のホストの同じパス・クエリへ 301。
    // 独自ドメインがあるときだけ付ける（skipDomain の間は CloudFront の URL でしか見られないので転送しない）。
    const canonicalHostFunction = useCustomDomain
      ? new cloudfront.Function(this, 'CanonicalHostFunction', {
          functionName: 'starup-hp-canonical-host',
          comment: `Redirect other hosts to https://${props.canonicalHost}`,
          runtime: cloudfront.FunctionRuntime.JS_2_0,
          code: cloudfront.FunctionCode.fromInline(canonicalHostCode(props.canonicalHost!)),
        })
      : undefined;
    const functionAssociations = canonicalHostFunction
      ? [{ function: canonicalHostFunction, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }]
      : undefined;

    // next/image の変換結果。URL のクエリ（元画像・幅・画質）と、対応形式を決める Accept で分けてキャッシュする。
    // 有効期限は Next.js が返す Cache-Control（next.config.ts の minimumCacheTTL = 1 日）に従う。
    const nextImageCachePolicy = new cloudfront.CachePolicy(this, 'NextImageCachePolicy', {
      cachePolicyName: 'starup-hp-next-image',
      comment: 'next/image: cache by url/w/q and Accept',
      queryStringBehavior: cloudfront.CacheQueryStringBehavior.all(),
      headerBehavior: cloudfront.CacheHeaderBehavior.allowList('Accept'),
      cookieBehavior: cloudfront.CacheCookieBehavior.none(),
      minTtl: cdk.Duration.seconds(0),
      defaultTtl: cdk.Duration.days(1),
      maxTtl: cdk.Duration.days(365),
      enableAcceptEncodingGzip: true,
      enableAcceptEncodingBrotli: true,
    });

    const lambdaNoCache: cloudfront.BehaviorOptions = {
      origin: lambdaOrigin,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
      cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
      originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
      functionAssociations,
    };
    const s3Cached: cloudfront.BehaviorOptions = {
      origin: s3Origin,
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
      functionAssociations,
    };

    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      comment: 'starup-hp',
      // ページは Notion を毎回読みにいく（今の Vercel と同じ）ので、キャッシュしない
      defaultBehavior: lambdaNoCache,
      additionalBehaviors: {
        '/_next/static/*': s3Cached,
        '/_next/image*': {
          origin: lambdaOrigin,
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: nextImageCachePolicy,
          functionAssociations,
        },
        // Notion の画像のプロキシ。URL に版が入っていて中身が変わらないので、Next.js が返す 1 年のキャッシュに従う
        '/api/notion-image/*': {
          origin: lambdaOrigin,
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
          functionAssociations,
        },
        '/api/*': lambdaNoCache,
        // public/ の画像・フォントなど（app-deploy が S3 へ同期する）
        ...Object.fromEntries(PUBLIC_DIRS_ON_S3.map((dir) => [`/${dir}/*`, s3Cached])),
      },
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_200,
      ...(useCustomDomain && {
        domainNames: [props.canonicalHost!, props.zoneName!].filter((v, i, a) => a.indexOf(v) === i),
        certificate: props.certificate!,
      }),
    });

    // ── Route 53（ドメインを向けるときだけ）──
    // 素のドメインと www の A / AAAA だけを持つ。メールなど他のレコードは手で入れたもの（docs/infra/02-setup.md）。
    // 同じ名前・種類のレコードが先にあると CREATE_FAILED になる。切り替えの前に Vercel 向けのものを消すこと（docs/infra/03-cutover.md）。
    if (useCustomDomain) {
      const target = route53.RecordTarget.fromAlias(new route53Targets.CloudFrontTarget(distribution));
      for (const [key, recordName] of [['Apex', undefined], ['Www', 'www']] as const) {
        new route53.ARecord(this, `${key}AliasRecord`, { zone: props.hostedZone!, recordName, target });
        new route53.AaaaRecord(this, `${key}AliasRecordIpv6`, { zone: props.hostedZone!, recordName, target });
      }
    }

    // ── SNS: アラームの通知先（購読者は手で登録する。docs/infra/02-setup.md）──
    const alertTopic = new sns.Topic(this, 'AlertTopic', { topicName: 'starup-hp-alerts' });

    // ── CloudWatch Alarms ──
    new cloudwatch.Alarm(this, 'LambdaErrorAlarm', {
      metric: fn.metricErrors({ period: cdk.Duration.minutes(5) }),
      threshold: 1,
      evaluationPeriods: 1,
      alarmDescription: 'starup-hp: Lambda 関数のエラー',
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    }).addAlarmAction(new cloudwatchActions.SnsAction(alertTopic));

    new cloudwatch.Alarm(this, 'LambdaDurationAlarm', {
      metric: fn.metricDuration({ period: cdk.Duration.minutes(5), statistic: 'p99' }),
      threshold: 10_000,
      evaluationPeriods: 2,
      alarmDescription: 'starup-hp: Lambda の p99 が 10 秒超え',
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    }).addAlarmAction(new cloudwatchActions.SnsAction(alertTopic));

    // ── SSM: CDK が払い出す値を、アプリのデプロイ用に書き出す ──
    new ssm.StringParameter(this, 'ParamDistributionId', {
      parameterName: '/starup-hp/prod/CLOUDFRONT_DISTRIBUTION_ID',
      stringValue: distribution.distributionId,
    });
    new ssm.StringParameter(this, 'ParamAssetBucket', {
      parameterName: '/starup-hp/prod/ASSET_BUCKET_NAME',
      stringValue: assetBucket.bucketName,
    });
    new ssm.StringParameter(this, 'ParamEcrUri', {
      parameterName: '/starup-hp/prod/ECR_REPOSITORY_URI',
      stringValue: repository.repositoryUri,
    });
    new ssm.StringParameter(this, 'ParamFunctionName', {
      parameterName: '/starup-hp/prod/LAMBDA_FUNCTION_NAME',
      stringValue: fn.functionName,
    });

    // ── Outputs ──
    new cdk.CfnOutput(this, 'DistributionDomainName', { value: distribution.distributionDomainName });
    new cdk.CfnOutput(this, 'FunctionUrl', { value: fnUrl.url });
    new cdk.CfnOutput(this, 'AssetBucketName', { value: assetBucket.bucketName });
  }
}

/**
 * CloudFront Function（viewer request）の中身。Host が正規のホストでなければ、同じパス・クエリで 301。
 * クエリは受け取ったままの形（エンコード済み）で組み立て直す。UTM も落とさない。archaive-hp と同じ。
 */
function canonicalHostCode(canonicalHost: string): string {
  return `
function handler(event) {
  var request = event.request;
  var host = request.headers.host ? request.headers.host.value : '';
  if (host === '${canonicalHost}') return request;

  var parts = [];
  var qs = request.querystring;
  for (var key in qs) {
    var item = qs[key];
    if (item.multiValue) {
      for (var i = 0; i < item.multiValue.length; i++) parts.push(key + '=' + item.multiValue[i].value);
    } else if (item.value === '') {
      parts.push(key);
    } else {
      parts.push(key + '=' + item.value);
    }
  }
  var location = 'https://${canonicalHost}' + request.uri + (parts.length ? '?' + parts.join('&') : '');

  return {
    statusCode: 301,
    statusDescription: 'Moved Permanently',
    headers: { location: { value: location } },
  };
}
`;
}
