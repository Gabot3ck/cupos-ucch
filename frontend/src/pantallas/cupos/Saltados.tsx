import type { CandidatosCupo } from '@cupos/compartido';
import { Icono } from '../../comun/Icono';
import { Seccion } from '../../comun/Seccion';

/** Quienes esperan la misma especialidad, pero no pueden recibir este cupo, y por qué. */
export const Saltados = ({ saltados }: { saltados: CandidatosCupo['saltados'] }) => {
  const noCorresponden = saltados.filter((p) => p.motivo !== 'ya_ofrecido');
  return (
    <Seccion titulo="No corresponde">
      {noCorresponden.length === 0 ? (
        <p className="text-texto-2">Nadie queda fuera por su centro ni por otra cita a esa hora.</p>
      ) : (
        <ul className="grid gap-2">
          {noCorresponden.map((p) => (
            <li key={p.pacienteId} className="flex gap-2.5">
              <Icono nombre="impedido" className="mt-0.5 size-5 text-texto-2" />
              <span>
                <b className="font-semibold">{p.pacienteId}</b>
                {p.motivo === 'otro_centro'
                  ? ' espera en otro centro'
                  : p.motivo === 'ofrecido_esa_hora'
                    ? ' ya rechazó o no contestó esta hora'
                    : ` ya tiene la cita ${p.citaConflicto} a esa hora`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
};
