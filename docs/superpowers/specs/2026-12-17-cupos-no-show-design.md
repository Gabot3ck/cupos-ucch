# Diseño: cupos que no se pierden

Estado: **aprobado por el usuario el 2026-12-17**.

Fuentes: `No-show_cupos_que_no_se_pierden.md` (enunciado, la autoridad) y
`datos/` (`LEEME.txt`, `ejemplos_aceptacion.json`, CSV). Las decisiones
marcadas **[propuesta]** no vienen del enunciado; el usuario las aprobó todas el
2026-12-17.

## 1. Intención

Una secretaria de admisión ve la agenda, registra qué pasó con cada cita y
ofrece cada cupo liberado a la persona correcta, sabiendo por qué es ella. La
jefa del centro ve cuántos cupos se liberan, cuántos se recuperan y por qué se
pierden.

Es la entrega de un desafío de la Clínica UC Christus: plazo el 22-12-2026 y,
si pasa, pitch en el Build Day del 08-01-2027. El éxito es que el jurado pueda
probarla sin ayuda, que las reglas no fallen y que el autor pueda defender cada
decisión.

## 2. Objetivos y límites

**Objetivos, en orden de construcción**

1. R1 a R7 y CA1 a CA5, con pruebas.
2. Flujo de la secretaria: agenda, cupos y ofertas.
3. URL pública desde temprano, aunque la app esté incompleta.
4. Panel de la jefa.
5. Recordatorios priorizados por riesgo.

**Fuera de alcance:** login real, envío real de llamadas o mensajes, ficha
clínica, crear o reagendar citas a mano, editar la lista de espera, y cupos
cancelados por ausencia del profesional.

**Sería un fracaso si:** se ofrece un cupo a quien no corresponde, se puede
alterar el historial de ofertas, o la secretaria no entiende el orden.

**Sin IA dentro del producto.** El orden debe ser predecible y explicable. La
IA se usa para desarrollar y el README cuenta cómo se usó y se validó.

## 3. Enfoques considerados

| Enfoque | Resultado |
|---|---|
| **A. React + Express + PostgreSQL** | **Elegido por el usuario.** Conoce el stack, y la base garantiza R5 y R6 |
| B. Next.js + PostgreSQL | Descartado: API menos separada y distinta de su forma de trabajo |
| C. React + Express + SQLite | Descartado: garantías más débiles |

## 4. Tecnología

- TypeScript en todo. Node 26.15.1 (LTS), fijado en `.nvmrc`, `engines` y la
  imagen de Docker (decidido con el usuario).
- **Backend:** Express 5.3.0 (decidido con el usuario), `pg` sin ORM, `zod`.
- **Documentación de la API (decidido con el usuario):** Swagger UI en
  `/api/docs` con `swagger-ui-express`. El documento OpenAPI se genera desde los
  mismos esquemas `zod` que validan las rutas (`@asteasolutions/zod-to-openapi`),
  así la documentación no se desfasa del código. Una prueba verifica que toda
  ruta registrada aparece en el documento.
- **Frontend:** React 19, Vite, Tailwind 4.
- **Base:** PostgreSQL con `btree_gist`.
- **Pruebas:** Vitest, Supertest, Testing Library y Playwright. Se usa Vitest y
  no Jest, como en `reporte-stock` **[propuesta]**.
- **Ejecución:** Docker Compose, con la API y el frontend en contenedores
  separados.
- Nombres de dominio en español. Carpetas `backend/`, `frontend/`, `e2e/`.

**Arquitectura.** Monorepo con npm workspaces y dos aplicaciones independientes:

```
backend/     API REST (Express). Se ejecuta, prueba y documenta sola.
frontend/    SPA (React). Solo habla con la API por HTTP.
compartido/  Esquemas zod y tipos de las peticiones y respuestas.
e2e/         Pruebas Playwright contra las dos aplicaciones.
```

La API no conoce al frontend: cualquier cliente puede usarla con Swagger como
contrato. `compartido/` evita que el frontend y la API se desfasen; no contiene
lógica.

No es MVC: el backend no tiene vistas. Se organiza por módulo (`citas`, `cupos`,
`ofertas`, `demos`, `panel`) y cada módulo tiene tres capas:

- `dominio/`: reglas como funciones puras, sin Express ni base de datos.
- `servicio`: abre la transacción, carga datos, llama a las reglas y guarda.
- `rutas`: valida con zod, llama al servicio y traduce errores a HTTP.

El SQL vive en funciones de acceso a datos por módulo. El frontend se organiza
por pantalla, con un cliente HTTP tipado y TanStack Query para carga, errores y
refresco.

**Paradigma: funcional, sin clases [propuesta].** El dominio son funciones puras
que reciben datos y `ahora`, y devuelven un resultado o un error tipado, sin
efectos. Los servicios y las rutas son funciones; las dependencias (conexión a la
base) se pasan como parámetro, no se inyectan en clases. Los datos son tipos
inmutables, no objetos con métodos.

## 5. Reglas, precisadas

**Hora simulada [propuesta].** Los datos son del 16 al 18-12-2026 y la
referencia es el 16-12-2026 12:00. Toda regla recibe `ahora` como parámetro. La
hora se guarda en la base, una por demo, parte en la referencia y no avanza
sola. Se cambia desde la barra superior, solo hacia adelante y hasta el 18-12
18:00, para que el historial sea coherente. Para volver atrás se empieza una
demo nueva. Cada registro guarda la hora simulada y la real. Las horas son
locales de Chile, sin zona horaria.

**Una demo por visitante (decidido con el usuario).** La URL es pública y no se
sabe si el jurado revisará junto o por separado. Al entrar por primera vez se
crea una demo con los datos originales, sin pedir nada.

- El navegador recuerda su demo. Al volver, sigue donde quedó.
- **«Compartir esta demo»** copia un enlace; quien lo abre entra a la misma
  demo, con los mismos datos y reloj.
- **«Empezar de nuevo»** crea otra demo, previa confirmación. No borra ni
  modifica la anterior, así que R5 se mantiene.
- Si el enlace no existe, se avisa y se ofrece empezar una demo nueva.

**R1. Estados.** Valores de los CSV: `agendada`, `confirmada`, `llego`,
`atendida`, `cancelada`, `no_asistio`. Transiciones:

- `agendada` → `confirmada`, `cancelada`, `no_asistio`
- `confirmada` → `llego`, `cancelada`, `no_asistio`
- `llego` → `atendida`

Todo lo demás se rechaza, incluido `agendada` → `llego`. Para quien llega sin
haber confirmado, la pantalla ofrece «Confirmar y registrar llegada», que hace
las dos transiciones válidas en una transacción y registra ambas
**[propuesta]**. `no_asistio` solo se acepta desde la hora de inicio, porque R2
supone que la hora ya pasó **[propuesta]**. `llego` solo se acepta desde el día de
la cita: registrarlo antes por error no se podría deshacer **[propuesta,
aprobada por el usuario el 2026-12-19]**.

**R2. Liberación.** Al cancelar, si `inicio - ahora >= 60 min` se crea un cupo.
Con 60 minutos exactos se libera; con 59, no. El límite mira el momento de la
cancelación: un cupo ya liberado se puede ofrecer hasta su hora de inicio. Al
cancelar se pide un motivo: `otra_hora`, `no_puede_asistir`, `ya_no_necesita`,
`error_agendamiento`, `otro` (cambiados por el usuario el 2026-12-21: los
anteriores `aviso_paciente`, `salud` y `transporte` se conservan en el historial y
el panel los cuenta como `otro`)
**[propuesta]**.

**Cupos iniciales.** Las 5 citas futuras que vienen canceladas (CIT-0052, 0092,
0097, 0146 y 0148) ya lo estaban a las 12:00 del 16-12, con más de 60 minutos
de margen. La carga crea sus cupos con esa hora y motivo `sin_informacion`.

**R3. Orden.** Prioridad (Alta, Media, Baja), luego `fecha_ingreso` más antigua
y, si aún hay empate, `paciente_id` ascendente **[propuesta]**.

**R4. Elegibilidad.** Misma `especialidad_codigo`, mismo `centro_id` y ninguna
cita no cancelada que se **solape** con el cupo, comparando intervalos
`[inicio, fin)`. Toda la agenda es de CEN-01, según `LEEME.txt`. También se
salta a quien ya recibió una oferta de ese mismo cupo (R5). Cada persona
saltada se muestra con su motivo.

**Ofertas en paralelo.** Tener otra oferta sin responder no excluye a nadie:
R4 no lo pide y saltarla contradiría el ejemplo de CIT-0068, que espera primero
a PAC-022. La pantalla avisa que la persona tiene otra oferta abierta.

**R5. Ofertas.** La secretaria inicia la primera oferta. Al registrar `rechaza`
o `no_contesta`, la misma transacción guarda la respuesta y crea la oferta a la
siguiente persona elegible. Por eso CA2 espera 2 ofertas. Si no queda nadie, el
cupo queda «sin candidatos». Quien rechaza o no contesta sigue en la lista para
otros cupos. No hay segunda ronda para un mismo cupo: es la lectura literal de
R5, y el README la menciona como mejora posible **[propuesta]**. Si se cancela
una cita recuperada, el cupo que nace salta a quienes rechazaron o no contestaron
esa misma hora en los cupos anteriores de la cadena (pedido del usuario,
2026-12-21): no tiene sentido volver a llamarlos por la hora que ya rechazaron.

**Al aceptar [propuesta]:** en una transacción se guarda la respuesta, se crea
una cita `agendada` con la hora, duración, profesional y box del cupo, tipo de
consulta 1 (Primera consulta), y la persona sale de la lista de espera. Sus
otras ofertas sin responder quedan «sin efecto: aceptó otro cupo». Ese estado
se calcula y no modifica el registro; esos cupos vuelven a `libre`. Si la cita
nueva se cancela, se aplica R2 y puede nacer otro cupo. La persona no vuelve
sola a la lista de espera.

**Vencimiento.** Si `ahora >= inicio`, el cupo no admite ofertas nuevas ni
aceptación. Una oferta pendiente aún puede cerrarse con `rechaza` o
`no_contesta`, sin pasar a otra persona.

**R6. Box.** Dos citas no canceladas del mismo centro y box no pueden
solaparse.

**R7. Riesgo.** Dos o más `no_asistio` entre `fecha(ahora) - 90 días` y
`fecha(ahora)`, ambos incluidos. Suma `historial_asistencia.csv` y la agenda
**[propuesta]**. Así, PAC-239 queda en riesgo: una en el historial y otra el
16-12. El riesgo es informativo y no cambia el orden de R3.

## 6. Datos

| Tabla | Contenido |
|---|---|
| `demos` | Identificador aleatorio (UUID), creación y hora simulada |
| `centros`, `especialidades` | Código oficial N°231, nombre oficial y nombre corto |
| `secretarias` | Lista ficticia para elegir quién opera |
| `citas` | Columnas del CSV, `centro_id`, `fin` y `cupo_origen_id` opcional |
| `cambios_estado` | Cita, de, a, motivo, secretaria, hora simulada y real |
| `cupos` | Cita cancelada (única), hora de liberación |
| `lista_espera` | Columnas del CSV y la cita con la que salió, si salió |
| `historial_asistencia` | Columnas del CSV |
| `ofertas` | Cupo, entrada de lista, paciente, secretaria, horas |
| `respuestas_oferta` | Oferta (clave primaria), respuesta, secretaria, horas |

`citas`, `cambios_estado`, `cupos`, `lista_espera`, `ofertas` y
`respuestas_oferta` llevan `demo_id`, que forma parte de sus claves,
restricciones e índices. Las claves foráneas lo incluyen, para que una demo no
pueda apuntar a datos de otra. Los catálogos y `historial_asistencia` son de
solo lectura y comunes. Crear una demo copia los datos originales en una
transacción.

**Garantías en la base**

- R5: `ofertas`, `respuestas_oferta` y `cambios_estado` solo admiten inserción.
  Un trigger rechaza `UPDATE`, `DELETE` y `TRUNCATE`, y el rol de la app no
  tiene esos permisos. La respuesta va en otra tabla para no modificar nunca
  una oferta.
- R6: restricción de exclusión por demo, centro, box e intervalo, sin
  canceladas.
- R4: restricción equivalente por demo, paciente e intervalo.
- Una persona no recibe dos ofertas del mismo cupo: `(cupo, paciente)` único.
- Para ofrecer o responder se bloquea la fila del cupo y la de la persona en la
  lista. Con dos secretarias a la vez, una gana y la otra recibe un aviso.

El estado del cupo se calcula: `libre`, `en_oferta`, `recuperado`,
`sin_candidatos` o `vencido`.

La carga inicial valida los CSV con `zod` y falla si algo no cuadra. El
historial trae una fila duplicada (PAC-206, 02-11, `asistio`): se conserva, no
afecta a R7.

## 7. API

| Método y ruta | Uso |
|---|---|
| `GET /api/salud` | Estado del servicio y la base |
| `POST /api/demos` | Crear una demo y devolver su identificador |
| `GET /api/catalogos` | Secretarias, especialidades, profesionales, boxes |
| `GET /api/reloj`, `PUT /api/reloj` | Leer y adelantar la hora simulada |
| `GET /api/agenda?fecha=` | Citas del día, con riesgo y acciones permitidas |
| `POST /api/citas/:id/estado` | Cambiar estado |
| `POST /api/citas/:id/llegada` | Confirmar y registrar llegada |
| `GET /api/cupos` | Cupos con su estado |
| `GET /api/cupos/:id/candidatos` | Elegibles en orden, saltados y motivos |
| `POST /api/cupos/:id/ofertas` | Ofrecer a la primera persona elegible |
| `POST /api/ofertas/:id/respuesta` | `acepta`, `rechaza` o `no_contesta` |
| `GET /api/panel?desde=&hasta=` | Indicadores de la jefa |
| `GET /api/ofertas` | Historial, con filtros |
| `GET /api/recordatorios?fecha=` | A quién recordar primero |

`POST .../ofertas` no recibe paciente: lo decide el servidor. La pantalla envía
a quién esperaba y, si cambió, recibe 409 y se actualiza.

Los errores llevan `{ codigo, regla, mensaje }`: 400 por datos inválidos, 404
si no existe y 409 si una regla lo impide. El mensaje dice qué hacer. Las
escrituras llevan `secretaria_id`. Salvo salud, catálogos y crear demo, toda
petición lleva el identificador de la demo en la cabecera `X-Demo-Id`.

## 8. Pantallas

Cuatro vistas: **Agenda**, **Cupos**, **Panel** y **Recordatorios**. La barra
superior muestra el centro, la secretaria elegida y la hora simulada, y un menú
con «Compartir esta demo» y «Empezar de nuevo».

**Agenda.** Grilla de box y profesional por hora en escritorio; lista por hora
en el celular. Filtros por profesional, box y estado. Solo muestra acciones
permitidas. El estado se entiende por texto e ícono, no solo por color.

```
 Mié 16 dic · Hora simulada 12:00        Secretaria: [Ana ▾]
        B1 · PROF-01       B8 · PROF-08
 14:00  PAC-…              PAC-052
        Confirmada         Agendada  ⚠ Riesgo de inasistencia
        [Llegó] [⋯]        [Confirmar] [⋯]
```

La posición de PAC-052 en el dibujo es ilustrativa.

**Cupos.** A la izquierda los cupos, del más próximo al más lejano; a la
derecha, el elegido. Es la pantalla central.

```
 Cardiología · jue 17 dic 10:00 · B1 · PROF-01
 ┌ Ofrecer primero a PAC-022 ─────────────────────────┐
 │ Prioridad Alta · espera desde el 28-11 (18 días)   │
 │ Es la de mayor prioridad que lleva más tiempo      │
 │ [Ofrecer cupo]                                     │
 │ luego: [Aceptó] [Rechazó] [No contestó]            │
 └────────────────────────────────────────────────────┘
 Siguientes: 2. PAC-014 · Alta · 01-12   3. PAC-031 · Media
 No corresponde: PAC-070 · espera en otro centro
 Ofertas de este cupo: (registro permanente)
```

**Panel.** El rango filtra por la fecha de la cita, no por la de liberación.
Se cuentan horas de box: si la misma hora se libera dos veces, cuenta una.

- **Liberado:** hora con al menos un cupo.
- **Recuperado:** hora liberada que hoy tiene una cita nueva no cancelada.
- **En curso:** hora liberada, sin recuperar y aún no vencida.
- **Recuperación:** recuperados / liberados, con los «en curso» a la vista.

También muestra los motivos de pérdida (inasistencia, cancelación con menos de
60 minutos y cupo vencido sin recuperar; cada hora perdida tiene un solo motivo), los motivos de cancelación y el
historial de ofertas, con filtros.

**Recordatorios.** Citas futuras `agendada` o `confirmada` del día elegido.
Orden: en riesgo primero, más inasistencias en 90 días, `agendada` antes que
`confirmada`, y hora más próxima **[propuesta]**. Muestra el motivo y permite
confirmar o cancelar.

**Transversal:** WCAG 2.1 AA, uso completo con teclado, objetivos de 44 px,
móvil primero, estados de carga y error, y diálogo con motivo al cancelar.
`lang="es-CL"`, título por vista y `noindex`: es una herramienta interna, sin
SEO.

**Estilo visual (decidido con el usuario el 2026-12-19).** Colores iguales a los
de la reserva de horas de UC Christus, medidos en su captura, con Montserrat y
el logo que entregó el usuario:

| Uso | Color |
|---|---|
| Morado principal, morado secundario | `#671E75`, `#823690` |
| Azul de íconos, bordes y foco | `#307FE2` |
| Lila, texto sobre lila, fondo suave | `#D1C4E9`, `#5B2E91`, `#F2EFF6` |
| Grises de paneles y campos | `#EEEEEE`, `#E9E9E9`, `#D9D9D9` |
| Línea, texto, texto secundario | `#C5C5C5`, `#373737`, `#5F5F5F` |

El azul sobre blanco no llega al contraste AA en texto pequeño: se usa solo en
íconos, bordes y foco. La pantalla Cupos sigue la opción «Lista y ficha»: cupos
a la izquierda y, a la derecha, la persona que corresponde destacada en morado
sobre la lista de espera completa. El pie indica que es una demo del challenge
con datos ficticios.

## 9. Pruebas

- **Dominio:** todas las combinaciones de estado de R1; bordes de R2 (59, 60 y
  61 min) y R7 (día 90 y 91); orden, empates y solapes.
- **Aceptación:** lee `ejemplos_aceptacion.json` y comprueba CA1 a CA5 y los
  dos casos adicionales (CIT-0068 y CIT-0088).
- **Integración con PostgreSQL:** triggers, exclusiones, transacciones y dos
  secretarias respondiendo a la vez. Aislamiento: lo hecho en una demo no se ve
  en otra.
- **Interfaz:** Testing Library. **E2E:** cancelar, ofrecer, rechazar, aceptar
  y ver el resultado en el panel.
- Cobertura mínima de 80 % en backend y frontend.

**Pregunta de la defensa (5.000 personas).** La consulta filtra por centro y
especialidad con un índice, y el orden usa la misma función pura. Un script
mide el tiempo con 5.000 personas y el README publica el resultado. El problema
de fondo es la equidad: con prioridad estricta, alguien de prioridad Baja puede
no ser llamado nunca. Se cumple R3 tal cual y el dilema se plantea en el README
y el pitch, sin cambiar la regla.

## 10. Despliegue

VPS en Contabo con Ubuntu, Docker y Nginx en el host con Let's Encrypt, igual
que el staging de `cms-strapi-dev`. Dominio con sslip.io, derivado de la IP; sin
dominio propio no se usa Cloudflare. Docker Compose levanta `api`, `web` (los
archivos del frontend) y `db`, con puertos ligados a `127.0.0.1`. Nginx envía
`/api` a la API y el resto al frontend. Express usa `trust proxy` para leer la
IP real. La base no se expone a internet y los secretos van en
`.env`, fuera del repositorio. El despliegue y el push los hace el usuario.

Crear demos tiene un límite por dirección IP, holgado porque el jurado puede
compartir la red de la clínica **[propuesta]**. Las demos no se borran: cada una
ocupa unos cientos de filas. El servidor debe seguir activo al menos hasta el
08-01-2027.

## 11. Entrega

Aplicación, pruebas y README: cómo ejecutar con un comando, decisiones, lo que
quedó fuera, y cómo se usó y validó la IA. Commits solo con aprobación del
usuario.

## 12. A criterio de quien construye

Estructura interna de módulos, SQL exacto, librerías menores, manejo de estado
en el frontend y textos de apoyo, respetando lo anterior.
