import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { FilaListaEspera, leerDatos, parsearCsv, validarCsv } from './leer.js';

const DATOS = fileURLToPath(new URL('../../../../datos', import.meta.url));

describe('parsearCsv', () => {
  it('quita el BOM y separa por punto y coma', () => {
    expect(parsearCsv('\uFEFFCódigo;Valor\n3;Cardiología\n', ';')).toEqual([{ Código: '3', Valor: 'Cardiología' }]);
  });
  it('acepta finales de línea CRLF y omite líneas vacías', () => {
    expect(parsearCsv('a,b\r\n1,2\r\n\r\n', ',')).toEqual([{ a: '1', b: '2' }]);
  });
});

describe('validarCsv', () => {
  it('informa archivo, fila y campo de un valor inválido', () => {
    const texto = 'paciente_id,tipo_identificador,especialidad,especialidad_codigo,prioridad,fecha_ingreso,centro_id\n' +
      'PAC-1,7,Cardiología,3,Urgente,2026-11-28,CEN-01\n';
    expect(() => validarCsv('lista_espera.csv', texto, ',', FilaListaEspera)).toThrow(
      /lista_espera\.csv.*fila 2.*prioridad/s,
    );
  });
});

describe('leerDatos con los archivos del challenge', async () => {
  const d = await leerDatos(DATOS);

  it('lee todas las filas', () => {
    expect([d.citas.length, d.listaEspera.length, d.historial.length, d.centros.length, d.especialidades.length]).toEqual([
      153, 40, 396, 2, 6,
    ]);
  });

  it('usa el nombre oficial N°231 y conserva el nombre corto', () => {
    expect(d.especialidades.find((e) => e.codigo === 48)).toEqual({
      codigo: 48,
      nombreOficial: 'Psiquiatría Adulto',
      nombreCorto: 'Salud mental',
    });
  });

  it('convierte la hora de la agenda a HoraLocal y asigna el centro CEN-01', () => {
    expect(d.citas.find((c) => c.citaId === 'CIT-0068')).toMatchObject({
      inicio: '2026-12-17T10:00',
      box: 'B1',
      centroId: 'CEN-01',
      estado: 'confirmada',
      especialidadCodigo: 3,
    });
  });

  it('completa región y comuna de los centros desde N°231', () => {
    expect(d.centros.find((c) => c.id === 'CEN-01')).toMatchObject({ regionCodigo: 13, comunaCodigo: 13123 });
    expect(d.centros.every((c) => c.regionNombre.length > 0 && c.comunaNombre.length > 0)).toBe(true);
  });

  it('conserva la fila duplicada del historial de PAC-206', () => {
    expect(d.historial.filter((h) => h.pacienteId === 'PAC-206' && h.fecha === '2026-11-02' && h.estadoFinal === 'asistio')).toHaveLength(2);
  });
});
