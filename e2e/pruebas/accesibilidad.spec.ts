import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { citaDeCardiologia, liberarCupo, turno } from './pasos';

/** Reglas WCAG 2.1 A y AA. El resultado dice la regla y el elemento, para corregir sin abrir el informe. */
const faltas = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} ${n.failureSummary ?? ''}`));
};
const desborde = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

const VISTAS = [
  { ruta: '/agenda?fecha=2026-12-17', lista: (p: Page) => citaDeCardiologia(p) },
  { ruta: '/cupos', lista: (p: Page) => turno(p) },
  { ruta: '/panel', lista: (p: Page) => p.getByText(/^Se recuperaron 0 de 5/) },
  { ruta: '/recordatorios', lista: (p: Page) => p.getByRole('list', { name: 'Personas por recordar, en orden' }) },
];

for (const ancho of [1366, 390]) {
  test(`las cuatro vistas cumplen WCAG 2.1 AA a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    for (const { ruta, lista } of VISTAS) {
      await page.goto(ruta);
      await lista(page).waitFor();
      expect.soft(await faltas(page), ruta).toEqual([]);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    }
  });
}

test('los diálogos y una oferta abierta cumplen WCAG 2.1 AA', async ({ page }) => {
  await page.goto('/agenda?fecha=2026-12-17');
  await citaDeCardiologia(page).getByRole('button', { name: 'Cancelar a PAC-200' }).click();
  await page.getByRole('button', { name: 'Cancelar la cita' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  expect.soft(await faltas(page), 'cancelar sin motivo').toEqual([]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Hora simulada/ }).click();
  expect.soft(await faltas(page), 'hora simulada').toEqual([]);
  await page.keyboard.press('Escape');

  await liberarCupo(page);
  await turno(page).getByRole('button', { name: 'Ofrecer cupo' }).click();
  await turno(page).getByRole('button', { name: 'Rechazó' }).click();
  await expect(turno(page)).toContainText('PAC-014');
  expect.soft(await faltas(page), 'oferta abierta').toEqual([]);
});

test('ninguna vista se desplaza hacia el lado a 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const { ruta, lista } of VISTAS) {
    await page.goto(ruta);
    await lista(page).waitFor();
    expect.soft(await desborde(page), ruta).toBe(0);
  }
});
