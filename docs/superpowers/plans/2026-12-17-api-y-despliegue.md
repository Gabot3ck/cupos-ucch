# Plan 1: API y despliegue — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Monorepo con la API completa (R1 a R7, CA1 a CA5, panel y recordatorios), documentada con Swagger, probada contra PostgreSQL y desplegable en el VPS con Docker Compose, más una página mínima del frontend.

**Architecture:** npm workspaces con `compartido/` (esquemas zod), `backend/` (Express, módulos con `dominio/` puro, `datos.ts` con SQL, `servicio.ts` con transacciones y `rutas.ts`) y `frontend/` (Vite + React, solo una página en este plan). Todo dato de trabajo lleva `demo_id`; las garantías de R4, R5 y R6 viven también en la base. Las pantallas son el Plan 2, después de elegir el estilo visual con el usuario.

**Tech Stack:** Node 26.15.1, TypeScript ^7.1.2, Express 5.3.0, zod ^4.6.7, `@asteasolutions/zod-to-openapi` ^9.3.0, `swagger-ui-express` ^5.0.1, `pg` ^8.23.1, `express-rate-limit` ^8.7.6, PostgreSQL 18 (`postgres:18-alpine`), Vitest ^5.1.2, Supertest ^7.3.2, Vite ^8.4.4, React 19.3, Tailwind 4.3, Testing Library, Docker Compose, `nginx:1.29-alpine`.

**Spec:** `docs/superpowers/specs/2026-12-17-cupos-no-show-design.md` (léelo completo antes de empezar). Datos en `datos/`; contrato del servidor en `deploy/VPS.md`.

## Global Constraints

- Node **26.15.1** en `.nvmrc`, en `engines` (`"node": "26.15.1"`) y en las imágenes Docker (`node:26.15.1-alpine`).
- Express **5.3.0** exacto. zod 4 (lo exige `zod-to-openapi` 9).
- TypeScript estricto (`strict`, `noUncheckedIndexedAccess`), ESM (`"type": "module"`, `module: NodeNext`).
- **Funcional, sin clases.** Datos como tipos inmutables (`readonly`). Dependencias (pool, config) se pasan por parámetro.
- Nombres de dominio en español (tablas, columnas, funciones, rutas). Columnas SQL en `snake_case`, TypeScript en `camelCase`.
- Horas de la agenda y de la hora simulada: **locales de Chile, sin zona horaria**. En TypeScript son `HoraLocal` (`"YYYY-MM-DDTHH:mm"`) y `Fecha` (`"YYYY-MM-DD"`). En PostgreSQL son `timestamp` (sin zona) y `date`. Nunca pasan por `Date` con zona. Hora real: `timestamptz default now()`.
- Errores HTTP: cuerpo `{ codigo, regla, mensaje }`. 400 datos inválidos, 404 no existe, 409 una regla lo impide, 429 límite de demos, 503 base caída. El `mensaje` dice qué hacer, en español.
- Toda ruta salvo `GET /api/salud`, `POST /api/demos`, `GET /api/catalogos`, `/api/docs` y `/api/openapi.json` exige la cabecera `X-Demo-Id`. Las escrituras llevan `secretariaId` en el cuerpo.
- Toda ruta se declara con `definirRuta` (Tarea 6), así aparece en Swagger.
- Antes de escribir o cambiar SQL, carga el skill `supabase-postgres-best-practices`.
- Pruebas con Vitest. Cobertura mínima **80 %** (líneas, ramas, funciones, sentencias) en `backend/` y `frontend/`.
- Git Flow: cada grupo de tareas va en su rama `feature/*` desde `develop`. Commits libres en `feature/*` con Conventional Commits y la línea `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. **Unir a `develop` o `main` requiere aprobación del usuario** (`git merge --no-ff`). El push lo hace el usuario.
- Nunca leer ni escribir `.env`. Solo `.env.example` y `.env.production.example`.

## Review Focus

1. **Horas con zona o formato ajeno** (`2026-12-17T10:00:00Z`, `17-12-2026 10:00`) → 400 que muestra el formato esperado; nunca se corre la hora por zona horaria, ni con `TZ=America/Santiago` en el proceso. Prueba en la Tarea 7.
2. **`X-Demo-Id` ausente, mal formado o de una demo que no existe** → 400 o 404 `DEMO_NO_EXISTE`, nunca 500. Prueba en la Tarea 7.
3. **Doble clic o dos secretarias respondiendo la misma oferta** → una gana, la otra recibe 409 `OFERTA_YA_RESPONDIDA`, y se crea una sola oferta siguiente. Prueba en la Tarea 15.
4. **Usar un `cita_id` u `oferta_id` que existe en otra demo** → 404, sin leer ni tocar la otra demo. Prueba en las Tareas 14 y 15.
5. **Cancelar sin motivo, con un estado desconocido o con una secretaria inexistente** → 400 que lista los valores válidos. Prueba en la Tarea 14.

---

## Estructura de archivos

```
package.json              workspaces, scripts raíz, engines
.nvmrc                    26.15.1
tsconfig.base.json        opciones comunes
docker-compose.yml        PostgreSQL local para desarrollo y pruebas (127.0.0.1:55432)
docker-compose.prod.yml   api, web y db para el VPS
.env.example              variables de desarrollo (sin secretos reales)
.env.production.example   plantilla del VPS
.github/workflows/ci.yml  pruebas en cada PR a develop y main

compartido/src/
  index.ts                re-exporta todo
  comunes.ts              HoraLocal, Fecha, enums, ErrorApi
  api.ts                  esquemas de peticiones y respuestas de cada ruta

backend/
  Dockerfile
  sql/init/01-rol-app.sh          crea el rol cupos_app y la base cupos_test
  sql/migraciones/001_esquema.sql tablas, claves e índices
  sql/migraciones/002_garantias.sql btree_gist, exclusiones, triggers, permisos
  scripts/medir-5000.ts
  src/
    servidor.ts            arranque
    app.ts                 crearApp
    config.ts              leerConfig
    cli/preparar-db.ts     migrar + semilla (al iniciar el contenedor)
    db/pool.ts             crearPool, conTransaccion, parsers de tipos
    db/migrar.ts
    db/semilla/leer.ts     lectura y validación de CSV (pura)
    db/semilla/cargar.ts   inserción
    dominio/tiempo.ts      aritmética de HoraLocal y Fecha
    dominio/resultado.ts   Resultado, ErrorRegla, exito, fallo
    http/openapi.ts        registro OpenAPI y definirRuta
    http/errores.ts        manejador de errores y traducción de errores de pg
    http/demo.ts           middleware X-Demo-Id
    modulos/<modulo>/      dominio/ (puro), datos.ts, servicio.ts, rutas.ts
    aceptacion.test.ts     CA1, CA3, CA4, CA5 y ejemplos con los archivos
  test/                    pruebas de integración (*.int.test.ts) y ayudantes

frontend/                  Vite + React + Tailwind, una página, Dockerfile y nginx.conf
```

Módulos: `salud`, `demos`, `reloj`, `catalogos`, `citas`, `cupos`, `ofertas`, `panel`, `recordatorios`.

---

## Rama `feature/base-monorepo` (Tareas 1 y 2)

### Tarea 1: Monorepo, `compartido` y configuración del backend

**Files:**
- Create: `package.json`, `.nvmrc`, `tsconfig.base.json`, `.env.example`
- Create: `compartido/package.json`, `compartido/tsconfig.json`, `compartido/src/{index,comunes,api}.ts`, `compartido/src/comunes.test.ts`
- Create: `backend/package.json`, `backend/tsconfig.json`, `backend/tsconfig.build.json`, `backend/vitest.config.ts`, `backend/src/config.ts`, `backend/src/config.test.ts`

**Interfaces:**
- Produces (`@cupos/compartido`):
  - `HoraLocal = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)`, `Fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)`, ambos con `refine` que rechaza fechas imposibles (`2026-02-30`).
  - `EstadoCita = z.enum(['agendada','confirmada','llego','atendida','cancelada','no_asistio'])`
  - `MotivoCancelacion = z.enum(['aviso_paciente','salud','transporte','otro'])`; `MotivoRegistrado = MotivoCancelacion | 'sin_informacion'`
  - `Respuesta = z.enum(['acepta','rechaza','no_contesta'])`
  - `EstadoCupo = z.enum(['libre','en_oferta','recuperado','sin_candidatos','vencido'])`
  - `Prioridad = z.enum(['Alta','Media','Baja'])`
  - `ErrorApi = z.object({ codigo: z.string(), regla: z.string(), mensaje: z.string() })`
  - Tipos inferidos con el mismo nombre (`type HoraLocal = z.infer<typeof HoraLocal>`).
  - `api.ts` empieza vacío; cada tarea de rutas agrega sus esquemas ahí.
- Produces (backend): `leerConfig(env: NodeJS.ProcessEnv): Config` con `Config = { puerto: number; databaseUrl: string; databaseUrlAdmin: string; datosDir: string; limiteDemosPorHora: number; confiarEnProxy: boolean }`. Variables: `PUERTO` (3000), `DATABASE_URL`, `DATABASE_URL_ADMIN`, `DATOS_DIR` (`../datos`), `LIMITE_DEMOS_POR_HORA` (30), `CONFIAR_EN_PROXY` (`"1"` → true, por defecto false).

`compartido` se compila con `tsc` a `dist/` y su `package.json` exporta `"."` → `{ "types": "./dist/index.d.ts", "import": "./dist/index.js" }`. Los scripts `pretest`, `predev`, `prebuild` y `pretypecheck` de `backend` y `frontend` ejecutan `npm run build -w compartido`.

Scripts raíz: `test` (todos los workspaces), `typecheck`, `db:levantar` (`docker compose up -d db --wait`). Backend: `dev` (`tsx watch src/servidor.ts`), `build`, `start`, `test` (proyecto `unit`), `test:integracion` (proyecto `integracion`), `test:cobertura` (ambos proyectos con `--coverage`), `typecheck`, `db:preparar` (`tsx src/cli/preparar-db.ts`).

`backend/vitest.config.ts`: proyectos `unit` (`src/**/*.test.ts`) e `integracion` (`test/**/*.int.test.ts`, `globalSetup: test/preparar-db.ts`, `testTimeout: 20000`). Cobertura v8 sobre `src/**/*.ts`, excluye `*.test.ts`, `servidor.ts` y `cli/`, umbral 80 en las cuatro métricas.

- [ ] **Step 1: Crear la estructura y las pruebas de `comunes.ts` y `config.ts`**

```ts
// compartido/src/comunes.test.ts
expect(HoraLocal.safeParse('2026-12-17T10:00').success).toBe(true);
expect(HoraLocal.safeParse('2026-12-17T10:00:00Z').success).toBe(false);
expect(HoraLocal.safeParse('2026-12-17 10:00').success).toBe(false);
expect(Fecha.safeParse('2026-02-30').success).toBe(false);
expect(EstadoCita.options).toEqual(['agendada','confirmada','llego','atendida','cancelada','no_asistio']);

// backend/src/config.test.ts
const base = { DATABASE_URL: 'postgres://a', DATABASE_URL_ADMIN: 'postgres://b' };
expect(leerConfig(base)).toEqual({ puerto: 3000, databaseUrl: 'postgres://a', databaseUrlAdmin: 'postgres://b',
  datosDir: '../datos', limiteDemosPorHora: 30, confiarEnProxy: false });
expect(leerConfig({ ...base, CONFIAR_EN_PROXY: '1', PUERTO: '4000' })).toMatchObject({ puerto: 4000, confiarEnProxy: true });
expect(() => leerConfig({})).toThrow(/DATABASE_URL/);
```

- [ ] **Step 2: `npm install` y correr las pruebas.** Run: `npm test`. Expected: FAIL (funciones no definidas).
- [ ] **Step 3: Implementar `comunes.ts` y `leerConfig` (valida con zod y lanza un error que nombra cada variable faltante).**
- [ ] **Step 4: Verificar.** Run: `npm test && npm run typecheck`. Expected: PASS, sin errores de tipos.
- [ ] **Step 5: Commit** `chore: monorepo con compartido y configuración del backend`

### Tarea 2: Página mínima del frontend

**Files:**
- Create: `frontend/package.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts`, `frontend/index.html`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/App.test.tsx`, `frontend/src/estilos.css`, `frontend/src/test/setup.ts`

**Interfaces:**
- Consumes: nada de la API todavía.
- Produces: `npm run build -w frontend` genera `frontend/dist/`. `vite.config.ts` envía `/api` a `http://localhost:3000` en desarrollo.

`index.html`: `<html lang="es-CL">`, `<title>Cupos que no se pierden</title>`, `<meta name="robots" content="noindex, nofollow">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`. Vitest con `jsdom`, `@testing-library/jest-dom`, cobertura con umbral 80 (excluye `main.tsx`).

- [ ] **Step 1: Prueba**

```tsx
render(<App />);
expect(screen.getByRole('heading', { level: 1, name: 'Cupos que no se pierden' })).toBeInTheDocument();
expect(screen.getByText('Demo en construcción')).toBeInTheDocument();
expect(screen.getByRole('link', { name: 'Documentación de la API' })).toHaveAttribute('href', '/api/docs');
```

- [ ] **Step 2: Run** `npm test -w frontend`. Expected: FAIL.
- [ ] **Step 3: Implementar `App` con `<main>`, el `h1`, el texto y el enlace (Tailwind, objetivo táctil de 44 px).**
- [ ] **Step 4: Verificar.** Run: `npm test -w frontend && npm run build -w frontend`. Expected: PASS y `frontend/dist/index.html` existe.
- [ ] **Step 5: Commit** `feat(frontend): página mínima de la demo`
- [ ] **Step 6: Pedir al usuario aprobación para unir `feature/base-monorepo` a `develop`.**

---

## Rama `feature/base-datos` (Tareas 3 a 5)

### Tarea 3: PostgreSQL local, migraciones y esquema

**Files:**
- Create: `docker-compose.yml`, `backend/sql/init/01-rol-app.sh`, `backend/sql/migraciones/001_esquema.sql`
- Create: `backend/src/db/pool.ts`, `backend/src/db/migrar.ts`, `backend/src/cli/preparar-db.ts`
- Create: `backend/test/preparar-db.ts`, `backend/test/ayudantes.ts`, `backend/test/esquema.int.test.ts`

**Interfaces:**
- Produces:
  - `crearPool(url: string): pg.Pool`. Al cargar el módulo registra `pg.types.setTypeParser(1114, s => s.slice(0,16).replace(' ', 'T'))` (timestamp → `HoraLocal`) y `setTypeParser(1082, s => s)` (date → `Fecha`).
  - `type Consulta = Pick<pg.PoolClient, 'query'>`
  - `conTransaccion<T>(pool: pg.Pool, fn: (c: Consulta) => Promise<Resultado<T>>): Promise<Resultado<T>>`: `COMMIT` si `ok`, `ROLLBACK` si `ok: false` o si lanza (y relanza).
  - `migrar(pool: pg.Pool, carpeta: string): Promise<string[]>`: aplica en orden los `NNN_*.sql` que no estén en la tabla `migraciones(nombre text primary key, aplicada timestamptz default now())`, cada uno en su transacción; devuelve los aplicados.
  - `test/ayudantes.ts`: `poolPrueba()` (rol `cupos_app`, base `cupos_test`) y `poolAdminPrueba()`.
- Crea también `backend/src/dominio/resultado.ts`, que usa todo el dominio:
  - `type ErrorRegla = { readonly codigo: string; readonly regla: string; readonly mensaje: string; readonly http: 400 | 404 | 409 | 429 | 503 }`
  - `type Resultado<T> = { ok: true; valor: T } | { ok: false; error: ErrorRegla }`
  - `exito<T>(valor: T): Resultado<T>`, `fallo(error: ErrorRegla): Resultado<never>`

`docker-compose.yml` (solo desarrollo): servicio `db` con `postgres:18-alpine`, `POSTGRES_USER=cupos_admin`, `POSTGRES_DB=cupos`, contraseñas de solo desarrollo tomadas de `.env.example` con valores por defecto, puerto `127.0.0.1:55432:5432`, volumen en `/var/lib/postgresql` (ruta de la imagen 18), `./backend/sql/init` montado en `/docker-entrypoint-initdb.d:ro` y `healthcheck` con `pg_isready`.

`01-rol-app.sh`: crea el rol `cupos_app` con `LOGIN PASSWORD "$APP_DB_PASSWORD"` y la base `cupos_test` (dueño `cupos_admin`).

`001_esquema.sql`: las tablas de la sección 6 del spec. Columnas y claves que las tareas siguientes usan:

| Tabla | Columnas | Clave primaria y foráneas |
|---|---|---|
| `especialidades` | `codigo int`, `nombre_oficial`, `nombre_corto unique` | `codigo` |
| `centros` | `id`, `nombre`, `codigo_deis`, `region_codigo`, `region_nombre`, `comuna_codigo`, `comuna_nombre` | `id` |
| `secretarias` | `id`, `nombre` | `id` |
| `historial_asistencia` | `id bigint identity`, `paciente_id`, `fecha date`, `estado_final` (check) | `id` |
| `original_citas` | columnas del CSV, con `fecha_hora` como `inicio timestamp`, más `centro_id` | `cita_id` |
| `original_lista_espera` | columnas del CSV | `paciente_id` |
| `demos` | `id uuid default gen_random_uuid()`, `creada timestamptz`, `ahora_sim timestamp`, `siguiente_cita int default 1001` | `id` |
| `citas` | como `original_citas` + `demo_id`, `fin timestamp generated always as (inicio + duracion_min * interval '1 minute') stored`, `cupo_origen_id text null` | `(demo_id, cita_id)`; `(demo_id, cupo_origen_id)` → `cupos` |
| `cupos` | `demo_id`, `cita_id`, `liberado_sim timestamp`, `liberado_real timestamptz` | `(demo_id, cita_id)` → `citas` |
| `cambios_estado` | `demo_id`, `id uuid`, `cita_id`, `de text null`, `a`, `motivo text null` (check `MotivoRegistrado`), `secretaria_id null`, `en_sim`, `en_real` | `(demo_id, id)`; `(demo_id, cita_id)` → `citas` |
| `lista_espera` | como `original_lista_espera` + `demo_id`, `salio_con_cita text null` | `(demo_id, paciente_id)`; `(demo_id, salio_con_cita)` → `citas` |
| `ofertas` | `demo_id`, `id uuid`, `cupo_id`, `paciente_id`, `secretaria_id not null`, `creada_sim`, `creada_real` | `(demo_id, id)`; `unique (demo_id, cupo_id, paciente_id)`; → `cupos`, → `lista_espera` |
| `respuestas_oferta` | `demo_id`, `oferta_id`, `respuesta` (check), `secretaria_id`, `respondida_sim`, `respondida_real` | `(demo_id, oferta_id)` → `ofertas` |

Índices: toda clave foránea compuesta; `lista_espera (demo_id, centro_id, especialidad_codigo)`; `citas (demo_id, paciente_id)`; `citas (demo_id, inicio)`; `ofertas (demo_id, paciente_id)`. Checks de `estado`, `prioridad`, `respuesta` y `motivo` con los valores de `compartido`.

`test/preparar-db.ts` (globalSetup): con `poolAdminPrueba()` hace `DROP SCHEMA public CASCADE; CREATE SCHEMA public;`, corre `migrar` y, desde la Tarea 5, `cargarSemilla`.

- [ ] **Step 1: Prueba de integración**

```ts
// test/esquema.int.test.ts
const tablas = (await poolPrueba().query(`select table_name from information_schema.tables where table_schema='public' order by 1`)).rows.map(r => r.table_name);
expect(tablas).toEqual(expect.arrayContaining(['citas','cupos','cambios_estado','lista_espera','ofertas','respuestas_oferta','demos','especialidades','centros','secretarias','historial_asistencia','original_citas','original_lista_espera','migraciones']));
expect(await migrar(poolAdminPrueba(), carpetaMigraciones)).toEqual([]);   // segunda vez: nada pendiente
// parser: un timestamp vuelve como HoraLocal aunque el proceso tenga otra zona
process.env.TZ = 'America/Santiago';
expect((await poolPrueba().query(`select timestamp '2026-12-17 10:00' as h`)).rows[0].h).toBe('2026-12-17T10:00');
```

Más una prueba unitaria de `conTransaccion` con una `Consulta` falsa: `ok` → `BEGIN`, `COMMIT`; `fallo` → `BEGIN`, `ROLLBACK`; excepción → `ROLLBACK` y relanza.

- [ ] **Step 2: Run** `npm run db:levantar && npm run test:integracion -w backend`. Expected: FAIL.
- [ ] **Step 3: Implementar compose, script de inicio, `001_esquema.sql`, `pool.ts`, `migrar.ts` y `preparar-db.ts`** (`preparar-db` lee la config, migra con `databaseUrlAdmin` y carga la semilla desde la Tarea 5).
- [ ] **Step 4: Verificar.** Run: `npm run test:integracion -w backend && npm test -w backend`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): esquema, migraciones y PostgreSQL local`

### Tarea 4: Garantías en la base (R4, R5, R6 y permisos)

**Files:**
- Create: `backend/sql/migraciones/002_garantias.sql`, `backend/test/garantias.int.test.ts`
- Modify: `backend/test/ayudantes.ts` (agrega `insertarDemoMinima(c): Promise<string>`, que crea una demo vacía, una especialidad, un centro y una secretaria de prueba si no existen, y devuelve el `demo_id`)

**Interfaces:**
- Produces: nombres de restricción que la Tarea 6 traduce a errores HTTP: `citas_box_sin_solape` (R6), `citas_paciente_sin_solape` (R4), `ofertas_un_paciente_por_cupo` (R5), `respuestas_oferta_pkey` (R5).

`002_garantias.sql`:
- `create extension if not exists btree_gist;`
- `citas_box_sin_solape`: `exclude using gist (demo_id with =, centro_id with =, box with =, tsrange(inicio, fin) with &&) where (estado <> 'cancelada')`.
- `citas_paciente_sin_solape`: igual por `demo_id` y `paciente_id`.
- Nombra `ofertas_un_paciente_por_cupo` el `unique` de `ofertas`.
- Función `solo_insercion()` que lanza `'% es de solo inserción (R5)'` y triggers `before update or delete for each row` y `before truncate for each statement` en `ofertas`, `respuestas_oferta` y `cambios_estado`.
- Permisos de `cupos_app`: `usage` en el esquema; `select, insert` en todas las tablas; `update` solo en `demos`, `citas` y `lista_espera`; nada de `delete` ni `truncate`.

- [ ] **Step 1: Pruebas** (todas con `poolPrueba()`, cada una en su propia demo)

```ts
it('R6: dos citas no canceladas no comparten box a la misma hora')        // insert de la segunda → código 23P01, constraint 'citas_box_sin_solape'
it('R6: una cita cancelada no bloquea el box')                             // primera cancelada → la segunda entra
it('R6: intervalos [inicio, fin): 10:00-10:30 y 10:30-11:00 no chocan')
it('R4: un paciente no tiene dos citas que se solapen')                    // 23P01 'citas_paciente_sin_solape'
it('R6 por demo: la misma hora y box en otra demo sí entra')
it('R5: update y delete de ofertas, respuestas_oferta y cambios_estado se rechazan') // incluso con poolAdminPrueba(): mensaje /solo inserción/
it('R5: el rol de la app no puede borrar ni truncar')                      // 42501 con poolPrueba()
it('R5: una persona no recibe dos ofertas del mismo cupo')                 // 23505 'ofertas_un_paciente_por_cupo'
it('una oferta no puede apuntar a un cupo de otra demo')                   // 23503
```

- [ ] **Step 2: Run** `npm run test:integracion -w backend`. Expected: FAIL.
- [ ] **Step 3: Implementar `002_garantias.sql`.**
- [ ] **Step 4: Verificar.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): garantías de R4, R5 y R6 en la base`

### Tarea 5: Carga de datos (semilla)

**Files:**
- Create: `backend/src/db/semilla/leer.ts`, `backend/src/db/semilla/leer.test.ts`, `backend/src/db/semilla/cargar.ts`, `backend/test/semilla.int.test.ts`
- Modify: `backend/src/cli/preparar-db.ts`, `backend/test/preparar-db.ts`

**Interfaces:**
- Produces:
  - `leerDatos(dir: string): Promise<DatosOriginales>` (pura salvo la lectura de archivos) con `DatosOriginales = { centros, especialidades, citas, listaEspera, historial }`. Valida cada fila con zod y lanza un error con archivo, número de fila y campo si algo no cuadra.
  - `parsearCsv(texto: string, separador: ',' | ';'): Record<string,string>[]` (quita BOM; los CSV no traen comillas).
  - `cargarSemilla(pool: pg.Pool, dir: string): Promise<'cargada' | 'ya_existia'>`: en una transacción, solo si `especialidades` está vacía.
  - `SECRETARIAS = [{ id: 'SEC-01', nombre: 'Ana Rojas' }, { id: 'SEC-02', nombre: 'Carla Muñoz' }, { id: 'SEC-03', nombre: 'Daniela Soto' }]` (ficticias).

Reglas de la carga:
- Las especialidades usan el **nombre oficial** de `datos/codigos_n231/especialidad-subespecialidad_medica_v1.0.0.csv` (`;`, BOM) y el nombre corto de `agenda.csv`; falla si un código no existe en la lista N°231.
- Los centros toman los nombres de región y comuna de las listas N°231.
- Toda la agenda es `CEN-01` (`LEEME.txt`).
- `fecha_hora` (`2026-12-16 09:00`) pasa a `inicio`.
- El historial conserva la fila duplicada de PAC-206 (02-11, `asistio`).

- [ ] **Step 1: Pruebas**

```ts
// leer.test.ts (unidad, contra ../datos reales y textos inventados)
const d = await leerDatos(DATOS);
expect([d.citas.length, d.listaEspera.length, d.historial.length, d.centros.length, d.especialidades.length]).toEqual([153, 40, 396, 2, 6]);
expect(d.especialidades.find(e => e.codigo === 48)).toEqual({ codigo: 48, nombreOficial: 'Psiquiatría Adulto', nombreCorto: 'Salud mental' });
expect(d.citas.find(c => c.citaId === 'CIT-0068')).toMatchObject({ inicio: '2026-12-17T10:00', box: 'B1', centroId: 'CEN-01', estado: 'confirmada' });
expect(parsearCsv('\uFEFFCódigo;Valor\n3;Cardiología\n', ';')).toEqual([{ 'Código': '3', Valor: 'Cardiología' }]);
// archivo inválido: prioridad 'Urgente' en la fila 2 → error que menciona 'lista_espera.csv', 'fila 2' y 'prioridad'

// semilla.int.test.ts
expect(await cargarSemilla(poolAdminPrueba(), DATOS)).toBe('ya_existia');   // el globalSetup ya la cargó
// conteos en la base iguales a los de arriba; 3 secretarias
```

- [ ] **Step 2: Run** `npm test -w backend`. Expected: FAIL.
- [ ] **Step 3: Implementar `leer.ts` y `cargar.ts` (inserciones por lotes, una por tabla) y conectarlos a `preparar-db`.**
- [ ] **Step 4: Verificar.** Run: `npm test -w backend && npm run test:integracion -w backend`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(db): carga validada de los CSV y códigos N°231`
- [ ] **Step 6: Pedir aprobación para unir `feature/base-datos` a `develop`.**

---

## Rama `feature/api-base` (Tareas 6 a 8)

### Tarea 6: App Express, errores, salud y Swagger

**Files:**
- Create: `backend/src/app.ts`, `backend/src/servidor.ts`, `backend/src/http/openapi.ts`, `backend/src/http/errores.ts`, `backend/src/http/errores.test.ts`, `backend/src/modulos/salud/rutas.ts`, `backend/test/app.int.test.ts`

**Interfaces:**
- Produces:
  - `crearApp(deps: { pool: pg.Pool; config: Config }): express.Express`: `trust proxy` según `config.confiarEnProxy`, `express.json({ limit: '100kb' })`, montaje de los módulos, `GET /api/openapi.json`, `/api/docs` (swagger-ui-express), 404 `RUTA_NO_EXISTE` para el resto de `/api/*` y el manejador de errores.
  - `test/ayudantes.ts`: `appPrueba(): express.Express` (pool de prueba y config de prueba con `limiteDemosPorHora: 1000`).
  - `definirRuta<P, Q, B, R>(router: express.Router, registro: OpenAPIRegistry, def: { metodo: 'get'|'post'|'put'; ruta: string /* estilo Express, ej. '/api/citas/:id/estado' */; resumen: string; etiqueta: string; conDemo: boolean; params?: ZodType<P>; query?: ZodType<Q>; cuerpo?: ZodType<B>; respuesta: ZodType<R>; estadoExito?: 200 | 201; errores?: Array<400|404|409|429> }, manejador: (entrada: { params: P; query: Q; cuerpo: B; demo: DemoActual | null }) => Promise<Resultado<R>>)`.
    - Registra el path en OpenAPI (convierte `:id` a `{id}`, agrega la cabecera `X-Demo-Id` si `conDemo` y documenta `ErrorApi` para cada código de `errores`).
    - Valida `params`, `query` y `cuerpo`. Si fallan, responde 400 `DATOS_INVALIDOS` con regla `ENTRADA` y un mensaje que nombra el campo y los valores válidos.
    - Si `conDemo`, usa el middleware de la Tarea 7 (en esta tarea deja el parámetro y `DemoActual = { id: string; ahora: HoraLocal }`).
    - Responde `ok` con `estadoExito` (200 por defecto) y `fallo` con `error.http` y el cuerpo sin `http`.
  - `crearRegistro(): OpenAPIRegistry` y `generarDocumento(registro): OpenAPIObject` (OpenAPI 3.1, título «Cupos que no se pierden — API», versión del `package.json`).
  - `traducirErrorPg(e: unknown): ErrorRegla | null`:
    - `23P01` + `citas_box_sin_solape` → `BOX_OCUPADO`, R6.
    - `23P01` + `citas_paciente_sin_solape` → `PACIENTE_CON_CITA`, R4.
    - `23505` + `ofertas_un_paciente_por_cupo` → `OFERTA_DUPLICADA`, R5.
    - `23505` + `respuestas_oferta_pkey` → `OFERTA_YA_RESPONDIDA`, R5.
    - Todos con 409. Cualquier otro error → `null`, y el manejador responde 500 `ERROR_INTERNO` sin detalles técnicos y lo registra con `console.error`.
- `GET /api/salud` → 200 `{ estado: 'ok', base: 'ok' }` o 503 `{ estado: 'error', base: 'error' }` si `select 1` falla.

- [ ] **Step 1: Pruebas**

```ts
// app.int.test.ts
await request(app).get('/api/salud').expect(200, { estado: 'ok', base: 'ok' });
const doc = (await request(app).get('/api/openapi.json').expect(200)).body;
expect(doc.openapi).toMatch(/^3\.1/);
expect(doc.paths['/api/salud'].get).toBeDefined();
await request(app).get('/api/docs/').expect(200).expect('content-type', /html/);
await request(app).get('/api/no-existe').expect(404).expect(r => expect(r.body.codigo).toBe('RUTA_NO_EXISTE'));
// salud con un pool que falla → 503
// errores.test.ts: cada caso de traducirErrorPg, incluido null para un error cualquiera
```

- [ ] **Step 2: Run** las pruebas. Expected: FAIL.
- [ ] **Step 3: Implementar** (`servidor.ts`: `leerConfig(process.env)`, `crearPool`, `crearApp`, `listen`, cierre ordenado con `SIGTERM`).
- [ ] **Step 4: Verificar.** Expected: PASS. Run manual: `npm run dev -w backend` y abrir `http://localhost:3000/api/docs`.
- [ ] **Step 5: Commit** `feat(api): app, errores, salud y Swagger`

### Tarea 7: Demos y reloj

**Files:**
- Create: `backend/src/dominio/tiempo.ts`, `backend/src/dominio/tiempo.test.ts`
- Create: `backend/src/http/demo.ts`, `backend/src/modulos/demos/{datos,servicio,rutas}.ts`
- Create: `backend/src/modulos/reloj/{dominio,dominio.test,servicio,rutas}.ts`
- Create: `backend/test/demos.int.test.ts`
- Modify: `compartido/src/api.ts`, `backend/src/app.ts`

**Interfaces:**
- Produces (`dominio/tiempo.ts`, usado por todo el dominio):
  - `aMinutos(h: HoraLocal): number` (con `Date.UTC`, sin zona), `desdeMinutos(m: number): HoraLocal`
  - `fechaDe(h: HoraLocal): Fecha`, `sumarDias(f: Fecha, n: number): Fecha`, `diasEntre(desde: Fecha, hasta: Fecha): number`
  - `type Intervalo = { readonly inicio: HoraLocal; readonly fin: HoraLocal }`; `seSolapan(a: Intervalo, b: Intervalo): boolean` (semiabiertos)
- Produces (reloj): `HORA_INICIAL = '2026-12-16T12:00'`, `HORA_MAXIMA = '2026-12-18T18:00'`; `validarNuevaHora(actual: HoraLocal, nueva: HoraLocal): Resultado<HoraLocal>`. Errores:
  - `RELOJ_ATRAS`: regla `RELOJ`, 409, mensaje «La hora simulada solo avanza. Para volver atrás, empieza una demo nueva.»
  - `RELOJ_FUERA_DE_RANGO`: regla `RELOJ`, 409, menciona «18-12 18:00».
  - Igual a la actual → `ok`.
- Produces (demos):
  - `crearDemo(pool): Promise<{ demoId: string; ahora: HoraLocal }>`. En una transacción:
    - inserta la demo con `ahora_sim = HORA_INICIAL`;
    - copia `original_citas` y `original_lista_espera`;
    - para cada original `cancelada` con `liberaCupo(inicio, HORA_INICIAL)`, crea un `cupos` con `liberado_sim = HORA_INICIAL` y un `cambios_estado` (`de` null, `a` 'cancelada', `motivo` 'sin_informacion', `secretaria_id` null, `en_sim = HORA_INICIAL`).
    - `liberaCupo` es de la Tarea 11. Créalo ya en `modulos/citas/dominio/liberacion.ts` con su prueba de bordes, y la Tarea 11 solo la amplía.
  - Middleware `cargarDemo(pool)`:
    - Sin cabecera o con un valor que no es UUID → 400 `DEMO_INVALIDA` («Falta la cabecera X-Demo-Id con el identificador de la demo»).
    - UUID que no existe → 404 `DEMO_NO_EXISTE` («Esta demo no existe. Empieza una nueva.»).
    - Si existe, deja `DemoActual` disponible.
  - Límite de `POST /api/demos` con `express-rate-limit`: `windowMs` 1 h, `limit = config.limiteDemosPorHora`, clave por IP. Responde 429 `DEMASIADAS_DEMOS`, regla `DEMO`, mensaje «Se crearon muchas demos desde esta red. Espera un momento o abre el enlace de "Compartir esta demo".»
  - Rutas:
    - `POST /api/demos` → 201 `{ demoId, ahora }`.
    - `GET /api/reloj` → `{ ahora, minimo: HORA_INICIAL, maximo: HORA_MAXIMA }`.
    - `PUT /api/reloj`, cuerpo `{ ahora: HoraLocal }` → la misma respuesta. Actualiza `demos.ahora_sim` con `select ... for update`.

- [ ] **Step 1: Pruebas**

```ts
// tiempo.test.ts
expect(aMinutos('2026-12-17T10:00') - aMinutos('2026-12-17T09:00')).toBe(60);
expect(desdeMinutos(aMinutos('2026-12-31T23:30') + 60)).toBe('2027-01-01T00:30');
expect(sumarDias('2026-12-16', -90)).toBe('2026-09-17');
expect(diasEntre('2026-11-28', '2026-12-16')).toBe(18);
expect(seSolapan({ inicio: '2026-12-17T10:00', fin: '2026-12-17T10:30' }, { inicio: '2026-12-17T10:30', fin: '2026-12-17T11:00' })).toBe(false);
expect(seSolapan({ inicio: '2026-12-17T10:00', fin: '2026-12-17T10:30' }, { inicio: '2026-12-17T10:15', fin: '2026-12-17T10:45' })).toBe(true);
// con process.env.TZ = 'America/Santiago' los resultados no cambian

// reloj/dominio.test.ts
expect(validarNuevaHora('2026-12-16T12:00', '2026-12-16T11:59')).toMatchObject({ ok: false, error: { codigo: 'RELOJ_ATRAS' } });
expect(validarNuevaHora('2026-12-16T12:00', '2026-12-18T18:01')).toMatchObject({ ok: false, error: { codigo: 'RELOJ_FUERA_DE_RANGO' } });
expect(validarNuevaHora('2026-12-16T12:00', '2026-12-18T18:00')).toEqual({ ok: true, valor: '2026-12-18T18:00' });

// demos.int.test.ts
const { demoId, ahora } = (await request(app).post('/api/demos').expect(201)).body;
expect(ahora).toBe('2026-12-16T12:00');
// en la base: 153 citas y 40 en lista para esa demo; cupos = ['CIT-0052','CIT-0092','CIT-0097','CIT-0146','CIT-0148']
await request(app).put('/api/reloj').set('X-Demo-Id', demoId).send({ ahora: '2026-12-17T09:30' }).expect(200);
// otra demo nueva sigue en 2026-12-16T12:00 (aislamiento)
await request(app).get('/api/reloj').expect(400);                                    // sin cabecera
await request(app).get('/api/reloj').set('X-Demo-Id', 'abc').expect(400);
await request(app).get('/api/reloj').set('X-Demo-Id', randomUUID()).expect(404);
await request(app).put('/api/reloj').set('X-Demo-Id', demoId).send({ ahora: '2026-12-17T10:00:00Z' }).expect(400);
// límite: con limiteDemosPorHora: 2, la tercera creación → 429 DEMASIADAS_DEMOS
```

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implementar** (esquemas de petición y respuesta en `compartido/src/api.ts`).
- [ ] **Step 4: Verificar.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): demos aisladas y reloj simulado`

### Tarea 8: Catálogos

**Files:**
- Create: `backend/src/modulos/catalogos/{datos,rutas}.ts`, `backend/test/catalogos.int.test.ts`
- Modify: `compartido/src/api.ts`

**Interfaces:**
- Produces:
  - `GET /api/catalogos` (sin demo) → `{ centros: { id, nombre, codigoDeis, region, comuna }[]; secretarias: { id, nombre }[]; especialidades: { codigo, nombreOficial, nombreCorto }[]; profesionales: { id, especialidadCodigo, box }[]; boxes: string[] }`. Profesionales y boxes salen de `original_citas`, ordenados.
  - `existeSecretaria(c: Consulta, id: string): Promise<boolean>`, que usan las escrituras de las Tareas 14 y 15. Si no existe → 400 `SECRETARIA_NO_EXISTE`, regla `ENTRADA`, mensaje con los ids válidos.

- [ ] **Step 1: Prueba:** 2 centros, 3 secretarias, 6 especialidades (la 53 con `nombreOficial` 'Traumatología y Ortopedia'), 8 profesionales y `boxes` igual a `['B1', …, 'B8']`.
- [ ] **Step 2–4:** Run → FAIL, implementar, Run → PASS.
- [ ] **Step 5: Commit** `feat(api): catálogos con códigos N°231`
- [ ] **Step 6: Pedir aprobación para unir `feature/api-base` a `develop`.**

---

## Rama `feature/despliegue` (Tarea 9) y `release/0.1.0`

### Tarea 9: Imágenes, compose de producción y CI

**Files:**
- Create: `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `.dockerignore`, `docker-compose.prod.yml`, `.env.production.example`, `.github/workflows/ci.yml`
- Modify: `deploy/VPS.md` (Parte B con las variables reales), `README.md` (cómo levantar en local)

**Interfaces:**
- Consumes: el contrato de `deploy/VPS.md`. `api` en `127.0.0.1:3000`, `web` en `127.0.0.1:8080`, `db` sin puerto publicado.

Decisiones:
- `backend/Dockerfile`:
  - **Etapa de build** con `node:26.15.1-alpine`: `npm ci`, compila `compartido` y `backend`, y `npm prune --omit=dev`.
  - **Imagen final** con `node:26.15.1-alpine`, `NODE_ENV=production` y `USER node`. Contiene `node_modules`, `compartido/dist`, `backend/dist`, `backend/sql/migraciones` y `datos/`. `DATOS_DIR=/app/datos`.
  - Comando: `node dist/cli/preparar-db.js && node dist/servidor.js`.
  - `HEALTHCHECK` con `wget -qO- http://127.0.0.1:3000/api/salud`.
- `frontend/Dockerfile`: build con Node y servidor `nginx:1.29-alpine`. `nginx.conf`:
  - escucha en 8080;
  - `try_files $uri /index.html`;
  - `/assets/` con `Cache-Control: public, max-age=31536000, immutable`;
  - `gzip on`.
- `docker-compose.prod.yml`:
  - `db`: `postgres:18-alpine` con el script de inicio montado y un volumen nombrado.
  - `api`: `DATABASE_URL=postgres://cupos_app:${APP_DB_PASSWORD}@db:5432/cupos`, `DATABASE_URL_ADMIN=postgres://cupos_admin:${POSTGRES_PASSWORD}@db:5432/cupos` y `CONFIAR_EN_PROXY=1`; `depends_on: db (service_healthy)`.
  - Los tres servicios con `restart: unless-stopped`.
- `.env.production.example`: `POSTGRES_PASSWORD=`, `APP_DB_PASSWORD=` y `LIMITE_DEMOS_POR_HORA=30`, con el comentario `# generar con: openssl rand -base64 32`.
- `ci.yml`, en `pull_request` y `push` a `develop` y `main`:
  - `actions/setup-node` con `node-version-file: .nvmrc` y `npm ci`;
  - `docker compose up -d db --wait`;
  - `npm run typecheck`;
  - `npm run test:cobertura -w backend`;
  - `npm run test -w frontend -- --coverage`.

- [ ] **Step 1: Prueba de humo local** (con un `.env.prueba` en el scratchpad, nunca en el repo)

```bash
docker compose -f docker-compose.prod.yml --env-file <scratchpad>/.env.prueba up -d --build --wait
curl -sf http://127.0.0.1:3000/api/salud            # {"estado":"ok","base":"ok"}
curl -sf -X POST http://127.0.0.1:3000/api/demos    # 201 con demoId
curl -sf http://127.0.0.1:8080/ | grep -q 'Cupos que no se pierden'
docker compose -f docker-compose.prod.yml ps        # api y web healthy; db sin puertos publicados
docker compose -f docker-compose.prod.yml restart api && curl -sf http://127.0.0.1:3000/api/salud   # reinicio: migración y semilla idempotentes
```

Expected: todo responde. Luego `down -v`.
- [ ] **Step 2: Verificar el workflow** con `npx --yes @action-validator/cli .github/workflows/ci.yml` (o, si no está disponible, revisarlo contra la sintaxis de GitHub Actions). Expected: sin errores.
- [ ] **Step 3: Completar la Parte B de `deploy/VPS.md`** con las variables reales y los comandos de la prueba de humo, y el README con «Levantar en local».
- [ ] **Step 4: Commit** `build: imágenes, compose de producción y CI`
- [ ] **Step 5: Pedir aprobación** para unir `feature/despliegue` a `develop` y para hacer `release/0.1.0` → `main` con el tag `v0.1.0`. Avisar al usuario que el otro agente ya puede seguir la Parte B.

---

## Rama `feature/dominio-reglas` (Tareas 10 a 13)

Todo en esta rama es puro: sin Express, sin `pg`, solo pruebas unitarias.

### Tarea 10: R1, estados de la cita

**Files:**
- Create: `backend/src/modulos/citas/dominio/estados.ts`, `estados.test.ts`

**Interfaces:**
- Produces:
  - `type CitaEstado = { readonly estado: EstadoCita; readonly inicio: HoraLocal }`
  - `type Accion = EstadoCita | 'confirmar_y_llegar'`
  - `validarCambio(cita: CitaEstado, a: EstadoCita, ahora: HoraLocal): Resultado<EstadoCita>`. Errores:
    - `TRANSICION_INVALIDA`: R1, 409, mensaje «No se puede pasar de atendida a no_asistio. Desde atendida no hay cambios posibles.» (lista los destinos válidos o dice que no hay).
    - `NO_ASISTIO_ANTES_DE_HORA`: R1, 409, «Solo se puede marcar no asistió desde la hora de inicio (17-12 10:00).»
  - `validarLlegada(cita: CitaEstado): Resultado<readonly EstadoCita[]>`: `confirmada` → `['llego']`; `agendada` → `['confirmada','llego']`; otro → `TRANSICION_INVALIDA`.
  - `accionesPermitidas(cita: CitaEstado, ahora: HoraLocal): readonly Accion[]`: los destinos válidos de R1, sin `no_asistio` si `ahora < inicio`, y con `confirmar_y_llegar` si está `agendada`.

- [ ] **Step 1: Pruebas**: las 36 combinaciones estado × destino con `it.each`. Válidas solo las 7 del spec. `agendada → llego` se rechaza. `no_asistio` con `ahora` 1 minuto antes del inicio → `NO_ASISTIO_ANTES_DE_HORA` y en el inicio exacto → ok. `accionesPermitidas` de `agendada` antes de la hora → `['confirmada','cancelada','confirmar_y_llegar']`. CA4: `atendida → no_asistio` → `TRANSICION_INVALIDA`.
- [ ] **Step 2–4:** FAIL → implementar con una tabla `const TRANSICIONES: Record<EstadoCita, readonly EstadoCita[]>` → PASS.
- [ ] **Step 5: Commit** `feat(dominio): R1 estados de la cita`

### Tarea 11: R2 liberación y R7 riesgo

**Files:**
- Modify: `backend/src/modulos/citas/dominio/liberacion.ts` (+ prueba)
- Create: `backend/src/modulos/citas/dominio/riesgo.ts`, `riesgo.test.ts`

**Interfaces:**
- Produces:
  - `MINUTOS_PARA_LIBERAR = 60`; `liberaCupo(inicio: HoraLocal, canceladaEn: HoraLocal): boolean`
  - `evaluarRiesgo(fechasNoAsistio: readonly Fecha[], ahora: HoraLocal): { inasistencias90: number; enRiesgo: boolean }`: cuenta las fechas en `[fecha(ahora) - 90, fecha(ahora)]` (ambos extremos incluidos) y `enRiesgo` es `inasistencias90 >= 2`.

- [ ] **Step 1: Pruebas.**
  - `liberaCupo` con 61, 60 y 59 minutos → `true`, `true`, `false`. CA3 (10:00 cancelada a las 09:30) → `false`.
  - Riesgo con `ahora = 2026-12-16T12:00`:
    - fechas `2026-09-17` (día 90) y `2026-12-16` → 2, en riesgo;
    - `2026-09-16` (día 91) no cuenta;
    - una fecha futura (`2026-12-17`) no cuenta;
    - CA5: `['2026-10-05','2026-11-20']` → en riesgo;
    - una sola inasistencia → no.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(dominio): R2 liberación y R7 riesgo`

### Tarea 12: R3 orden y R4 elegibilidad (candidatos)

**Files:**
- Create: `backend/src/modulos/cupos/dominio/candidatos.ts`, `candidatos.test.ts`, `explicacion.ts`, `explicacion.test.ts`
- Create: `backend/src/aceptacion.test.ts`

**Interfaces:**
- Produces:
  - `type EntradaLista = { readonly pacienteId: string; readonly especialidadCodigo: number; readonly prioridad: Prioridad; readonly fechaIngreso: Fecha; readonly centroId: string }`
  - `type CupoBase = Intervalo & { readonly citaId: string; readonly especialidadCodigo: number; readonly centroId: string }`
  - `type CitaActiva = Intervalo & { readonly pacienteId: string; readonly citaId: string }` (citas no canceladas)
  - `ordenarLista(l: readonly EntradaLista[]): readonly EntradaLista[]` (R3: prioridad Alta, Media, Baja; luego `fechaIngreso` ascendente; luego `pacienteId` ascendente)
  - `calcularCandidatos(e: { cupo: CupoBase; lista: readonly EntradaLista[] /* solo quienes siguen en espera */; citasActivas: readonly CitaActiva[]; yaOfrecidos: readonly string[]; conOfertaAbierta: readonly string[]; ahora: HoraLocal }): Candidatos`. Solo considera la misma especialidad; las demás no aparecen ni como saltadas.
  - `type Candidatos = { elegibles: readonly Elegible[]; saltados: readonly Saltado[] }`
  - `type Elegible = EntradaLista & { posicion: number /* 1.. */; diasEsperando: number; otraOfertaAbierta: boolean }`
  - `type Saltado = EntradaLista & { motivo: 'otro_centro' | 'cita_a_esa_hora' | 'ya_ofrecido'; citaConflicto: string | null }`, en el orden de R3. Si hay más de un motivo, gana el primero en este orden: `ya_ofrecido`, `otro_centro`, `cita_a_esa_hora`.
  - `explicarPrimero(c: Candidatos): string | null`. Textos exactos:
    - sin elegibles → `null`;
    - uno solo → «Es la única persona que cumple las condiciones para este cupo.»;
    - el segundo con menor prioridad → «Tiene prioridad {prioridad}; la siguiente tiene prioridad {prioridad del segundo}.»;
    - la misma prioridad y fecha anterior → «Con la misma prioridad, es quien espera hace más tiempo ({n} días).»;
    - la misma prioridad y la misma fecha → «Empata en prioridad y fecha de ingreso; se ordena por número de paciente.»

- [ ] **Step 1: Pruebas.**
  - `candidatos.test.ts`:
    - CA1 desde la lista del JSON → orden `['PAC-022','PAC-014','PAC-031']`;
    - empate total ordenado por `pacienteId`;
    - otra especialidad ignorada;
    - otro centro → saltado `otro_centro`;
    - una cita activa que se solapa parcialmente (10:15) → `cita_a_esa_hora` con `citaConflicto`;
    - una cita que termina justo al inicio del cupo → elegible;
    - ya ofrecido → `ya_ofrecido`;
    - con otra oferta abierta → elegible con `otraOfertaAbierta: true`;
    - `diasEsperando` de PAC-022 al 16-12 = 18.
  - `aceptacion.test.ts`: lee `datos/ejemplos_aceptacion.json` y los CSV con `leerDatos`.
    - CA1 con la lista del JSON.
    - CA3 con `liberaCupo`.
    - CA4 con `validarCambio`.
    - CA5 con `evaluarRiesgo` sobre el historial de PAC-052.
    - CIT-0068 con los archivos completos: primero PAC-022, segundo PAC-014, y PAC-070 saltado por `otro_centro`.
    - CIT-0088: primero PAC-061, y PAC-060 saltado por `cita_a_esa_hora` con `citaConflicto: 'CIT-0086'`.
    - Las expectativas se leen del JSON, no se copian a mano.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(dominio): R3 orden y R4 elegibilidad con explicación`

### Tarea 13: Estado del cupo, ofertas y respuestas (R5)

**Files:**
- Create: `backend/src/modulos/cupos/dominio/estado-cupo.ts`, `estado-cupo.test.ts`
- Create: `backend/src/modulos/ofertas/dominio/respuesta.ts`, `respuesta.test.ts`

**Interfaces:**
- Produces:
  - `type OfertaVista = { readonly ofertaId: string; readonly pacienteId: string; readonly respuesta: Respuesta | null; readonly sinEfecto: boolean }`. `sinEfecto` = sin respuesta y la persona ya salió de la lista con otra cita.
  - `estadoCupo(e: { inicio: HoraLocal; ahora: HoraLocal; ofertas: readonly OfertaVista[]; quedanCandidatos: boolean }): EstadoCupo`. El primer caso que se cumpla define el estado:
    1. alguna respuesta `acepta` → `recuperado`;
    2. `ahora >= inicio` → `vencido`;
    3. alguna sin respuesta y con efecto → `en_oferta`;
    4. `!quedanCandidatos` → `sin_candidatos`;
    5. si no → `libre`.
  - `validarNuevaOferta(e: { estado: EstadoCupo; primero: Elegible | undefined; pacienteEsperado: string }): Resultado<Elegible>`. Errores:
    - `CUPO_RECUPERADO`, R5;
    - `CUPO_VENCIDO`, regla `VENCIMIENTO`, «El cupo ya comenzó: no admite ofertas nuevas.»;
    - `OFERTA_EN_CURSO`, R5, «Registra primero la respuesta de la oferta abierta.»;
    - `SIN_CANDIDATOS`, R4;
    - `CANDIDATO_CAMBIO`, R3, «La lista cambió: ahora corresponde ofrecer a {pacienteId}. Revisa el orden actualizado.»
    - Todos con 409.
  - `validarRespuesta(e: { respuesta: Respuesta; yaRespondida: boolean; sinEfecto: boolean; inicio: HoraLocal; ahora: HoraLocal }): Resultado<{ pasarASiguiente: boolean }>`. Errores y resultados:
    - ya respondida → `OFERTA_YA_RESPONDIDA`, R5;
    - sin efecto → `OFERTA_SIN_EFECTO`, R5, «Esta persona ya aceptó otro cupo.»;
    - `acepta` con `ahora >= inicio` → `CUPO_VENCIDO`;
    - `rechaza` o `no_contesta` vencidos → `{ pasarASiguiente: false }`;
    - `rechaza` o `no_contesta` a tiempo → `true`;
    - `acepta` → `false`.

- [ ] **Step 1: Pruebas**: una por cada rama de las tres funciones, más el orden de prioridad de `estadoCupo` (aceptada y vencida → `recuperado`; vencida con oferta abierta → `vencido`; oferta sin efecto → no cuenta como `en_oferta`).
- [ ] **Step 2–4:** FAIL → implementar → PASS. Run también `npm run test:cobertura -w backend` y confirmar que el dominio supera el 95 %.
- [ ] **Step 5: Commit** `feat(dominio): estado del cupo y reglas de ofertas`
- [ ] **Step 6: Pedir aprobación para unir `feature/dominio-reglas` a `develop`.**

---

## Rama `feature/api-citas` (Tarea 14)

### Tarea 14: Agenda, cambio de estado y llegada

**Files:**
- Create: `backend/src/modulos/citas/{datos,servicio,rutas}.ts`, `backend/test/citas.int.test.ts`
- Modify: `compartido/src/api.ts`, `backend/src/app.ts`

**Interfaces:**
- Consumes: `validarCambio`, `validarLlegada`, `accionesPermitidas`, `liberaCupo`, `evaluarRiesgo`, `existeSecretaria`, `conTransaccion`.
- Produces:
  - `type CitaAgenda = { citaId; inicio; fin; profesionalId; box; especialidadCodigo; especialidad /* nombre corto */; tipoConsultaCodigo; pacienteId; estado; riesgo: { enRiesgo: boolean; inasistencias90: number }; acciones: Accion[]; cupoOrigenId: string | null }`
  - `fechasNoAsistio(c: Consulta, demoId: string, pacientes: readonly string[]): Promise<Map<string, Fecha[]>>`: historial (`no_asistio`) más citas de la demo en `no_asistio` (fecha del inicio). La usa también la Tarea 17.
  - Rutas:
    - `GET /api/agenda?fecha=Fecha` (por defecto, la fecha de la hora simulada) → `{ fecha, citas: CitaAgenda[] }`, ordenadas por `inicio` y `box`.
    - `POST /api/citas/:id/estado`, cuerpo `{ estado: EstadoCita; secretariaId: string; motivo?: MotivoCancelacion }`. `motivo` es obligatorio si y solo si `estado` es `cancelada`. Responde `{ cita: CitaAgenda; cupoLiberado: boolean; cupoId: string | null }`.
    - `POST /api/citas/:id/llegada`, cuerpo `{ secretariaId }` → `{ cita: CitaAgenda }`.

Servicio de cambio de estado, en una transacción:
1. `select ... for update` de la cita, filtrada por `demo_id`. Si no está → 404 `CITA_NO_EXISTE`.
2. `validarCambio` con la hora de la demo.
3. `update` del estado e inserción en `cambios_estado` (`en_sim` = hora de la demo).
4. Si es `cancelada` y `liberaCupo` → inserta en `cupos`.

La llegada registra un `cambios_estado` por cada transición.

- [ ] **Step 1: Pruebas** (cada una en una demo nueva)

```ts
// CA5 y R7 con la agenda real
const ag = (await get(demo, '/api/agenda?fecha=2026-12-16')).body.citas;
expect(ag.find(c => c.citaId === 'CIT-0049').riesgo.enRiesgo).toBe(true);    // PAC-052
expect(ag.find(c => c.citaId === 'CIT-0026').riesgo.enRiesgo).toBe(true);    // PAC-239: historial + agenda
// CA4
await post(demo, '/api/citas/CIT-0001/estado', { estado: 'no_asistio', secretariaId: 'SEC-01' }).expect(409); // TRANSICION_INVALIDA, regla R1
// CA3: reloj a 09:30, cancelar CIT-0068 (10:00) → cupoLiberado false y sin fila en cupos
// R2 con margen: cancelar CIT-0068 a las 12:00 del 16-12 → cupoLiberado true, cupoId 'CIT-0068'
// llegada de una 'agendada' → estado 'llego' y 2 filas en cambios_estado
// Review Focus 5: sin motivo → 400 que menciona 'motivo'; estado 'perdida' → 400 que lista los estados válidos; secretariaId 'SEC-99' → 400 SECRETARIA_NO_EXISTE
// Review Focus 4: cancelar CIT-0068 en la demo A no cambia CIT-0068 en la demo B; un id inexistente → 404 CITA_NO_EXISTE
```

- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(api): agenda, cambios de estado y llegada`
- [ ] **Step 6: Pedir aprobación para unir `feature/api-citas` a `develop`.**

---

## Rama `feature/api-cupos-ofertas` (Tarea 15)

### Tarea 15: Cupos, candidatos, ofertas y respuestas

**Files:**
- Create: `backend/src/modulos/cupos/{datos,servicio,rutas}.ts`, `backend/src/modulos/ofertas/{datos,servicio,rutas}.ts`, `backend/test/cupos-ofertas.int.test.ts`, `backend/test/aceptacion.int.test.ts`
- Modify: `compartido/src/api.ts`, `backend/src/app.ts`

**Interfaces:**
- Consumes: `calcularCandidatos`, `explicarPrimero`, `estadoCupo`, `validarNuevaOferta`, `validarRespuesta`, `existeSecretaria`.
- Produces:
  - `cargarCupo(c: Consulta, demo: DemoActual, cupoId: string): Promise<Resultado<{ cupo: CupoResumen; candidatos: Candidatos; ofertas: OfertaHistorial[] }>>`: la usan los dos servicios.
  - `type CupoResumen = { cupoId /* cita_id cancelada */; inicio; fin; box; profesionalId; especialidadCodigo; especialidad; centroId; liberadoEn: HoraLocal; estado: EstadoCupo; ofertaAbierta: { ofertaId: string; pacienteId: string } | null }`
  - `type OfertaHistorial = { ofertaId; cupoId; pacienteId; secretariaId; creadaSim; creadaReal: string /* ISO */; respuesta: Respuesta | null; respondidaSim: HoraLocal | null; respondidaPor: string | null; estado: 'pendiente' | Respuesta | 'sin_efecto' }`
  - Rutas:
    - `GET /api/cupos` → `{ cupos: CupoResumen[] }`, por `inicio` ascendente.
    - `GET /api/cupos/:id/candidatos` → `{ cupo, elegibles, saltados, explicacion: string | null, ofertas: OfertaHistorial[] }`.
    - `POST /api/cupos/:id/ofertas`, cuerpo `{ secretariaId; pacienteEsperado }` → 201 `{ oferta: OfertaHistorial }`.
    - `POST /api/ofertas/:id/respuesta`, cuerpo `{ respuesta; secretariaId }` → `{ oferta: OfertaHistorial; siguienteOferta: OfertaHistorial | null; citaCreada: string | null }`.
    - `GET /api/ofertas?cupoId=&pacienteId=&respuesta=` → `{ ofertas: OfertaHistorial[] }`, de la más reciente a la más antigua.

Servicios, cada uno en una transacción:

- **Bloqueos.** Primero `for update` del cupo y después de la fila de la persona en `lista_espera`, siempre en ese orden.
- **Ofrecer:** `cargarCupo` → `validarNuevaOferta` → insertar la oferta.
- **Responder:**
  1. Bloquea el cupo de la oferta. Si la oferta no está en la demo → 404 `OFERTA_NO_EXISTE`.
  2. `validarRespuesta` e insertar la respuesta.
  3. Si `pasarASiguiente`: recalcula los candidatos y, si hay un primero, inserta su oferta con la misma secretaria. Si no queda nadie, el cupo queda `sin_candidatos`.
  4. Si `acepta`:
     - toma `siguiente_cita` de la demo (`update demos ... returning`) para el id `CIT-1001`, `CIT-1002`…;
     - inserta la cita `agendada` con la hora, duración, profesional, box, especialidad y centro del cupo, `tipo_consulta_codigo` 1, el `tipo_identificador` de la lista y `cupo_origen_id`;
     - inserta su `cambios_estado` (`de` null, `a` 'agendada');
     - actualiza `lista_espera.salio_con_cita`.
     - Si la base rechaza la cita por R4 o R6, `traducirErrorPg` devuelve 409 y todo se revierte.

- [ ] **Step 1: Pruebas**

```ts
// aceptacion.int.test.ts, con los archivos reales y en una demo nueva
await cancelar(demo, 'CIT-0068', 'aviso_paciente');                         // a las 12:00 del 16-12
const c = (await get(demo, '/api/cupos/CIT-0068/candidatos')).body;
expect(c.elegibles.map(e => e.pacienteId).slice(0, 2)).toEqual(['PAC-022', 'PAC-014']);   // CA1
expect(c.saltados).toContainEqual(expect.objectContaining({ pacienteId: 'PAC-070', motivo: 'otro_centro' }));
const o = (await post(demo, '/api/cupos/CIT-0068/ofertas', { secretariaId: 'SEC-01', pacienteEsperado: 'PAC-022' }).expect(201)).body.oferta;
const r = (await post(demo, `/api/ofertas/${o.ofertaId}/respuesta`, { respuesta: 'rechaza', secretariaId: 'SEC-01' }).expect(200)).body;
expect(r.siguienteOferta.pacienteId).toBe('PAC-014');                       // CA2
expect((await get(demo, '/api/ofertas?cupoId=CIT-0068')).body.ofertas).toHaveLength(2);
// CIT-0088 → primero PAC-061; PAC-060 saltado con citaConflicto CIT-0086

// cupos-ofertas.int.test.ts
// aceptar → citaCreada 'CIT-1001' agendada con cupo_origen_id; cupo 'recuperado'; la persona deja de aparecer como candidata en otros cupos
// una persona con dos ofertas abiertas acepta una → la otra aparece 'sin_efecto' y ese cupo vuelve a 'libre'
// pacienteEsperado distinto del primero → 409 CANDIDATO_CAMBIO
// ofrecer con una oferta abierta → 409 OFERTA_EN_CURSO
// rechazar hasta agotar la lista → estado 'sin_candidatos'
// reloj ≥ inicio: ofrecer → 409 CUPO_VENCIDO; aceptar → 409 CUPO_VENCIDO; rechazar una pendiente → 200 sin siguienteOferta
// Review Focus 3: dos respuestas simultáneas a la misma oferta (Promise.all) → estados [200, 409]; 2 ofertas en total, no 3
// Review Focus 4: el ofertaId de la demo A, usado con la cabecera de la demo B → 404 OFERTA_NO_EXISTE
// R5 sigue intacto: después del flujo, update de ofertas con el pool de la app → error
```

- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(api): cupos, candidatos y ofertas con registro permanente`
- [ ] **Step 6: Pedir aprobación para unir `feature/api-cupos-ofertas` a `develop`.**

---

## Rama `feature/api-panel-recordatorios` (Tareas 16 a 18)

### Tarea 16: Panel de la jefa

**Files:**
- Create: `backend/src/modulos/panel/dominio/indicadores.ts`, `indicadores.test.ts`, `backend/src/modulos/panel/{datos,rutas}.ts`, `backend/test/panel.int.test.ts`
- Modify: `compartido/src/api.ts`, `backend/src/app.ts`

**Interfaces:**
- Produces:
  - `type HoraBox = { readonly box: string; readonly inicio: HoraLocal }`
  - `calcularIndicadores(e: { horasLiberadas: readonly HoraBox[] /* una por cupo, puede repetir */; citasNuevasActivas: readonly HoraBox[] /* con cupo_origen_id y no canceladas */; ahora: HoraLocal }): { liberados: number; recuperados: number; enCurso: number; perdidos: number; recuperacion: number | null }`
    - Cuenta horas de box únicas (`box` + `inicio`).
    - Recuperado = hora liberada con una cita nueva activa en la misma hora y box.
    - En curso = ni recuperada ni vencida (`ahora < inicio`).
    - Perdidos = vencidas y no recuperadas.
    - `recuperacion` = recuperados / liberados, con 4 decimales, o `null` si no hay liberados.
  - `GET /api/panel?desde=Fecha&hasta=Fecha` (por defecto `2026-12-16` y `2026-12-18`, filtra por la fecha del inicio de la cita) → `{ desde; hasta; liberados; recuperados; enCurso; perdidos; recuperacion; motivosPerdida: { inasistencias: number; cancelacionesTardias: number; vencidosSinRecuperar: number }; motivosCancelacion: Record<MotivoRegistrado, number> }`.
    - `inasistencias`: citas en `no_asistio`.
    - `cancelacionesTardias`: cambios a `cancelada` sin cupo.
    - `motivosCancelacion`: incluye las 5 claves, con 0 si no hay.
    - `desde > hasta` → 400.

- [ ] **Step 1: Pruebas.**
  - Unidad:
    - la misma hora liberada dos veces cuenta 1;
    - recuperada → `recuperados` 1;
    - vencida sin recuperar → `perdidos` 1;
    - sin liberados → `recuperacion: null`.
  - Integración, en una demo nueva: `liberados` 5, `recuperados` 0 y `enCurso` 5 (los 5 cupos iniciales); `inasistencias` 9; `motivosCancelacion.sin_informacion` 5.
  - Después de cancelar CIT-0068 con `salud` y aceptar su oferta: `liberados` 6, `recuperados` 1 y `motivosCancelacion.salud` 1.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(api): panel de cupos liberados y recuperados`

### Tarea 17: Recordatorios priorizados

**Files:**
- Create: `backend/src/modulos/recordatorios/dominio/orden.ts`, `orden.test.ts`, `backend/src/modulos/recordatorios/{datos,rutas}.ts`, `backend/test/recordatorios.int.test.ts`
- Modify: `compartido/src/api.ts`, `backend/src/app.ts`

**Interfaces:**
- Consumes: `fechasNoAsistio` (Tarea 14), `evaluarRiesgo`.
- Produces:
  - `type ItemRecordatorio = { readonly citaId: string; readonly inicio: HoraLocal; readonly estado: 'agendada' | 'confirmada'; readonly inasistencias90: number; readonly enRiesgo: boolean }`
  - `ordenarRecordatorios(items: readonly ItemRecordatorio[]): readonly ItemRecordatorio[]`. Orden: en riesgo primero, luego más `inasistencias90`, luego `agendada` antes que `confirmada`, luego `inicio` ascendente y, al final, `citaId`.
  - `motivoRecordatorio(i: ItemRecordatorio): string`. Une con « · » las partes que apliquen:
    - en riesgo → «Riesgo de inasistencia: {n} en 90 días»;
    - si no está en riesgo y n = 1 → «1 inasistencia en 90 días»;
    - `agendada` → «Aún no confirma»;
    - si ninguna aplica → «Confirmada, sin inasistencias recientes».
  - `GET /api/recordatorios?fecha=Fecha` → `{ fecha; recordatorios: (ItemRecordatorio & { pacienteId; profesionalId; box; especialidad; motivo })[] }`. Solo incluye las citas de ese día en `agendada` o `confirmada` con `inicio >= ahora`.

- [ ] **Step 1: Pruebas.**
  - Unidad: cada criterio de orden aislado y los 4 textos.
  - Integración con la demo nueva y `fecha=2026-12-16`:
    - ninguna cita anterior a las 12:00;
    - la de PAC-052 (CIT-0049, 14:00, `agendada`, en riesgo) aparece antes que toda cita sin riesgo;
    - su motivo es «Riesgo de inasistencia: 2 en 90 días · Aún no confirma».
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(api): recordatorios priorizados por riesgo`

### Tarea 18: Documentación completa, cobertura y la pregunta de las 5.000 personas

**Files:**
- Create: `backend/test/openapi.int.test.ts`, `backend/scripts/medir-5000.ts`
- Modify: `README.md` (sección «Rendimiento con 5.000 personas» con el resultado medido)

**Interfaces:**
- Consumes: `calcularCandidatos`, `ordenarLista`.

- [ ] **Step 1: Prueba de la documentación**: el documento OpenAPI contiene exactamente estas operaciones (método y ruta): `get /api/salud`, `post /api/demos`, `get /api/catalogos`, `get /api/reloj`, `put /api/reloj`, `get /api/agenda`, `post /api/citas/{id}/estado`, `post /api/citas/{id}/llegada`, `get /api/cupos`, `get /api/cupos/{id}/candidatos`, `post /api/cupos/{id}/ofertas`, `post /api/ofertas/{id}/respuesta`, `get /api/panel`, `get /api/ofertas`, `get /api/recordatorios`. Las que exigen demo declaran la cabecera `X-Demo-Id`.
- [ ] **Step 2: Run** `npm run test:cobertura -w backend`. Expected: PASS y las 4 métricas ≥ 80 %. Si alguna queda por debajo, agrega pruebas de los caminos sin cubrir y no bajes el umbral.
- [ ] **Step 3: Script `medir-5000.ts`.** En una demo nueva inserta 5.000 personas en `lista_espera` (Cardiología, `CEN-01`, prioridades y fechas variadas con semilla fija) y 1.000 citas activas de esas personas. Mide 20 veces `GET /api/cupos/CIT-0068/candidatos` (después de cancelar CIT-0068) e imprime la mediana y el p95 en ms, junto con `EXPLAIN (ANALYZE, BUFFERS)` de la consulta de la lista. Run: `npx tsx backend/scripts/medir-5000.ts`. Expected: la consulta usa el índice `(demo_id, centro_id, especialidad_codigo)`; anota los tiempos en el README junto al dilema de equidad de la sección 9 del spec.
- [ ] **Step 4: Commit** `test(api): documentación completa, cobertura y medición con 5.000 personas`
- [ ] **Step 5: Pedir aprobación** para unir `feature/api-panel-recordatorios` a `develop` y para hacer `release/0.2.0` → `main` con el tag `v0.2.0` (redesplegar con «Actualizar a una versión nueva» de `deploy/VPS.md`).

---

## Después de este plan

**Plan 2: pantallas.** Antes de escribirlo hay que mostrar al usuario opciones de estilo visual. Incluirá Agenda, Cupos, Panel, Recordatorios, la barra superior con la demo, «Compartir» y «Empezar de nuevo», las pruebas de Testing Library, el E2E con Playwright y el README final. Usará el cliente tipado con los esquemas de `compartido/src/api.ts`.
