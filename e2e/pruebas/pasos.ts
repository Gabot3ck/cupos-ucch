import type { Page } from '@playwright/test';

// Pasos que comparten las pruebas. Cada prueba abre un navegador limpio, así que la
// aplicación le crea su propia demo con los datos originales.

export const citaDeCardiologia = (page: Page) => page.getByRole('article', { name: 'PAC-200, 10:00, box B1' });
export const turno = (page: Page) => page.getByRole('region', { name: 'A quién corresponde' });
export const irA = (page: Page, vista: 'Agenda' | 'Cupos' | 'Panel' | 'Recordatorios') =>
  page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: vista }).click();

/** Cancela CIT-0068 (jueves 17 a las 10:00, box B1) y abre el cupo liberado. */
export const liberarCupo = async (page: Page) => {
  await page.goto('/agenda?fecha=2026-12-17');
  await citaDeCardiologia(page).getByRole('button', { name: 'Cancelar a PAC-200' }).click();
  const dialogo = page.getByRole('dialog', { name: 'Cita de PAC-200, 10:00' });
  await dialogo.getByRole('radio', { name: 'No puede asistir' }).check();
  await dialogo.getByRole('button', { name: 'Cancelar la cita' }).click();
  await dialogo.getByRole('link', { name: 'Ofrecer el cupo' }).click();
};
