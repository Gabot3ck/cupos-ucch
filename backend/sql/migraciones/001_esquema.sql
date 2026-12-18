-- Esquema de la herramienta de cupos.
-- Horas de agenda y hora simulada: timestamp SIN zona (hora local de Chile, decisión del diseño).
-- Horas reales: timestamptz.
-- Todo dato de trabajo lleva demo_id, que forma parte de sus claves: una demo no puede apuntar a otra.

-- Catálogos (solo lectura para la app, comunes a todas las demos)

create table especialidades (
  codigo         int  primary key,             -- Norma Técnica N°231
  nombre_oficial text not null,
  nombre_corto   text not null unique
);

create table centros (
  id            text primary key,
  nombre        text not null,
  codigo_deis   text not null,
  region_codigo int  not null,
  region_nombre text not null,
  comuna_codigo int  not null,
  comuna_nombre text not null
);

create table secretarias (
  id     text primary key,
  nombre text not null
);

create table historial_asistencia (
  id           bigint generated always as identity primary key,
  paciente_id  text not null,
  fecha        date not null,
  estado_final text not null check (estado_final in ('asistio', 'no_asistio', 'cancelada'))
);
create index historial_asistencia_paciente_idx on historial_asistencia (paciente_id);

-- Datos originales de los CSV; cada demo nueva parte de una copia

create table original_citas (
  cita_id              text primary key,
  inicio               timestamp not null,
  duracion_min         int  not null check (duracion_min > 0),
  profesional_id       text not null,
  box                  text not null,
  especialidad_codigo  int  not null references especialidades,
  tipo_consulta_codigo int  not null,
  paciente_id          text not null,
  tipo_identificador   int  not null,
  estado               text not null check (estado in ('agendada', 'confirmada', 'llego', 'atendida', 'cancelada', 'no_asistio')),
  centro_id            text not null references centros
);

create table original_lista_espera (
  paciente_id         text primary key,
  tipo_identificador  int  not null,
  especialidad_codigo int  not null references especialidades,
  prioridad           text not null check (prioridad in ('Alta', 'Media', 'Baja')),
  fecha_ingreso       date not null,
  centro_id           text not null references centros
);

-- Demos y datos de trabajo

create table demos (
  id             uuid        primary key default uuidv7(),
  creada         timestamptz not null default now(),
  ahora_sim      timestamp   not null,
  siguiente_cita int         not null default 1001
);

create table citas (
  demo_id              uuid not null references demos,
  cita_id              text not null,
  inicio               timestamp not null,
  duracion_min         int  not null check (duracion_min > 0),
  fin                  timestamp generated always as (inicio + duracion_min * interval '1 minute') stored,
  profesional_id       text not null,
  box                  text not null,
  especialidad_codigo  int  not null references especialidades,
  tipo_consulta_codigo int  not null,
  paciente_id          text not null,
  tipo_identificador   int  not null,
  estado               text not null check (estado in ('agendada', 'confirmada', 'llego', 'atendida', 'cancelada', 'no_asistio')),
  centro_id            text not null references centros,
  cupo_origen_id       text,
  primary key (demo_id, cita_id)
);
create index citas_demo_inicio_idx on citas (demo_id, inicio);
create index citas_demo_paciente_idx on citas (demo_id, paciente_id);

create table cupos (
  demo_id       uuid        not null,
  cita_id       text        not null,
  liberado_sim  timestamp   not null,
  liberado_real timestamptz not null default now(),
  primary key (demo_id, cita_id),
  foreign key (demo_id, cita_id) references citas (demo_id, cita_id)
);

alter table citas
  add constraint citas_cupo_origen_fk foreign key (demo_id, cupo_origen_id) references cupos (demo_id, cita_id);
create index citas_demo_cupo_origen_idx on citas (demo_id, cupo_origen_id) where cupo_origen_id is not null;

create table cambios_estado (
  demo_id       uuid        not null,
  id            uuid        not null default uuidv7(),
  cita_id       text        not null,
  de            text check (de in ('agendada', 'confirmada', 'llego', 'atendida', 'cancelada', 'no_asistio')),
  a             text not null check (a in ('agendada', 'confirmada', 'llego', 'atendida', 'cancelada', 'no_asistio')),
  motivo        text check (motivo in ('aviso_paciente', 'salud', 'transporte', 'otro', 'sin_informacion')),
  secretaria_id text references secretarias,
  en_sim        timestamp   not null,
  en_real       timestamptz not null default now(),
  primary key (demo_id, id),
  foreign key (demo_id, cita_id) references citas (demo_id, cita_id)
);
create index cambios_estado_cita_idx on cambios_estado (demo_id, cita_id);

create table lista_espera (
  demo_id             uuid not null references demos,
  paciente_id         text not null,
  tipo_identificador  int  not null,
  especialidad_codigo int  not null references especialidades,
  prioridad           text not null check (prioridad in ('Alta', 'Media', 'Baja')),
  fecha_ingreso       date not null,
  centro_id           text not null references centros,
  salio_con_cita      text,
  primary key (demo_id, paciente_id),
  foreign key (demo_id, salio_con_cita) references citas (demo_id, cita_id)
);
-- R4: la búsqueda de candidatos filtra por demo, centro y especialidad
create index lista_espera_busqueda_idx on lista_espera (demo_id, centro_id, especialidad_codigo);
create index lista_espera_salio_idx on lista_espera (demo_id, salio_con_cita) where salio_con_cita is not null;

create table ofertas (
  demo_id       uuid        not null,
  id            uuid        not null default uuidv7(),
  cupo_id       text        not null,
  paciente_id   text        not null,
  secretaria_id text        not null references secretarias,
  creada_sim    timestamp   not null,
  creada_real   timestamptz not null default now(),
  primary key (demo_id, id),
  constraint ofertas_un_paciente_por_cupo unique (demo_id, cupo_id, paciente_id),
  foreign key (demo_id, cupo_id) references cupos (demo_id, cita_id),
  foreign key (demo_id, paciente_id) references lista_espera (demo_id, paciente_id)
);
create index ofertas_paciente_idx on ofertas (demo_id, paciente_id);

-- La respuesta va en su propia tabla: una oferta nunca se modifica (R5)
create table respuestas_oferta (
  demo_id         uuid        not null,
  oferta_id       uuid        not null,
  respuesta       text        not null check (respuesta in ('acepta', 'rechaza', 'no_contesta')),
  secretaria_id   text        not null references secretarias,
  respondida_sim  timestamp   not null,
  respondida_real timestamptz not null default now(),
  primary key (demo_id, oferta_id),
  foreign key (demo_id, oferta_id) references ofertas (demo_id, id)
);

-- Permisos base del rol de la app; 002 agrega lo demás
grant usage on schema public to cupos_app;
grant select, insert on all tables in schema public to cupos_app;
