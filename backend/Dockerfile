# Backend image: Node 22 on Alpine Linux (small base image)
FROM node:22-alpine

# NODE_ENV=production makes Express skip dev-only behaviour
ENV NODE_ENV=production
WORKDIR /app

# Copy only the package files first: Docker caches this layer, so `npm ci` reruns
# only when dependencies change, not on every code edit
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Now the source code (.dockerignore keeps out node_modules, .env, logs, uploads)
COPY . .

# Run as the unprivileged "node" user (built into the image), not root.
# It needs to own logs/ and uploads/ to write to them.
RUN mkdir -p logs uploads && chown -R node:node logs uploads
USER node

EXPOSE 3000

# Docker marks the container unhealthy if /health stops answering 200
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health > /dev/null || exit 1

CMD ["node", "server.js"]
