import { expect, test, type Locator, type Page } from '@playwright/test';
import { citaDeCardiologia, irA, liberarCupo, turno } from './pasos';

test('recupera un cupo: cancelar, ofrecer, rechazar, aceptar y verlo en el panel y la agenda', async ({ page }) => {
  await liberarCupo(page);

  // CA1: PAC-022 va primero, y se explica por qué.
  await expect(turno(page)).toContainText('PAC-022');
  await expect(turno(page)).toContainText('Con la misma prioridad, es quien espera hace más tiempo (18 días).');
  await turno(page).getByRole('button', { name: 'Ofrecer cupo' }).click();

  // CA2: al rechazar pasa a PAC-014 y quedan las dos ofertas.
  await turno(page).getByRole('button', { name: 'Rechazó' }).click();
  await expect(turno(page)).toContainText('PAC-014');
  await expect(page.getByRole('region', { name: 'Ofertas de este cupo' }).getByRole('listitem')).toHaveCount(2);

  await turno(page).getByRole('button', { name: 'Aceptó' }).click();
  await expect(turno(page)).toContainText('PAC-014 aceptó este cupo.');

  await irA(page, 'Panel');
  await expect(page.getByText('Se recuperó 1 de 6 cupos (17 %)')).toBeVisible();

  await page.goto('/agenda?fecha=2026-12-17');
  await expect(page.getByRole('article', { name: 'PAC-014, 10:00, box B1' })).toContainText('Cupo recuperado');
  await expect(citaDeCardiologia(page)).toContainText('Cancelada');
});

test('un doble clic no responde por la persona siguiente', async ({ page }) => {
  await liberarCupo(page);
  await turno(page).getByRole('button', { name: 'Ofrecer cupo' }).click();
  await turno(page).getByRole('button', { name: 'Rechazó' }).dblclick({ delay: 60 });
  await expect(turno(page)).toContainText('PAC-014');
  const ofertas = page.getByRole('region', { name: 'Ofertas de este cupo' }).getByRole('listitem');
  await expect(turno(page).getByRole('button', { name: 'Rechazó' })).toBeEnabled();
  await expect(ofertas).toHaveCount(2);
  await expect(ofertas.first()).toContainText('Esperando respuesta');
});

test('CA3: una cancelación con menos de 60 minutos no ofrece el cupo', async ({ page }) => {
  await page.goto('/agenda');
  await page.getByRole('button', { name: /Hora simulada/ }).click();
  await page.getByLabel('Día y hora').fill('2026-12-16T13:30');
  await page.getByRole('button', { name: 'Ir a esa hora' }).click();
  await expect(page.getByRole('button', { name: 'Hora simulada mié 16-12, 13:30' })).toBeVisible();

  await page.getByRole('button', { name: 'Más acciones para PAC-052' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByRole('radio', { name: 'Error de agendamiento' }).check();
  await dialogo.getByRole('button', { name: 'Cancelar la cita' }).click();
  await expect(dialogo).toContainText('La cita se canceló con menos de 60 minutos: no se libera el cupo.');
  await expect(dialogo.getByRole('link')).toHaveCount(0);
});

test('CA4 y CA5: la atendida no tiene acciones y PAC-052 lleva la marca de riesgo', async ({ page }) => {
  await page.goto('/agenda?fecha=2026-12-16');
  const atendida = page.getByRole('article', { name: 'PAC-191, 09:00, box B1' });
  await expect(atendida).toContainText('Atendida');
  await expect(atendida.getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('article', { name: /^PAC-052/ })).toContainText('Riesgo de inasistencia');
});

/** Avanza con Tab hasta el elemento, como lo haría una persona sin ratón. */
const tabularHasta = async (page: Page, destino: Locator) => {
  await destino.waitFor();
  for (let i = 0; i < 120; i += 1) {
    if (await destino.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('No se llega con Tab al elemento');
};

test('se puede cancelar y ofrecer solo con el teclado', async ({ page }) => {
  await page.goto('/agenda?fecha=2026-12-17');
  await citaDeCardiologia(page).waitFor();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');

  await tabularHasta(page, citaDeCardiologia(page).getByRole('button', { name: 'Cancelar a PAC-200' }));
  await page.keyboard.press('Enter');
  const dialogo = page.getByRole('dialog');
  await tabularHasta(page, dialogo.getByRole('radio', { name: 'Pide otra hora' }));
  await page.keyboard.press('ArrowDown');
  await expect(dialogo.getByRole('radio', { name: 'No puede asistir' })).toBeChecked();
  await tabularHasta(page, dialogo.getByRole('button', { name: 'Cancelar la cita' }));
  await page.keyboard.press('Enter');
  await tabularHasta(page, dialogo.getByRole('link', { name: 'Ofrecer el cupo' }));
  await page.keyboard.press('Enter');
  const ofrecer = turno(page).getByRole('button', { name: 'Ofrecer cupo' });
  await tabularHasta(page, ofrecer);
  // Sobre la banda morada, el foco azul no alcanza el contraste 3:1.
  await expect(ofrecer).toHaveCSS('outline-color', 'rgb(255, 255, 255)');
  await page.keyboard.press('Enter');
  await expect(turno(page)).toContainText('Oferta abierta para');
});
