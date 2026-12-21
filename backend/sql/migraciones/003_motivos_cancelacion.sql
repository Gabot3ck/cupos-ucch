-- Motivos de cancelación que ayudan a decidir (21-12-2026). El historial es de solo
-- inserción (R5): las filas con los motivos anteriores se conservan tal cual, así que
-- la base los sigue aceptando. La API ya no permite registrarlos, y el panel los
-- cuenta como «otro».
alter table cambios_estado drop constraint cambios_estado_motivo_check;
alter table cambios_estado add constraint cambios_estado_motivo_check check (motivo in (
  'otra_hora', 'no_puede_asistir', 'ya_no_necesita', 'error_agendamiento', 'otro', 'sin_informacion',
  'aviso_paciente', 'salud', 'transporte'
));
