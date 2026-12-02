# Build stage — monorepo root context required
FROM node:22-alpine AS builder

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json ./
COPY packages/backend/package.json ./packages/backend/package.json
COPY packages/frontend/package.json ./packages/frontend/package.json

# Install workspace deps
RUN npm ci --fetch-retries=5 --fetch-retry-mintimeout=15000 --fetch-retry-maxtimeout=120000 --workspace=packages/frontend --include-workspace-root=false

# Copy frontend source and build
COPY packages/frontend ./packages/frontend
ENV NEXT_TELEMETRY_DISABLED=1
# Optional: browser error monitoring — inlined into the client bundle at build
# time. Unset means no client-side Sentry init (instrumentation is a no-op).
ARG NEXT_PUBLIC_SENTRY_DSN=""
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
RUN npm run build --workspace=packages/frontend

# Production stage
FROM node:22-alpine

WORKDIR /app

# Reinstall production deps only (next must be present for `next start`)
COPY package.json package-lock.json ./
COPY packages/backend/package.json ./packages/backend/package.json
COPY packages/frontend/package.json ./packages/frontend/package.json
RUN npm ci --fetch-retries=5 --fetch-retry-mintimeout=15000 --fetch-retry-maxtimeout=120000 --omit=dev --workspace=packages/frontend --include-workspace-root=false

# Copy built output
COPY --from=builder /app/packages/frontend/.next ./packages/frontend/.next
COPY --from=builder /app/packages/frontend/public ./packages/frontend/public
COPY --from=builder /app/packages/frontend/next.config.js ./packages/frontend/next.config.js

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

USER nodejs

WORKDIR /app/packages/frontend
ENV NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000

CMD ["npx", "next", "start"]
