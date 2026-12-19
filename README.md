# Cupos que no se pierden

Herramienta para que una secretaria de admisión registre qué pasa con cada cita y
ofrezca cada cupo liberado por un no-show a la persona correcta de la lista de
espera, sabiendo por qué es ella. Challenge de la Clínica UC Christus.

> [!NOTE]
> En construcción. Este README se completa antes de la entrega (22-12-2026) con
> cómo ejecutar, decisiones, lo que quedó fuera y cómo se usó y validó la IA.

## Documentos

| Documento | Contenido |
|---|---|
| [`No-show_cupos_que_no_se_pierden.md`](No-show_cupos_que_no_se_pierden.md) | Enunciado del challenge |
| [`docs/superpowers/specs/2026-12-17-cupos-no-show-design.md`](docs/superpowers/specs/2026-12-17-cupos-no-show-design.md) | Diseño: reglas, datos, API, pantallas, pruebas y despliegue |
| [`deploy/VPS.md`](deploy/VPS.md) | Guía del VPS de la demo, con verificación por paso |
| [`datos/`](datos/) | Datos ficticios entregados por el challenge |

## Stack

Node 26.15.1 (LTS), TypeScript, Express 5.3.0, PostgreSQL, React 19, Vite,
Tailwind 4, Vitest, Playwright. Documentación de la API con Swagger en `/api/docs`.

Monorepo con npm workspaces: `backend/` (API independiente), `frontend/`,
`compartido/` (esquemas y tipos) y `e2e/`.

## Levantar en local

Requisitos: Node 26.15.1 (`.nvmrc`) y Docker Desktop.

```bash
npm install
npm run db:levantar                    # PostgreSQL en 127.0.0.1:15432
npm run db:preparar -w @cupos/backend  # migraciones y datos originales
npm run dev -w @cupos/backend          # API en http://localhost:3000 · Swagger en /api/docs
npm run dev -w @cupos/frontend         # interfaz en http://localhost:5173
```

`npm run dev` y `db:preparar` toman la configuración de `.env` si existe; sin
él, copia `.env.example` como `.env`.

Pruebas:

```bash
npm test                                   # unidad (compartido, backend, frontend)
npm run test:integracion -w @cupos/backend # contra PostgreSQL (requiere db:levantar)
npm run test:cobertura -w @cupos/backend   # todo el backend con cobertura ≥ 80 %
```

Las mismas imágenes del VPS se prueban en local con
`docker compose -f docker-compose.prod.yml --env-file <archivo> up -d --build --wait`.
GitHub Actions corre tipos, pruebas y la construcción de imágenes en cada pull
request a `develop` y `main`.

## Rendimiento con 5.000 personas

Medido el 19-12-2026 en un notebook (Intel Core Ultra 7 155U) con PostgreSQL 18 en
Docker: una demo con 5.000 personas más en la lista de Cardiología y 1.000 citas
activas de ellas. Se midió la petición completa por HTTP, 20 veces.

| `GET /api/cupos/CIT-0068/candidatos` | Tiempo |
|---|---|
| Mediana | 20,3 ms |
| p95 | 23,1 ms |

La consulta de la lista tarda 0,6 ms; el resto es ordenar, revisar las reglas y
enviar unas 5.000 personas en JSON. En esta medición PostgreSQL leyó la tabla
completa en vez de usar un índice, porque la consulta devuelve la mayoría de sus
filas. Para repetirla:

```bash
npm run test:integracion -w @cupos/backend # prepara la base de pruebas
npx tsx backend/scripts/medir-5000.ts
```

**El problema de fondo no es la velocidad, es la equidad.** Con prioridad
estricta (R3), mientras sigan llegando personas de prioridad Alta, alguien de
prioridad Baja puede no ser llamado nunca. La herramienta cumple R3 tal cual y
muestra los días de espera; cambiar la regla es una decisión clínica, no técnica.

## Despliegue

VPS **nuevo** en Contabo (Ubuntu 24.04) con Docker, Nginx y Let's Encrypt, sin
dominio propio: el nombre sale de la IP con [sslip.io](https://sslip.io). Nginx
envía `/api` a la API y el resto al frontend. Pasos y verificaciones en
[`deploy/VPS.md`](deploy/VPS.md); `deploy/verificar-vps.sh` revisa el servidor
completo.

## Ramas

Se usa **Git Flow**:

| Rama | Uso | Nace de | Se une a |
|---|---|---|---|
| `main` | Lo que está desplegado en el VPS. Cada merge lleva un tag `vX.Y.Z` | — | — |
| `develop` | Integración: siempre compila y pasa las pruebas | `main` | — |
| `feature/<tema>` | Una funcionalidad (ej. `feature/lista-espera`) | `develop` | `develop` |
| `release/X.Y.Z` | Preparar una versión: solo ajustes y README | `develop` | `main` y `develop` |
| `hotfix/X.Y.Z` | Corrección urgente de lo desplegado | `main` | `main` y `develop` |

- Las uniones usan `--no-ff`, para que el historial muestre cada funcionalidad.
- Mensajes de commit con [Conventional Commits](https://www.conventionalcommits.org/es/)
  (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
- Una rama se une solo si sus pruebas pasan.
