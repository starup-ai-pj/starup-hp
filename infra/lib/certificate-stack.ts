import * as cdk from 'aws-cdk-lib/core';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import { Construct } from 'constructs';

interface CertificateStackProps extends cdk.StackProps {
  zoneName: string;
}

export class CertificateStack extends cdk.Stack {
  public readonly certificate: acm.ICertificate;
  public readonly hostedZone: route53.IHostedZone;

  constructor(scope: Construct, id: string, props: CertificateStackProps) {
    super(scope, id, props);

    // ゾーンは手で作ったものを引く（メールなど HP 以外のレコードも入っているので CDK の管理にしない）
    this.hostedZone = route53.HostedZone.fromLookup(this, 'HostedZone', {
      domainName: props.zoneName,
    });

    // ワイルドカードにはしない。tech.starup01.jp など、別のサービスのサブドメインと混ざらないように
    this.certificate = new acm.Certificate(this, 'Certificate', {
      domainName: props.zoneName,
      subjectAlternativeNames: [`www.${props.zoneName}`],
      validation: acm.CertificateValidation.fromDns(this.hostedZone),
    });
  }
}
