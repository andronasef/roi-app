# syntax=docker/dockerfile:1

FROM node:24-slim AS bun-node
COPY --from=oven/bun:1-debian /usr/local/bin/bun /usr/local/bin/bun

# Drop the Expo app (and its patches) from the workspace once, for every stage below.
# bun.lock is pruned to match (no versions change, only app entries drop), so app-only
# dependency changes produce identical output and the install layers stay cached.
FROM bun-node AS manifests
WORKDIR /app
COPY package.json bunfig.toml bun.lock ./
COPY shared/package.json ./shared/
COPY backend/package.json ./backend/
COPY admin/package.json ./admin/
RUN node -e 'const f=require("fs"),p=JSON.parse(f.readFileSync("package.json"));p.workspaces=p.workspaces.filter(w=>w!=="app");delete p.patchedDependencies;f.writeFileSync("package.json",JSON.stringify(p))' \
 && bun install --lockfile-only

FROM bun-node AS builder
WORKDIR /app
COPY --from=manifests /app ./
RUN bun install --frozen-lockfile
COPY tsconfig.json ./
COPY shared ./shared
COPY backend ./backend
COPY admin ./admin
RUN bun run --cwd backend build && bun run --cwd admin build

# Runtime only needs backend deps (admin ships as static dist).
FROM bun-node AS prod-deps
WORKDIR /app
COPY --from=manifests /app ./
RUN bun install --production --frozen-lockfile --filter @roi/backend

FROM node:24-slim AS runner
WORKDIR /app/backend

# Preserve isolated-linker layout so backend/node_modules/* symlinks resolve to ../../node_modules/.bun/*
COPY --chown=node:node --from=prod-deps /app/node_modules /app/node_modules
COPY --chown=node:node --from=prod-deps /app/backend/node_modules /app/backend/node_modules
COPY --chown=node:node --from=builder /app/backend/package.json /app/backend/package.json
COPY --chown=node:node --from=builder /app/backend/dist /app/backend/dist
COPY --chown=node:node --from=builder /app/backend/drizzle /app/backend/drizzle
COPY --chown=node:node --from=builder /app/backend/seed /app/backend/seed
# Built admin SPA only (no admin/node_modules): resolveBackendRoot()=/app/backend -> ../admin/dist
COPY --chown=node:node --from=builder /app/admin/dist /app/admin/dist

# --chown on COPY above: a recursive chown here duplicated all of node_modules into a new layer.
RUN mkdir -p /data && chown node:node /data

USER node

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data \
    BACKEND_ROOT=/app/backend

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health').then(r => { if (!r.ok) process.exit(1); }).catch(() => process.exit(1))"

CMD ["node", "dist/main.cjs"]
