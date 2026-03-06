FROM node:24-bookworm-slim AS base

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends libaio1 \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS build

COPY . .

RUN pnpm build

RUN ORACLEDB_DIR="$(node -p "require('node:path').dirname(require.resolve('oracledb/package.json'))")" \
  && mkdir -p /app/.output/server/node_modules/oracledb \
  && cp -R "$ORACLEDB_DIR/build" /app/.output/server/node_modules/oracledb/build

RUN pnpm prune --prod --ignore-scripts

FROM ghcr.io/oracle/oraclelinux9-instantclient:19 AS instantclient

FROM node:24-bookworm-slim AS runtime

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends libaio1 libnsl2 \
  && rm -rf /var/lib/apt/lists/*

COPY --from=instantclient /usr/lib/oracle /usr/lib/oracle

COPY --from=build /app/.output ./.output
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json

RUN ORACLE_LIB_DIR="$(find /usr/lib/oracle -path '*/client64/lib' | head -n 1)" \
  && test -n "$ORACLE_LIB_DIR" \
  && mkdir -p /opt/oracle \
  && ln -s "$ORACLE_LIB_DIR" /opt/oracle/instantclient \
  && printf '%s\n' "$ORACLE_LIB_DIR" > /etc/ld.so.conf.d/oracle-instantclient.conf \
  && ldconfig \
  && mkdir -p /data \
  && chown -R 1000:1000 /app /data

ENV NODE_ENV=production
ENV NITRO_HOST=0.0.0.0
ENV NITRO_PORT=3000
ENV LD_LIBRARY_PATH=/opt/oracle/instantclient

EXPOSE 3000

USER 1000:1000

CMD ["node", ".output/server/index.mjs"]
