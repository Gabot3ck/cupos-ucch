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
