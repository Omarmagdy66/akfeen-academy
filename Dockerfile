# Stage 1: Install dependencies
FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY artifacts/api-server/package.json ./artifacts/api-server/
COPY artifacts/public-website/package.json ./artifacts/public-website/
COPY artifacts/mockup-sandbox/package.json ./artifacts/mockup-sandbox/
COPY lib/api-client-react/package.json ./lib/api-client-react/
COPY lib/api-spec/package.json ./lib/api-spec/
COPY lib/api-zod/package.json ./lib/api-zod/
COPY lib/db/package.json ./lib/db/
COPY scripts/package.json ./scripts/

RUN pnpm install --frozen-lockfile

# Stage 2: Build libraries, frontend, and API server
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10 --activate

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN pnpm --filter @workspace/public-website run build \
 && pnpm --filter @workspace/api-server run build

# Stage 3: Minimal production runtime
FROM node:22-alpine AS runner
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10 --activate

ENV NODE_ENV=production
ENV PORT=5000
ENV SERVE_STATIC=true
ENV STATIC_DIR=/app/public
ENV UPLOADS_DIR=/app/uploads

COPY --from=builder /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/lib/db ./lib/db
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/artifacts/api-server/dist ./dist
COPY --from=builder /app/artifacts/public-website/dist/public ./public
COPY --from=builder /app/scripts/docker-entrypoint.sh ./docker-entrypoint.sh

RUN sed -i 's/\r$//' ./docker-entrypoint.sh \
 && chmod +x ./docker-entrypoint.sh \
 && mkdir -p /app/uploads/audio /app/uploads/resources \
 && chown -R node:node /app/uploads /app/docker-entrypoint.sh

USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5000/api/healthz || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
