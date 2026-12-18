# Imagen del frontend: archivos estáticos servidos por Nginx en el puerto 8080.
# Se construye desde la raíz del repositorio: docker build -f frontend/Dockerfile .

FROM node:26.15.1-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY compartido/package.json compartido/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace @cupos/compartido --workspace @cupos/frontend --include-workspace-root
COPY compartido compartido
COPY frontend frontend
RUN npm run build -w @cupos/frontend

FROM nginx:1.29-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ > /dev/null || exit 1
