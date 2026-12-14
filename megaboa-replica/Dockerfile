# Megaboa replica — container image for Fly.io (see fly.toml).
# Multi-stage: full toolchain builds the SPA, the runtime stage ships only
# production dependencies + dist/ + server/.

# --- build: typecheck (src/ server/ e2e/) + bundle the SPA -------------------
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# `npm run build` = tsc --noEmit && vite build  →  dist/
RUN npm run build

# --- runtime: production deps only, serves dist/ + /api on one port ---------
FROM node:26-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app

# tsx is a runtime dependency (scripts/start.mjs runs server/index.ts through it)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist
# The server imports shared data/lib modules from src/ at runtime
# (seed.ts, routes/{agents,performance,settings,visibility}.ts) — ship it.
COPY src ./src
COPY server ./server
COPY scripts ./scripts

# Data: STORE_PATH=/data/store.json — mounted Fly volume (see fly.toml).
# Backups land next to it at /data/backups/. Fresh volume → seedIfEmpty().
ENV HOST=0.0.0.0
ENV PORT=8080
EXPOSE 8080

CMD ["node", "scripts/start.mjs"]
