-- Garantías que la base hace cumplir aunque la aplicación falle.

create extension if not exists btree_gist;

-- R6: dos citas no canceladas del mismo centro y box no se solapan.
alter table citas add constraint citas_box_sin_solape
  exclude using gist (demo_id with =, centro_id with =, box with =, tsrange(inicio, fin) with &&)
  where (estado <> 'cancelada');

-- R4: una persona no tiene dos citas no canceladas que se solapen.
alter table citas add constraint citas_paciente_sin_solape
  exclude using gist (demo_id with =, paciente_id with =, tsrange(inicio, fin) with &&)
  where (estado <> 'cancelada');

-- R5: ofertas, respuestas y cambios de estado solo admiten inserción, incluso para el dueño.
create function solo_insercion() returns trigger
language plpgsql as $$
begin
  raise exception '% es de solo inserción (R5): el registro no se modifica ni se borra', tg_table_name
    using errcode = 'P0001';
end;
$$;

create trigger ofertas_solo_insercion before update or delete on ofertas
  for each row execute function solo_insercion();
create trigger ofertas_sin_truncate before truncate on ofertas
  for each statement execute function solo_insercion();

create trigger respuestas_oferta_solo_insercion before update or delete on respuestas_oferta
  for each row execute function solo_insercion();
create trigger respuestas_oferta_sin_truncate before truncate on respuestas_oferta
  for each statement execute function solo_insercion();

create trigger cambios_estado_solo_insercion before update or delete on cambios_estado
  for each row execute function solo_insercion();
create trigger cambios_estado_sin_truncate before truncate on cambios_estado
  for each statement execute function solo_insercion();

-- Permisos: la app solo actualiza el reloj de la demo, el estado de las citas y
-- la salida de la lista de espera. Nunca borra ni trunca.
grant update (ahora_sim, siguiente_cita) on demos to cupos_app;
grant update (estado) on citas to cupos_app;
grant update (salio_con_cita) on lista_espera to cupos_app;
