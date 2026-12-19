FROM oven/bun:1.4.5 AS bun
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node prisma.config.ts tsconfig.json index.ts ./
COPY --chown=node:node src ./src
RUN ./node_modules/.bin/prisma generate
ENV NODE_ENV=production PORT=4100
EXPOSE 4100
CMD ["bun", "index.ts"]
