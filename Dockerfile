# AoP shell (Node.js). Build context: this repository.

# The single-page application, built with the development dependencies.
FROM node:23-alpine AS web
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY vite.config.mjs tailwind.config.js postcss.config.js ./
COPY src/screens.json src/bootstrap-layout.json ./src/
COPY web ./web
RUN npm run build

# The server, with the production dependencies and the built application.
FROM node:23-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
ENV NODE_ENV=production
COPY src ./src
COPY public ./public
COPY --from=web /app/dist ./dist
EXPOSE 8080
CMD ["node", "src/server.js"]
