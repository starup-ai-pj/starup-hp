import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // AWS Lambda（Docker）で `node server.js` を動かすため、必要なファイルだけを .next/standalone に集める（docs/infra/01-architecture.md）
  output: "standalone",
  images: {
    // 変換済み画像のキャッシュ時間。既定の 60 秒だと頻繁に変換し直すので 1 日にする。
    // 同じファイル名で画像を差し替えたときは、最大 1 日は古い画像が出ることがある。
    minimumCacheTTL: 86400,
  },
};

export default withNextIntl(nextConfig);
