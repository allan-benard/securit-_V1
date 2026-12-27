# API image: production dependencies only, no install scripts, non-root.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force

COPY src ./src
COPY scripts ./scripts
COPY db/demo-challenges.json ./db/demo-challenges.json

USER node
EXPOSE 4000
CMD ["node", "src/server.js"]
