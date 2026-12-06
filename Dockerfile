# syntax=docker/dockerfile:1

# ---------- Etapa 1: compilar la app Angular ----------
FROM node:22-alpine AS build
WORKDIR /app

# Instala dependencias primero para aprovechar la caché de capas
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm test && npm run build

# ---------- Etapa 2: servir con Nginx ----------
FROM nginx:1.27-alpine AS runtime

# Plantilla: BACKEND_URL se reemplaza al iniciar el contenedor (envsubst de la imagen oficial)
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/maracuya-web/browser /usr/share/nginx/html

ENV BACKEND_URL=http://backend:8080
EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1/healthz || exit 1
