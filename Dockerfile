# По умолчанию — зеркало Google (pull-through к Docker Hub), чтобы обойти таймауты CDN docker.io/Cloudflare.
# Официальный Hub: docker build --build-arg NODE_IMAGE=node:22-slim .
ARG NODE_IMAGE=mirror.gcr.io/library/node:22-slim
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

ARG NODE_IMAGE=mirror.gcr.io/library/node:22-slim
FROM ${NODE_IMAGE} AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

ARG NODE_IMAGE=mirror.gcr.io/library/node:22-slim
FROM ${NODE_IMAGE} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3010

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3010

CMD ["node", "server.js"]
