# starup-hp を AWS Lambda（Lambda Web Adapter）で動かすイメージ。
# 構成は archaive-hp と同じ（docs/infra/01-architecture.md）。

# ── Build ──
FROM public.ecr.aws/docker/library/node:22-slim AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# クライアントのコードに埋め込まれる値は、ビルドのときに渡す（app-deploy が SSM から読む）
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ── Runner ──
FROM public.ecr.aws/docker/library/node:22-slim AS runner
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:1.0.1 \
     /lambda-adapter /opt/extensions/lambda-adapter
ENV PORT=3000 \
    AWS_LWA_ENABLE_COMPRESSION=true \
    NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# Lambda は /tmp しか書けない。next/image の変換結果などのキャッシュ（.next/cache）を /tmp に逃がす
RUN ln -s /tmp/next-cache /app/.next/cache
CMD ["sh", "-c", "mkdir -p /tmp/next-cache && exec node server.js"]
