# No-show: cupos que no se pierden (agenda ambulatoria)

Construir la herramienta que usa la secretaria de un centro médico para ver la agenda del día, registrar quién llegó y quién no, y ofrecer cada cupo liberado a la persona correcta de la lista de espera.

---

## El problema

Un centro médico ambulatorio ficticio pierde cerca de 1 de cada 5 horas de consulta por cancelaciones y personas que no llegan. Mientras tanto, la lista de espera de especialistas supera las 6 semanas. Hoy la secretaria llama por teléfono sin un orden claro y no queda registro de a quién se ofreció cada cupo.

---

## Quién lo usa

- **Secretaria de admisión:** maneja la agenda y llama a la lista de espera.
- **Jefa del centro:** quiere saber cuántos cupos se recuperan y por qué se pierden.

---

## Historias de usuario

- Como **secretaria**, quiero ver la agenda del día por profesional y box, con el estado de cada cita.
- Como **secretaria**, quiero registrar que alguien llegó, no asistió o canceló.
- Como **secretaria**, cuando se libera un cupo, quiero ver a quién ofrecérselo primero y por qué.
- Como **secretaria**, quiero registrar si la persona aceptó, rechazó o no contestó, y pasar a la siguiente.
- Como **jefa del centro**, quiero ver cuántos cupos se liberaron, cuántos se recuperaron y el historial de ofertas.

---

## Reglas de negocio

| Código | Regla |
|--------|-------|
| **R1** | **Estados de una cita:** `agendada` → `confirmada` → `llegó` → `atendida`. Desde `agendada` o `confirmada` se puede pasar a `cancelada` o a `no_asistio`. Cualquier otro cambio se rechaza. |
| **R2** | Un cupo queda **liberado** cuando una cita se cancela y faltan **60 minutos o más** para su hora de inicio. Un `no_asistio` no libera cupo porque la hora ya pasó. |
| **R3** | La lista de espera se ordena por **prioridad clínica** (Alta, Media, Baja) y, a igual prioridad, por la **fecha de ingreso más antigua**. |
| **R4** | Solo se puede ofrecer un cupo a quien espera **esa misma especialidad** en **ese mismo centro** y **no tiene otra cita a esa hora**. |
| **R5** | Si la persona rechaza o no contesta, el cupo pasa a la siguiente de la lista. Cada oferta (a quién, cuándo y qué respondió) queda registrada y **no se puede borrar**. |
| **R6** | Dos citas no pueden ocupar el mismo box a la misma hora. |
| **R7** | Quien tuvo **2 o más** `no_asistio` en los últimos **90 días** contados desde la fecha de referencia aparece marcado como «**riesgo de inasistencia**». |

---

## Criterios de aceptación

- **CA1** — Dado un cupo de Cardiología liberado, y en espera PAC-014 (Alta, ingreso 01-12), PAC-022 (Alta, ingreso 28-11) y PAC-031 (Media, ingreso 20-11), cuando pido a quién ofrecerlo, entonces aparece primero **PAC-022**.
- **CA2** — Dada PAC-022 que rechaza la oferta, cuando registro su respuesta, entonces el cupo pasa a **PAC-014** y quedan registradas las dos ofertas.
- **CA3** — Dada una cita cancelada 30 minutos antes de su hora, cuando se cancela, entonces el cupo **no se ofrece**.
- **CA4** — Dada una cita en estado `atendida`, cuando intento marcarla como `no_asistio`, entonces el sistema **lo rechaza**.
- **CA5** — Dada PAC-052 con inasistencias el 05-10 y el 20-11, cuando abro la agenda del 16-12, entonces aparece con la **marca de riesgo**.

---

## Archivos que se reciben por parte de la Clínica

| Archivo | Contenido |
|---------|-----------|
| `agenda.csv` | Unas 150 citas de 3 días: `cita_id`, `fecha_hora`, `duracion_min`, `profesional_id`, `box`, especialidad y su código, tipo de consulta, `paciente_id`, tipo de identificador y estado. |
| `lista_espera.csv` | Unas 40 personas: `paciente_id`, especialidad y su código, prioridad (Alta/Media/Baja), `fecha_ingreso`, `centro_id`. |
| `centros.csv` | Los dos centros ficticios con su código DEIS inventado, región y comuna. |
| `historial_asistencia.csv` | Citas de los últimos 6 meses: `paciente_id`, fecha, estado final. |
| `ejemplos_aceptacion.json` | Los casos de los criterios de aceptación con su resultado esperado, para usar como pruebas. |
| `CODIGOS_N231.md` | Códigos de la Norma Técnica N°231 del Ministerio de Salud que usa el paquete (especialidad, consulta clínica, tipo de identificador, región, comuna) y copia de esas listas, sin cambios. |
| `LEEME.txt` | Aviso de datos 100 % ficticios, diccionario de columnas y fecha de referencia **16-12-2026**. |

---

## Qué se entrega

- Aplicación con interfaz y API (cualquier stack).
- Pruebas de las transiciones de estado y de la regla de la lista de espera.
- README: cómo ejecutar, decisiones, qué dejaste fuera y cómo usaste y validaste la IA.

---

## Suma si…

- Panel de la jefa con cupos liberados y recuperados.
- Recordatorios priorizados: a quién recordar primero según su riesgo de inasistencia.
- Usa en tu modelo los códigos oficiales de especialidad de la Norma Técnica N°231.
- URL desplegada para probar.

---

## Fuera de alcance

- Login real (basta elegir la secretaria en una lista).
- Envío real de llamadas o mensajes.
- Integración con la ficha clínica.

---

## Pregunta para la defensa en el Build Day

- ¿Qué pasaría con tu regla de orden si la lista de espera tuviera 5.000 personas?
