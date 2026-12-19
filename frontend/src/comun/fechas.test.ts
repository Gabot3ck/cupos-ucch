import { describe, expect, it, vi } from 'vitest';
import { diaCorto, diaLargo, fechaDe, hora } from './fechas';

describe.each(['America/Santiago', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'])('fechas con el navegador en %s', (zona) => {
  it('muestra siempre la hora y el día de la agenda', () => {
    vi.stubEnv('TZ', zona);
    expect(hora('2026-12-17T10:00')).toBe('10:00');
    expect(diaCorto('2026-12-17T00:00')).toBe('jue 17-12');
    expect(diaCorto('2026-12-16')).toBe('mié 16-12');
    expect(diaLargo('2026-12-17')).toBe('jueves 17 de diciembre');
    expect(fechaDe('2026-12-17T23:59')).toBe('2026-12-17');
  });
});
