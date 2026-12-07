# Build stage — monorepo root context required
# node:*-slim (glibc), not alpine: onnxruntime-node (local embedding
# backend for the semantic output filter) ships glibc-only binaries.
FROM node:22-slim AS builder

WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json ./
COPY packages/backend/package.json ./packages/backend/package.json
COPY packages/frontend/package.json ./packages/frontend/package.json

# Install workspace deps (hoisted to root node_modules)
RUN npm ci --fetch-retries=5 --fetch-retry-mintimeout=15000 --fetch-retry-maxtimeout=120000 --workspace=packages/backend --include-workspace-root=false

# Copy backend source and build
COPY packages/backend ./packages/backend
RUN npm run build --workspace=packages/backend

# Production stage
FROM node:22-slim

WORKDIR /app

# Reinstall production deps only
COPY package.json package-lock.json ./
COPY packages/backend/package.json ./packages/backend/package.json
RUN npm ci --fetch-retries=5 --fetch-retry-mintimeout=15000 --fetch-retry-maxtimeout=120000 --omit=dev --workspace=packages/backend --include-workspace-root=false

# Copy built output + migration SQL files (runner reads *.sql next to itself)
COPY --from=builder /app/packages/backend/dist ./packages/backend/dist
COPY --from=builder /app/packages/backend/src/migrations/*.sql ./packages/backend/dist/migrations/

# Official node images ship a `node` user (uid 1000, home /home/node).
# The HF model cache lands in ~/.cache/huggingface — must be writable.
RUN mkdir -p /app/packages/backend/storage/reports && \
    chown -R node:node /app/packages/backend/storage && \
    mkdir -p /home/node/.cache && chown -R node:node /home/node/.cache

USER node

WORKDIR /app/packages/backend
EXPOSE 3001

CMD ["node", "dist/index.js"]
