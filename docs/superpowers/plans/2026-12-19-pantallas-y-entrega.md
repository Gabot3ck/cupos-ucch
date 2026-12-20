# Plan 2: Pantallas y entrega — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Las cuatro pantallas (Agenda, Cupos, Panel y Recordatorios) sobre la API ya desplegada, probadas de punta a punta, y el README final para entregar el 22-12-2026.

**Architecture:** SPA de React por pantalla (`src/pantallas/<vista>/`), con un cliente HTTP tipado por los tipos de `@cupos/compartido` y TanStack Query para carga, errores y refresco. Las reglas no se repiten en el frontend: muestra las `acciones`, la `explicacion` y los mensajes de error que entrega la API. La demo del visitante vive en `localStorage` y se comparte con un enlace.

**Tech Stack:** React 19.3, Vite 8, Tailwind 4.3, `react-router` ^8.5.5, `@tanstack/react-query` ^5.108.9, `@fontsource-variable/montserrat` ^5.3.1, Vitest y Testing Library; `@playwright/test` ^1.66.1 y `@axe-core/playwright` ^4.14.1.

**Spec:** `docs/superpowers/specs/2026-12-17-cupos-no-show-design.md`, secciones 5, 8, 9 y 11. Maqueta aprobada (opción B): `.superpowers/sdd/diseno/opciones-cupos.html` (local).

## Global Constraints

- Node 26.15.1, TypeScript estricto, ESM. **Funcional, sin clases.** Nombres de dominio en español.
- Colores exactos, como tokens de Tailwind en `estilos.css` (`@theme`): `morado #671E75`, `morado-2 #823690`, `azul #307FE2`, `lila #D1C4E9`, `violeta #5B2E91`, `halo #F2EFF6`, `gris #EEEEEE`, `gris-2 #E9E9E9`, `gris-3 #D9D9D9`, `linea #C5C5C5`, `texto #373737`, `texto-2 #5F5F5F`. Azul solo en íconos, bordes y foco, nunca en texto pequeño.
- Montserrat incluida en el paquete; ninguna petición a servidores externos.
- WCAG 2.1 AA: todo con teclado, foco visible, objetivos de 44 px, un solo `h1` por vista, estado por texto e ícono y no solo por color. Móvil primero, sin desplazamiento horizontal de la página desde 360 px.
- `lang="es-CL"`, `noindex`, y título por vista: `Agenda | Cupos que no se pierden`.
- Textos en español, sin mayúsculas sostenidas. Los errores muestran el `mensaje` de la API.
- El frontend importa de `@cupos/compartido` **solo tipos** (`import type`), para no cargar zod en el navegador.
- Horas como texto local (`HoraLocal`); nunca pasan por `Date` con la zona del navegador.
- Cobertura mínima 80 % en `frontend/`.
- Commits libres en `feature/*` con Conventional Commits y `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push, PR y uniones los hace el usuario. Nunca leer ni escribir `.env`.

## Review Focus

1. **La demo guardada ya no existe** (base recreada, enlace mal copiado) → aviso y botón «Empezar una demo nueva»; nunca una pantalla en blanco ni un ciclo de recargas. Tarea 1.
2. **Doble clic en «Ofrecer cupo» o en una respuesta** → los botones se desactivan mientras se envía; si otra secretaria se adelantó, se ve el mensaje del 409 y la pantalla se actualiza sola. Tarea 3.
3. **Sin conexión o API caída** → mensaje claro y botón «Reintentar», sin perder la vista. Tarea 1.
4. **Navegador en otra zona horaria** → las horas y los días se ven iguales. Tarea 1.
5. **Cupo sin candidatos, vencido o recuperado, y enlace a un cupo que no existe** → un texto que dice qué pasó y qué hacer, sin botones que fallen. Tarea 3.

---

## Estructura de archivos

```
frontend/
  public/logo-uc.svg          logo entregado, sin la declaración UTF-16 que lo rompe
  src/
    main.tsx                  proveedores y rutas
    estilos.css               tokens, fuente y foco
    api/cliente.ts            pedir(), ErrorDeApi, esErrorDeApi
    api/consultas.ts          hooks de lectura y escritura, uno por ruta
    demo/almacen.ts           demoId y secretariaId en localStorage
    demo/ProveedorDemo.tsx    crea o recupera la demo; usarDemo()
    demo/EntrarADemo.tsx      ruta /demo/:demoId
    comun/fechas.ts           formatos de HoraLocal y Fecha
    comun/textos.ts           nombres legibles de estados, motivos y respuestas
    comun/{Boton,Icono,Aviso,Prioridad,Estado,Dialogo,Carga}.tsx
    marco/{Marco,Cabecera,Reloj,MenuDemo}.tsx
    pantallas/cupos/{PantallaCupos,ListaCupos,Turno,TablaEspera,Saltados,Registro}.tsx
    pantallas/agenda/{PantallaAgenda,Grilla,TarjetaCita,DialogoCancelar,filtros}.ts(x)
    pantallas/panel/{PantallaPanel,HistorialOfertas}.tsx
    pantallas/recordatorios/PantallaRecordatorios.tsx
    test/{setup.ts,api-falsa.ts,montar.tsx}
e2e/                          workspace con Playwright
```

Rutas: `/` redirige a `/agenda`; `/agenda?fecha=`, `/cupos`, `/cupos/:cupoId`, `/panel`, `/recordatorios?fecha=`, `/demo/:demoId`. Nginx ya sirve `index.html` en todas.

---

## Rama `feature/frontend-base` (Tareas 1 a 3)

### Task 1: Cliente de la API, demo del visitante y formatos

**Files:**
- Create: `frontend/src/api/{cliente,consultas}.ts`, `frontend/src/demo/{almacen.ts,ProveedorDemo.tsx,EntrarADemo.tsx}`, `frontend/src/comun/{fechas,textos}.ts`, `frontend/src/comun/{Aviso,Boton,Carga}.tsx`, `frontend/src/test/{api-falsa.ts,montar.tsx}` y sus `*.test.ts(x)`
- Modify: `frontend/package.json` (dependencias y `@cupos/compartido`), `frontend/vite.config.ts` (alias de `@cupos/compartido` a su `src`), `frontend/src/test/setup.ts`

**Interfaces:**
- Produces:
  - `pedir<T>(ruta: string, opciones?: { metodo?: 'GET' | 'POST' | 'PUT'; cuerpo?: object; demoId?: string }): Promise<T>`; antepone `/api` y envía `X-Demo-Id`.
  - `type ErrorDeApi = Error & { codigo: string; regla: string; http: number }`; `esErrorDeApi(e: unknown): e is ErrorDeApi`. Sin respuesta o respuesta que no es JSON → `codigo: 'SIN_CONEXION'`, `http: 0`, mensaje «No se pudo conectar con el servidor. Revisa la conexión e intenta de nuevo.»
  - `almacen`: `leerDemo()`, `guardarDemo(id)`, `leerSecretaria()`, `guardarSecretaria(id)`. Si `localStorage` falla, funciona en memoria.
  - `usarDemo(): { demoId: string; ahora: HoraLocal; secretariaId: string; elegirSecretaria(id: string): void; empezarDeNuevo(): Promise<void> }`
  - Hooks: `usarCatalogos`, `usarReloj`, `usarAgenda(fecha)`, `usarCupos`, `usarCandidatos(cupoId)`, `usarPanel(rango)`, `usarOfertas(filtro)`, `usarRecordatorios(fecha)`; escrituras `usarCambiarEstado`, `usarLlegada`, `usarOfrecer`, `usarResponder`, `usarAdelantarReloj`. Las claves empiezan con `[demoId]`. Toda escritura, con éxito o con error 409, invalida `[demoId]`. Cupos y candidatos se refrescan cada 15 s, porque la demo se puede compartir.
  - `fechas`: `hora('2026-12-17T10:00')` → `10:00`; `diaCorto` → `jue 17-12`; `diaLargo` → `jueves 17 de diciembre`; `fechaDe`; `DIAS_AGENDA = ['2026-12-16','2026-12-17','2026-12-18']`.
  - `textos`: `ESTADO_CITA`, `ESTADO_CUPO`, `ESTADO_OFERTA`, `MOTIVO`, `ACCION` (`Record` completo por cada enum).
  - Pruebas: `apiFalsa(rutas: Record<string, unknown | ((cuerpo) => unknown)>)` reemplaza `fetch` con claves como `'GET /api/cupos'` y registra las peticiones; `montar(elemento, { ruta })` agrega proveedores y router.

- [ ] **Step 1: Pruebas**
  - `cliente`: envía la cabecera y el cuerpo; un 409 rechaza con `codigo`, `http` y `mensaje`; `fetch` caído y un 502 con HTML → `SIN_CONEXION`.
  - `ProveedorDemo`: sin demo guardada hace un `POST /api/demos` (uno solo, también con `StrictMode`) y la guarda; con demo guardada no crea otra; `DEMO_NO_EXISTE` → muestra «Esta demo no existe» y, al presionar «Empezar una demo nueva», crea una; `SIN_CONEXION` → «Reintentar» vuelve a pedir; 429 → muestra el mensaje de la API.
  - `EntrarADemo`: `/demo/<uuid>` guarda la demo y va a `/agenda`.
  - `fechas` con `process.env.TZ` en `America/Santiago` y en `Pacific/Kiritimati` → los mismos textos.
- [ ] **Step 2:** `npm run test -w @cupos/frontend` → FAIL (módulos inexistentes).
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Pruebas y `npm run typecheck -w @cupos/frontend` → PASS.
- [ ] **Step 5: Commit** `feat(frontend): cliente de la API y demo del visitante`

### Task 2: Marco con logo, navegación, secretaria y hora simulada

**Files:**
- Create: `frontend/public/logo-uc.svg`, `frontend/src/marco/{Marco,Cabecera,Reloj,MenuDemo}.tsx`, `frontend/src/comun/{Icono,Dialogo}.tsx` y pruebas
- Modify: `frontend/src/{main.tsx,estilos.css}`, `frontend/index.html`
- Delete: `frontend/src/App.tsx`, `frontend/src/App.test.tsx`

**Interfaces:**
- Consumes: `usarDemo`, `usarCatalogos`, `usarAdelantarReloj`.
- Produces:
  - `<Marco>` con `header`, `nav`, `main` y `footer`; enlace «Saltar al contenido». Cabecera con el logo (`alt="UC Christus"`), el nombre de la herramienta y el centro. Navegación de círculos: azul de borde, y morado lleno en la vista actual (`aria-current="page"`).
  - Pie: «Demo del challenge No-show. Datos 100 % ficticios.» y enlace a `/api/docs/`.
  - `usarTitulo(vista: string): void`.
  - `<Dialogo titulo abierto alCerrar>` sobre `<dialog>` nativo. Si jsdom no trae `showModal`, se agrega en `setup.ts`.
  - `<Reloj>`: muestra la hora simulada y abre un diálogo con accesos «+1 hora», «Mañana 09:00» y un campo de fecha y hora, siempre entre `ahora` y `maximo`. Texto: «La hora solo avanza. Para volver atrás, empieza una demo nueva.»
  - `<MenuDemo>`: «Compartir esta demo» copia `<origen>/demo/<demoId>` y confirma «Enlace copiado»; si el portapapeles falla, muestra el enlace para copiarlo. «Empezar de nuevo» pide confirmación.

- [ ] **Step 1: Pruebas**: la vista actual lleva `aria-current`; cambiar de secretaria la guarda; «+1 hora» envía `PUT /api/reloj` con `2026-12-16T13:00`; un 409 del reloj muestra su mensaje en el diálogo; compartir copia el enlace exacto; empezar de nuevo solo crea otra demo después de confirmar; cada ruta cambia `document.title`.
- [ ] **Step 2–4:** FAIL → implementar → PASS. Copiar el logo desde `C:\Users\gcastillo\Desktop\logo-uc.svg` sin su primera línea `<?xml … utf-16?>`.
- [ ] **Step 5: Commit** `feat(frontend): marco con navegación, hora simulada y demo compartida`

### Task 3: Pantalla Cupos

**Files:**
- Create: `frontend/src/pantallas/cupos/*.tsx`, `frontend/src/comun/Prioridad.tsx`, `frontend/src/pantallas/cupos/PantallaCupos.test.tsx`

**Interfaces:**
- Consumes: `usarCupos`, `usarCandidatos`, `usarOfrecer`, `usarResponder`, tipos `CupoResumen`, `CandidatosCupo`, `RespuestaRegistrada`.
- Produces: rutas `/cupos` y `/cupos/:cupoId`. `/cupos` abre el primer cupo `libre` o `en_oferta`; si no hay, el primero.

Composición, según la opción B aprobada:
- **Lista** (izquierda; en el celular, una fila deslizable): cupos por día, con hora, box, especialidad y estado en texto.
- **Turno** (banda morada): «Corresponde ofrecer a» u «Oferta abierta para», la persona en grande, la `explicacion` de la API y las acciones: «Ofrecer cupo», o «Aceptó», «Rechazó» y «No contestó». Con `otraOfertaAbierta`: «Tiene otra oferta abierta».
- **Tabla** de toda la lista de espera: orden, persona, prioridad, espera desde, días y oferta. Incluye a quienes ya respondieron (motivo `ya_ofrecido`).
- **No corresponde**: cada saltado con su motivo: «espera en otro centro» o «ya tiene la cita CIT-0086 a esa hora».
- **Ofertas de este cupo**: persona, respuesta, secretaria y hora simulada.

Textos por estado del cupo, sin acciones: `recuperado` → «Cupo recuperado. {persona} tiene la cita.»; `vencido` sin oferta pendiente → «El cupo ya comenzó: no admite ofertas nuevas.»; `sin_candidatos` → «No queda nadie en la lista de espera para este cupo.» Un `vencido` con oferta pendiente muestra solo «Rechazó» y «No contestó».

- [ ] **Step 1: Pruebas**
  - CA1: muestra PAC-022 como la persona que corresponde, con la explicación exacta de la API, y PAC-070 en «No corresponde».
  - Ofrecer envía `{ secretariaId: 'SEC-01', pacienteEsperado: 'PAC-022' }`; un doble clic envía una sola petición.
  - CA2: «Rechazó» envía la respuesta y la pantalla pasa a PAC-014, con las dos ofertas en el registro. El cambio se anuncia en una región `role="status"`.
  - Un 409 `CANDIDATO_CAMBIO` muestra su mensaje en `role="alert"` y vuelve a pedir los candidatos.
  - Cada estado (`recuperado`, `vencido`, `sin_candidatos`) muestra su texto y ningún botón de oferta; un `vencido` con oferta pendiente no ofrece «Aceptó».
  - `/cupos/CIT-9999` → mensaje de la API y enlace a todos los cupos. Sin cupos → «No hay cupos liberados. Aparecen aquí al cancelar una cita con 60 minutos o más.»
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Con la API local levantada, capturar `/cupos` a 1366 y 390 px, compararlas con la maqueta y corregir las diferencias.
- [ ] **Step 6: Commit** `feat(frontend): pantalla de cupos con orden explicado`
- [ ] **Step 7: Entregar los textos del PR de `feature/frontend-base` a `develop`.**

---

## Rama `feature/frontend-vistas` (Tareas 4 a 6)

### Task 4: Pantalla Agenda

**Files:**
- Create: `frontend/src/pantallas/agenda/{PantallaAgenda,Grilla,TarjetaCita,DialogoCancelar}.tsx`, `filtros.ts`, `frontend/src/comun/Estado.tsx` y pruebas

**Interfaces:**
- Consumes: `usarAgenda`, `usarCambiarEstado`, `usarLlegada`, `usarCatalogos`.
- Produces: `filtrarCitas(citas: readonly CitaAgenda[], f: { profesionalId?: string; box?: string; estado?: EstadoCita }): readonly CitaAgenda[]`; filtros y fecha en la URL.

- Botones de los 3 días (por defecto, el de la hora simulada). Desde 1024 px, grilla con una columna por box y su profesional, y una fila por hora de inicio existente; debajo, lista agrupada por hora.
- Cada cita: persona, estado con ícono y texto, «Riesgo de inasistencia» si corresponde, y botones **solo** para sus `acciones`. Textos: `confirmada` «Confirmar», `llego` «Llegó», `confirmar_y_llegar` «Confirmar y registrar llegada», `atendida` «Atendida», `no_asistio` «No asistió», `cancelada` «Cancelar».
- Dos acciones visibles como máximo por cita; el resto, en «Más acciones».
- Cancelar abre un diálogo con el motivo obligatorio. Con cupo liberado: «Cupo liberado» y enlace «Ofrecer el cupo» a `/cupos/:id`. Sin cupo: «La cita se canceló con menos de 60 minutos: no se libera el cupo.»

- [ ] **Step 1: Pruebas**: CA5 (PAC-052 con la marca de riesgo); CA4 (una cita `atendida` no muestra ninguna acción); solo aparecen las `acciones` recibidas; cancelar sin motivo no envía y lo indica; CA3 (respuesta con `cupoLiberado: false` → su texto y sin enlace); con cupo → el enlace correcto; `confirmar_y_llegar` llama a `/llegada`; los filtros se combinan y «Sin citas con estos filtros» ofrece quitarlos; un 409 muestra el mensaje.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Capturas a 1366 y 390 px; revisar que nada se corte.
- [ ] **Step 6: Commit** `feat(frontend): agenda por box y profesional`

### Task 5: Panel de la jefa

**Files:**
- Create: `frontend/src/pantallas/panel/{PantallaPanel,HistorialOfertas}.tsx` y pruebas

**Interfaces:**
- Consumes: `usarPanel`, `usarOfertas`, `usarCupos`.

- Antes de dibujar, cargar el skill `dataviz`.
- Frase principal con los números: «Se recuperaron {recuperados} de {liberados} cupos», con el porcentaje y los «en curso» a la vista. Con `recuperacion: null`: «No hay cupos liberados en estas fechas.»
- Barra apilada de recuperados, en curso y perdidos, con sus valores en texto. Motivos de pérdida y motivos de cancelación como barras horizontales con número.
- Rango `desde` y `hasta` en la URL. Historial de ofertas con filtros por cupo, persona y respuesta.

- [ ] **Step 1: Pruebas**: 6 liberados, 1 recuperado y 5 en curso → los textos y «17 %»; `recuperacion: null` → su texto, sin «NaN»; los motivos muestran los 3 y los 5 valores, también los que son 0; cambiar el rango pide `desde` y `hasta` nuevos; un rango al revés muestra el mensaje de la API; los filtros del historial piden `respuesta=rechaza`; una oferta `sin_efecto` dice «Sin efecto: aceptó otro cupo».
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(frontend): panel de cupos recuperados y perdidos`

### Task 6: Recordatorios

**Files:**
- Create: `frontend/src/pantallas/recordatorios/PantallaRecordatorios.tsx` y prueba

**Interfaces:**
- Consumes: `usarRecordatorios`, `usarCambiarEstado`, `DialogoCancelar` (Tarea 4).

- Lista ordenada (`<ol>`) en el orden de la API, con persona, hora, box, especialidad y `motivo`. Los que están en riesgo se distinguen por ícono y texto. Acciones: «Confirmar» (solo si está `agendada`) y «Cancelar».

- [ ] **Step 1: Pruebas**: respeta el orden recibido; el primero muestra «Riesgo de inasistencia: 2 en 90 días · Aún no confirma»; una `confirmada` no ofrece «Confirmar»; confirmar envía el cambio y vuelve a pedir la lista; sin pendientes → «No quedan citas por recordar este día.»
- [ ] **Step 2–4:** FAIL → implementar → PASS. Run también `npm run test -w @cupos/frontend -- --coverage` → las 4 métricas ≥ 80 %.
- [ ] **Step 5: Commit** `feat(frontend): recordatorios priorizados`
- [ ] **Step 6: Entregar los textos del PR de `feature/frontend-vistas` a `develop`.**

---

## Rama `feature/entrega` (Tareas 7 y 8)

### Task 7: E2E, accesibilidad y CI

**Files:**
- Create: `e2e/{package.json,playwright.config.ts,tsconfig.json}`, `e2e/pruebas/{flujo,accesibilidad,demo}.spec.ts`
- Modify: `package.json` (workspace `e2e`), `.github/workflows/ci.yml`, `frontend/Dockerfile` y `backend/Dockerfile` (copiar `e2e/package.json`, que `npm ci` exige), `.gitignore`

**Interfaces:**
- Consumes: `docker-compose.prod.yml` con `--env-file` de valores de prueba; `BASE_URL`, por defecto `http://127.0.0.1:8080`. Playwright envía `/api` a la API mediante un proxy igual al de Nginx: levanta `vite preview` con el mismo `proxy` del servidor de desarrollo.

- [ ] **Step 1: Pruebas E2E**, cada una en una demo nueva:
  - `flujo`: cancelar CIT-0068 desde la agenda del 17-12 → «Ofrecer el cupo» → PAC-022 → «Rechazó» → PAC-014 → «Aceptó» → el panel dice 6 liberados y 1 recuperado, y la agenda muestra a PAC-014 a las 10:00.
  - `flujo` con teclado: el mismo recorrido hasta la primera oferta, sin ratón.
  - `demo`: el enlace compartido, abierto en otro contexto, muestra la misma oferta; «Empezar de nuevo» vuelve a 5 cupos.
  - `accesibilidad`: axe con las reglas `wcag2a`, `wcag2aa`, `wcag21a` y `wcag21aa` en las 4 vistas, a 1366 y 390 px → cero violaciones; sin desplazamiento horizontal a 360 px.
- [ ] **Step 2:** `npm run e2e` → corregir en las pantallas lo que falle, con su prueba unitaria si es una regla de la interfaz.
- [ ] **Step 3:** Agregar a la CI el trabajo «E2E y accesibilidad» con Chromium, que guarda el informe si falla.
- [ ] **Step 4: Commit** `test(e2e): flujo completo, demo compartida y accesibilidad`

### Task 8: README final y versión 1.0.0

**Files:**
- Modify: `README.md`, `deploy/VPS.md` (solo si cambió algo del contrato)

- [ ] **Step 1: README** con, en este orden: qué es y enlace a la demo; recorrido de 2 minutos para el jurado; ejecutar todo con **un comando**; decisiones (hora simulada, demo por visitante, garantías en la base, sin IA en el producto); criterios CA1 a CA5 con la prueba que cubre cada uno; códigos N°231; lo que quedó fuera y los menores conocidos; rendimiento y equidad con 5.000 personas; **cómo se usó y validó la IA**, con hechos comprobables del historial: diseño aprobado antes del código, pruebas primero, revisión con un revisor independiente y los dos defectos que encontró.
- [ ] **Step 2:** Probar en una carpeta recién clonada el comando del README → la aplicación responde. Expected: funciona sin pasos adicionales.
- [ ] **Step 3: Revisar secretos** en todo el historial: `git log -p --all` con patrones de claves, contraseñas y llaves privadas. Expected: solo valores de desarrollo y de CI. Informar el resultado al usuario antes de que haga público el repositorio.
- [ ] **Step 4: Commit** `docs: README de entrega`
- [ ] **Step 5: Entregar al usuario** los textos del PR de `feature/entrega`, la rama `release/1.0.0` y los pasos del VPS. Después del despliegue, correr el E2E `flujo` contra la URL pública.

---

## Calendario

| Día | Meta |
|---|---|
| 19-12 | Tareas 1 a 3: Cupos utilizable |
| 20-12 | Tareas 4 a 6: las cuatro pantallas, desplegadas como 0.3.0 |
| 21-12 | Tareas 7 y 8, revisión final y versión 1.0.0 |
| 22-12 | Margen para correcciones y entrega |

Si falta tiempo se recorta en este orden: historial con filtros del panel, vista de grilla de la agenda (queda la lista por hora) y recorrido E2E con teclado. No se recortan los criterios CA1 a CA5 ni el README.
