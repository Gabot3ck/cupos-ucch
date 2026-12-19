import type { CitaAgenda, EstadoCita } from '@cupos/compartido';

export type Filtros = { readonly profesionalId?: string; readonly box?: string; readonly estado?: EstadoCita };

/** Citas que cumplen todos los filtros presentes. */
export const filtrarCitas = (citas: readonly CitaAgenda[], { profesionalId, box, estado }: Filtros): readonly CitaAgenda[] =>
  citas.filter((c) => (!profesionalId || c.profesionalId === profesionalId) && (!box || c.box === box) && (!estado || c.estado === estado));
