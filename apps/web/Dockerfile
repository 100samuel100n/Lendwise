# Build from the monorepo root:  docker build -f apps/web/Dockerfile -t lending-web .
FROM node:20-bookworm-slim AS build
WORKDIR /repo
COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages ./packages
COPY apps/web ./apps/web
RUN npm install --workspaces --include-workspace-root --no-audit --no-fund
# Next.js evaluates rewrites at BUILD time: the API address must be known here.
ARG API_URL
ARG NEXT_PUBLIC_COOKIE_PREFIX
ARG NEXT_PUBLIC_BRAND_NAME
ENV API_URL=$API_URL NEXT_PUBLIC_COOKIE_PREFIX=$NEXT_PUBLIC_COOKIE_PREFIX NEXT_PUBLIC_BRAND_NAME=$NEXT_PUBLIC_BRAND_NAME
RUN npm run build:packages && npm run build -w @lending/web

FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN useradd -r -u 10001 app
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/public ./apps/web/public
USER app
ENV PORT=3000 HOSTNAME=0.0.0.0
EXPOSE 3000
CMD ["node","apps/web/server.js"]
