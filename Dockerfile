FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY server ./server
COPY src/sim ./src/sim
CMD ["node", "server/index.mjs"]
