# Multi-stage image: build Vue assets and install native API dependencies
FROM node:20-bookworm AS build
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ pkg-config libcairo2-dev libpango1.0-dev \
    libjpeg-dev libgif-dev librsvg2-dev libpixman-1-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build/api
COPY api/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

WORKDIR /build/frontend
COPY frontend/package*.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM node:20-bookworm-slim AS runtime
ENV NODE_ENV=production \
    STORAGE_PATH=/data \
    CONFIG_PATH=/data/config \
    MEDIA_PATH=/data \
    SERVER_PORT=3000
RUN apt-get update && apt-get install -y --no-install-recommends \
    libcairo2 libpango-1.0-0 libjpeg62-turbo libgif7 librsvg2-2 libpixman-1-0 \
    && rm -rf /var/lib/apt/lists/* \
    && mkdir -p /data/config
WORKDIR /app
COPY --from=build /build/api/node_modules ./api/node_modules
COPY api/ ./api/
COPY package.json ./package.json
COPY --from=build /build/frontend/dist ./frontend
COPY .build/entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh && mkdir -p /data/config
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/api/status/auth',r=>process.exit(r.statusCode<500?0:1)).on('error',()=>process.exit(1))"
ENTRYPOINT ["/app/entrypoint.sh"]
