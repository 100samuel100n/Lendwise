# Build from the monorepo root:  docker build -f apps/api/Dockerfile -t lending-api .
FROM node:20-bookworm-slim AS build
WORKDIR /repo
RUN apt-get update && apt-get install -y --no-install-recommends openssl python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN npm install --workspaces --include-workspace-root --no-audit --no-fund
RUN npm run build:packages && npm run build -w @lending/api

FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /repo
RUN apt-get update && apt-get install -y --no-install-recommends openssl tini && rm -rf /var/lib/apt/lists/* && useradd -r -u 10001 app
COPY --from=build /repo /repo
USER app
WORKDIR /repo/apps/api
EXPOSE 4000
ENTRYPOINT ["/usr/bin/tini","--"]
# API:    node -r ./dist/tracing.js dist/main.js     Worker: node dist/worker.js
CMD ["node","-r","./dist/tracing.js","dist/main.js"]
