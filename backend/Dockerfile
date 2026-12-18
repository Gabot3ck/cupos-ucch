# Imagen de la API. Se construye desde la raíz del repositorio:
#   docker build -f backend/Dockerfile .

FROM node:26.15.1-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY compartido/package.json compartido/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace @cupos/compartido --workspace @cupos/backend --include-workspace-root
COPY compartido compartido
COPY backend backend
RUN npm run build -w @cupos/backend

FROM node:26.15.1-alpine
ENV NODE_ENV=production \
    PUERTO=3000 \
    DATOS_DIR=/app/datos
WORKDIR /app
COPY package.json package-lock.json ./
COPY compartido/package.json compartido/
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev --workspace @cupos/compartido --workspace @cupos/backend \
    && npm cache clean --force
COPY --from=build /app/compartido/dist compartido/dist
COPY --from=build /app/backend/dist backend/dist
COPY backend/sql/migraciones backend/sql/migraciones
COPY datos datos
USER node
WORKDIR /app/backend
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/salud > /dev/null || exit 1
# Migra y carga los datos originales (idempotente) antes de atender.
CMD ["sh", "-c", "node dist/cli/preparar-db.js && exec node dist/servidor.js"]
