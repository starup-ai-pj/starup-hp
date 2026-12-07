import * as cdk from 'aws-cdk-lib/core';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';

interface GitHubOidcStackProps extends cdk.StackProps {
  githubOrg: string;
  githubRepo: string;
}

/**
 * GitHub Actions がアクセスキーなしで AWS に入るためのロール。
 * OIDC プロバイダはアカウントに 1 つで、archaive-hp と共有している（ここでは作らずに引く）。
 * このスタックだけは、最初の 1 回を手元から入れる（docs/infra/02-setup.md）。
 */
export class GitHubOidcStack extends cdk.Stack {
  public readonly infraDeployRole: iam.Role;
  public readonly appDeployRole: iam.Role;

  constructor(scope: Construct, id: string, props: GitHubOidcStackProps) {
    super(scope, id, props);

    const providerArn = `arn:aws:iam::${this.account}:oidc-provider/token.actions.githubusercontent.com`;
    const provider = iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(
      this, 'GitHubOidc', providerArn,
    );

    // starup-hp は GitHub の既定の sub（repo:<org>/<repo>:...）。archaive-hp は ID 入りの sub なので形が違う
    const condition = {
      StringEquals: {
        'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
      },
      StringLike: {
        'token.actions.githubusercontent.com:sub': `repo:${props.githubOrg}/${props.githubRepo}:*`,
      },
    };

    this.infraDeployRole = new iam.Role(this, 'InfraDeployRole', {
      roleName: 'starup-hp-infra-deploy',
      assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, condition),
      maxSessionDuration: cdk.Duration.hours(1),
    });

    this.infraDeployRole.addToPolicy(new iam.PolicyStatement({
      actions: [
        'cloudformation:*',
        'ssm:*',
        's3:*',
        'lambda:*',
        'ecr:*',
        'cloudfront:*',
        'route53:*',
        'acm:*',
        'iam:*',
        'sns:*',
        'logs:*',
        'cloudwatch:*',
        'sts:AssumeRole',
      ],
      resources: ['*'],
    }));

    this.appDeployRole = new iam.Role(this, 'AppDeployRole', {
      roleName: 'starup-hp-app-deploy',
      assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, condition),
      maxSessionDuration: cdk.Duration.hours(1),
    });

    this.appDeployRole.addToPolicy(new iam.PolicyStatement({
      actions: ['ecr:GetAuthorizationToken'],
      resources: ['*'],
    }));

    this.appDeployRole.addToPolicy(new iam.PolicyStatement({
      actions: [
        'ecr:BatchCheckLayerAvailability',
        'ecr:GetDownloadUrlForLayer',
        'ecr:BatchGetImage',
        'ecr:PutImage',
        'ecr:InitiateLayerUpload',
        'ecr:UploadLayerPart',
        'ecr:CompleteLayerUpload',
      ],
      resources: [`arn:aws:ecr:${this.region}:${this.account}:repository/starup-hp`],
    }));

    this.appDeployRole.addToPolicy(new iam.PolicyStatement({
      actions: ['s3:PutObject', 's3:DeleteObject', 's3:ListBucket', 's3:GetObject'],
      resources: ['arn:aws:s3:::starup-hp-*', 'arn:aws:s3:::starup-hp-*/*'],
    }));

    this.appDeployRole.addToPolicy(new iam.PolicyStatement({
      actions: ['lambda:UpdateFunctionCode', 'lambda:GetFunction', 'lambda:GetFunctionConfiguration'],
      resources: [`arn:aws:lambda:${this.region}:${this.account}:function:starup-hp-*`],
    }));

    this.appDeployRole.addToPolicy(new iam.PolicyStatement({
      actions: ['cloudfront:CreateInvalidation'],
      resources: ['*'],
    }));

    this.appDeployRole.addToPolicy(new iam.PolicyStatement({
      actions: ['ssm:GetParameter', 'ssm:GetParameters', 'ssm:GetParametersByPath'],
      resources: [`arn:aws:ssm:${this.region}:${this.account}:parameter/starup-hp/*`],
    }));

    new cdk.CfnOutput(this, 'InfraDeployRoleArn', { value: this.infraDeployRole.roleArn });
    new cdk.CfnOutput(this, 'AppDeployRoleArn', { value: this.appDeployRole.roleArn });
  }
}
