# Single container: Next.js app + Hocuspocus sync server on one port.
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx next typegen && npm run build && npm prune --omit=dev && npm install --no-save tsx

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
COPY --from=build /app ./
# SQLite lives here; mount a persistent volume at /data.
VOLUME /data
EXPOSE 3000
CMD ["node", "--import", "tsx", "server/index.ts"]
