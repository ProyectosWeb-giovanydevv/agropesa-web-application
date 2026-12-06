# syntax=docker/dockerfile:1

# ---------- Stage 1: build the Angular app ----------
FROM node:22-alpine AS build
WORKDIR /app

# Install dependencies first to take advantage of the layer cache
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm test && npm run build

# ---------- Stage 2: serve with Nginx ----------
FROM nginx:1.31-alpine AS runtime

# Template: BACKEND_URL is substituted when the container starts (envsubst from the official image)
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/agropesa-web/browser /usr/share/nginx/html

ENV BACKEND_URL=http://backend:8080
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1/healthz || exit 1
