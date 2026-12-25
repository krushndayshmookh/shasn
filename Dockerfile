# syntax=docker/dockerfile:1
# One image: the Express + Socket.IO server also serves the built React client.

# ---- build: all workspace deps, client bundle, server bundle ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY packages packages
# Client: type-check + vite build -> packages/client/dist
RUN npm run build --workspace=packages/client
# Server: @shasn/shared is TypeScript source only (its "main" is src/index.ts), so plain
# `tsc` output cannot be run by node. Bundle the server and the shared package into one
# CommonJS file instead; npm dependencies (express, socket.io, ...) stay external.
RUN npx esbuild packages/server/src/index.ts --bundle --platform=node --target=node22 \
      --format=cjs --packages=external \
      --alias:@shasn/shared=./packages/shared/src/index.ts \
      --outfile=/out/server.js

# ---- deps: server production node_modules only ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/
RUN npm ci --omit=dev --workspace=packages/server --no-audit --no-fund && npm cache clean --force \
 && rm -rf node_modules/@shasn

# ---- runtime ----
FROM node:22-alpine
ENV NODE_ENV=production PORT=3001 HOST=0.0.0.0 CLIENT_DIST=/app/public
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /out/server.js ./server.js
COPY --from=build /app/packages/client/dist ./public
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
