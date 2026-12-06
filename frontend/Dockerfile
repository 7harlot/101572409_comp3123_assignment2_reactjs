# Two stages: build the React app with Node, then serve the static files with nginx.
# The final image contains no Node, no source and no node_modules: just HTML/CSS/JS + nginx.

# ---------- Stage 1: build ----------
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Vite bakes VITE_* variables into the JavaScript at build time, so the API URL is a build argument
# (set in docker-compose.yml). It's the URL the BROWSER uses, so it's localhost, not "backend".
ARG VITE_API_URL=http://localhost:3000
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---------- Stage 2: serve ----------
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
