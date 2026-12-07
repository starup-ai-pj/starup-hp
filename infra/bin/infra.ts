#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { CertificateStack } from '../lib/certificate-stack';
import { GitHubOidcStack } from '../lib/github-oidc-stack';
import { AppStack } from '../lib/app-stack';

// 構成は archaive-hp（starup-ai-pj/archaive-hp の infra/）と同じ。違いは docs/infra/01-architecture.md
const app = new cdk.App();

// lp-hosting アカウント（archaive-hp・sendai LP・EdgeVision LP・TechBlog と同居。スタックと名前で分けている）
const ACCOUNT = '103731055161';
const zoneName = app.node.tryGetContext('zoneName') ?? 'starup01.jp';
// 正規のホスト。今の Vercel と同じく www にそろえる（素のドメインと CloudFront の URL はここへ 301）
const canonicalHost = app.node.tryGetContext('canonicalHost') ?? `www.${zoneName}`;
const githubOrg = app.node.tryGetContext('githubOrg') ?? 'starup-ai-pj';
const githubRepo = app.node.tryGetContext('githubRepo') ?? 'starup-hp';
// Route 53 へ DNS を移し終えるまでは true（CloudFront の URL だけで動かす）。切り替えの手順は docs/infra/03-cutover.md
const skipDomain = app.node.tryGetContext('skipDomain') === 'true';

const env = { account: ACCOUNT, region: 'ap-northeast-1' };

new GitHubOidcStack(app, 'StarupHpGitHubOidcStack', {
  env,
  githubOrg,
  githubRepo,
});

if (skipDomain) {
  new AppStack(app, 'StarupHpAppStack', { env });
} else {
  // CloudFront の証明書は us-east-1 に置く決まり
  const certStack = new CertificateStack(app, 'StarupHpCertificateStack', {
    env: { account: ACCOUNT, region: 'us-east-1' },
    crossRegionReferences: true,
    zoneName,
  });

  new AppStack(app, 'StarupHpAppStack', {
    env,
    crossRegionReferences: true,
    zoneName,
    canonicalHost,
    certificate: certStack.certificate,
    hostedZone: certStack.hostedZone,
  });
}
