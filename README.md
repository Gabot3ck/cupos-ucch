# Cupos que no se pierden

Herramienta para que una secretaria de admisión registre qué pasa con cada cita y
ofrezca cada cupo liberado a la persona correcta de la lista de espera, sabiendo
por qué es ella. La jefa del centro ve cuántos cupos se liberan, cuántos se
recuperan y por qué se pierden. Challenge de la Clínica UC Christus, con datos
100 % ficticios.

**Demo pública:** el enlace va en el formulario de entrega. No pide cuenta: cada
visitante recibe su propia copia de los datos.

## Recorrido de 2 minutos

La demo parte el miércoles 16-12-2026 a las 12:00, la fecha de referencia del
enunciado.

1. **Agenda** → `jue 17-12` → cita de PAC-200 (10:00, box B1) → **Cancelar** →
   elige un motivo → **Cancelar la cita** → **Ofrecer el cupo**.
2. **Cupos** muestra primero a **PAC-022** y explica por qué. **Ofrecer cupo** →
   **Rechazó**: el cupo pasa solo a **PAC-014** y quedan las dos ofertas.
3. **Aceptó** → la cita de PAC-014 queda en la agenda, en el mismo box y hora.
4. **Panel** dice «Se recuperó 1 de 6 cupos» y guarda el historial de ofertas.
5. **Recordatorios** ordena a quién llamar primero. PAC-052 lleva la marca de
   riesgo de inasistencia.

En la barra superior, **Hora simulada** adelanta el reloj (por ejemplo, para
cancelar con menos de 60 minutos) y **Esta demo** copia un enlace para verla entre
varias personas, o empieza de nuevo.

## Ejecutar

Solo requiere Docker, con el puerto 8080 libre:

```bash
docker compose -f docker-compose.local.yml up -d --build --wait
```

Abre <http://localhost:8080>. La documentación de la API (Swagger) está en
<http://localhost:8080/api/docs/>. Para detenerla y borrar sus datos:
`docker compose -f docker-compose.local.yml down -v`.

### Desarrollo

Requiere Node 26.15.1 (`.nvmrc`) y Docker. Copia `.env.example` como `.env`.

```bash
npm install
npm run db:levantar                    # PostgreSQL en 127.0.0.1:15432
npm run db:preparar -w @cupos/backend  # migraciones y datos originales
npm run dev -w @cupos/backend          # API en http://localhost:3000
npm run dev -w @cupos/frontend         # interfaz en http://localhost:5173
```

### Pruebas

Las de integración y de punta a punta necesitan `npm run db:levantar`.

```bash
npm test                                         # unidad e interfaz
npm run test:cobertura -w @cupos/backend         # backend completo, cobertura ≥ 80 %
npm run test -w @cupos/frontend -- --coverage    # interfaz, cobertura ≥ 80 %
npm run e2e                                      # punta a punta y accesibilidad, con Chrome
```

GitHub Actions corre los tipos, estas pruebas y la construcción de las imágenes en
cada pull request a `develop` y `main`.

## Criterios de aceptación

Las pruebas de aceptación del backend leen los casos de
`datos/ejemplos_aceptacion.json`, sin copiarlos a mano.

| Criterio | Regla o servicio | Con la base o la pantalla |
|---|---|---|
| **CA1** PAC-022 va primero | `backend/src/aceptacion.test.ts` | `backend/test/aceptacion.int.test.ts`, `e2e/pruebas/flujo.spec.ts` |
| **CA2** Al rechazar, pasa a PAC-014 y quedan 2 ofertas | `backend/test/aceptacion.int.test.ts` | `PantallaCupos.test.tsx`, `e2e/pruebas/flujo.spec.ts` |
| **CA3** Cancelar con 30 minutos no libera | `backend/src/aceptacion.test.ts` | `backend/test/citas.int.test.ts`, `e2e/pruebas/flujo.spec.ts` |
| **CA4** `atendida` no pasa a `no_asistio` | `backend/src/aceptacion.test.ts` | `backend/test/citas.int.test.ts`, `e2e/pruebas/flujo.spec.ts` |
| **CA5** PAC-052 con marca de riesgo | `backend/src/aceptacion.test.ts` | `backend/test/citas.int.test.ts`, `e2e/pruebas/flujo.spec.ts` |

Las transiciones de R1 se prueban en todas sus combinaciones
(`backend/src/modulos/citas/dominio/estados.test.ts`).

## Decisiones

- **Las reglas son funciones puras** en `dominio/`, sin Express ni base de datos.
  Reciben la hora como parámetro. La interfaz no repite reglas: muestra las
  acciones y explicaciones que entrega la API.
- **La base garantiza lo que no puede fallar**, aunque el código tenga un error:
  PostgreSQL impide dos citas en el mismo box (R6) o de la misma persona a la misma
  hora (R4), y rechaza modificar o borrar ofertas, respuestas y cambios de estado
  (R5).
- **Hora simulada.** Los datos son de 3 días fijos: con la hora real, las reglas de
  60 minutos y 90 días no se podrían probar. Solo avanza, para que el historial sea
  coherente.
- **Una demo por visitante**, para que dos personas del jurado no se pisen. Con el
  enlace pueden compartirla.
- **Sin IA dentro del producto.** El orden debe ser predecible y se debe poder
  explicar a quien pregunte por qué no lo llamaron.
- **El riesgo de inasistencia no cambia el orden de la lista (R3):** solo informa y
  ordena los recordatorios.

Donde el enunciado no define, se decidió:

| Situación | Decisión |
|---|---|
| Faltan exactamente 60 minutos | El cupo se libera |
| Misma prioridad y misma fecha de ingreso | Va primero el menor `paciente_id` |
| Alguien llega sin haber confirmado | «Confirmar y registrar llegada» hace los dos cambios y registra ambos |
| Registrar una llegada | Solo desde el día de la cita, porque no se puede deshacer |
| Marca de riesgo en la agenda | Solo en citas agendadas o confirmadas: en las demás ya no hay nada que anticipar |
| Cupo que nace de una cita recuperada | Salta a quienes rechazaron o no contestaron esa misma hora en los cupos anteriores; para otros horarios siguen en la lista |
| La persona acepta | Se crea su cita y sale de la lista; sus otras ofertas abiertas quedan sin efecto |
| La persona rechaza o no contesta | Sigue en la lista para otros cupos, sin segunda ronda en el mismo |
| Rechazó o no contestó otro cupo ese mismo día | Conserva su lugar; la pantalla avisa a qué hora, para preguntarle si otra hora le acomoda |
| Motivo de cancelación | Pide otra hora, No puede asistir, Ya no necesita la atención, Error de agendamiento u Otro: cada uno sugiere una acción distinta a la jefa |

El detalle está en el
[diseño](docs/superpowers/specs/2026-12-17-cupos-no-show-design.md).

## Códigos de la Norma Técnica N°231

Las especialidades, regiones y comunas se guardan con su código oficial. El nombre
sale de las listas entregadas en `datos/codigos_n231/`, y la carga se detiene si un
código no existe en ellas. La cita que nace de la lista de espera usa el tipo de
consulta 1, «Primera consulta».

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

## Cómo se usó y se validó la IA

Se desarrolló con Claude Code y sus skills: `superpowers` para el método
(diseño, plan, pruebas primero, depuración, verificación y revisión de código),
`frontend-design`, `dataviz`, `vercel-react-best-practices` y
`supabase-postgres-best-practices`. El autor decidió el stack, aprobó el diseño y
las reglas no definidas, eligió la propuesta visual, revisó la aplicación como
usuario y pidió los cambios, editó código a mano en varias ocasiones, unió cada
pull request y ejecutó los despliegues. La IA escribió la mayor parte del código y
de las pruebas. Para no confiar a ciegas:

1. **Diseño antes que código.** El historial parte con el diseño aprobado
   (`b6fd096`) y el plan (`71ac67a`); el primer código es posterior. Están en
   [`docs/superpowers/`](docs/superpowers/).
2. **Pruebas primero.** Cada regla partió de una prueba que fallaba. Los resultados
   esperados salen del archivo de la clínica, no de la IA.
3. **Revisión independiente.** Otro agente, sin el contexto de quien escribió,
   revisó el código. En la API encontró dos defectos que las pruebas no cubrían:
   se podía registrar la llegada a una cita de un día futuro, y el panel mostraba
   una hora perdida con dos motivos. Ambos se corrigieron con su prueba.
   En las pantallas encontró uno grave: con una respuesta rápida del servidor, un
   doble clic en «Rechazó» también registraba el rechazo de la persona siguiente,
   sin vuelta atrás. Además encontró seis importantes, como un enlace compartido
   dañado que bloqueaba la aplicación. Cada uno se reprodujo con una prueba que
   fallaba y luego se corrigió.
4. **Uso real.** El recorrido completo se repitió en el navegador. Así aparecieron
   errores que las pruebas con datos simulados no veían: botones fuera de su
   tarjeta, citas superpuestas y datos anteriores visibles por un instante.
5. **Accesibilidad medida** con axe (WCAG 2.1 AA) en las cuatro pantallas, en
   escritorio y celular, más un recorrido solo con teclado. Una revisión automática
   no reemplaza probar con personas que usan lector de pantalla.

## Qué quedó fuera

- Por el enunciado: login real, envío de llamadas o mensajes y ficha clínica.
- Por decisión: crear o reagendar citas a mano, editar la lista de espera, cupos por
  ausencia del profesional y una segunda ronda de ofertas para el mismo cupo.

**Mejoras propuestas:**

- **Ofrecer otro día al rechazar.** Hoy las respuestas son las tres del enunciado:
  aceptó, rechazó o no contestó. Al rechazar, se podría registrar qué días u
  horarios le acomodan a la persona y ofrecerle primero esos cupos, o reagendarla
  de inmediato.
- **Aprovechar el aviso del mismo día.** La pantalla ya avisa si la persona
  rechazó o no contestó otro cupo ese día. Con la preferencia anterior, el sistema
  podría saltarla solo cuando la hora nueva tampoco le acomoda.
- **La persona llega, pero se retira sin atenderse.** R1 solo permite pasar de
  `llegó` a `atendida` y rechaza cualquier otro cambio, así que hoy no se puede
  registrar. Se propone un estado «Se retiró», que no cuente como inasistencia, y
  que muestre el motivo en el panel. Si se registra con tiempo, el resto de esa
  hora no sirve para otra persona, pero el dato explica esperas largas o atrasos.

**Detalles menores conocidos:**

- Si alguien adelanta el reloj de una demo compartida justo mientras otra persona
  guarda, se puede usar la hora anterior.
- Un identificador mal codificado en la URL de la API (`%` suelto) responde 500 en
  vez de 400.
- Un listado puede mezclar un cambio simultáneo hasta la siguiente actualización.
- El usuario de base de datos de la aplicación puede insertar en los catálogos,
  aunque la API no lo hace.
- Tras una cancelación tardía, el panel muestra la hora como «en curso» hasta su
  inicio.
- Si la cita de quien aceptó se cancela después, el cupo original sigue como
  «Recuperado» en la lista y en su lugar nace un cupo nuevo.
- El panel cuenta como «todavía se puede recuperar» un cupo futuro aunque ya no
  quede nadie en la lista para él.
- En el celular, el historial de ofertas del panel no muestra cuándo ni quién hizo
  cada oferta; la pantalla del cupo sí.
- Si se cierra el diálogo mientras se cancela una cita, no se ve el mensaje final;
  la agenda sí muestra el resultado.

## Tecnología

TypeScript en todo el proyecto, con npm workspaces.

| Carpeta | Contenido |
|---|---|
| `backend/` | API REST: Node 26, Express 5, PostgreSQL 18 sin ORM, zod, Swagger |
| `frontend/` | Interfaz: React 19, Vite, Tailwind 4, TanStack Query |
| `compartido/` | Esquemas y tipos de las peticiones y respuestas |
| `e2e/` | Playwright y axe |
| `datos/` | Archivos entregados por el challenge, sin cambios |
| `deploy/` | Guía y verificación del servidor |

## Despliegue

VPS **nuevo** en Contabo (Ubuntu 24.04) con Docker, Nginx y Let's Encrypt, sin
dominio propio: el nombre sale de la IP con [sslip.io](https://sslip.io). Nginx
envía `/api` a la API y el resto al frontend. Pasos y verificaciones en
[`deploy/VPS.md`](deploy/VPS.md); `deploy/verificar-vps.sh` revisa el servidor
completo.

## Ramas

Git Flow: `feature/*` se une a `develop`, y `release/*` a `main` con un tag por
versión. `main` es lo desplegado. Los mensajes siguen
[Conventional Commits](https://www.conventionalcommits.org/es/).
