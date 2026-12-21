import { expect, test } from '@playwright/test';
import { liberarCupo, turno } from './pasos';

test('el enlace compartido muestra la misma demo, y lo que hace una persona lo ve la otra', async ({ page, browser, baseURL }) => {
  await liberarCupo(page);
  await turno(page).getByRole('button', { name: 'Ofrecer cupo' }).click();
  await expect(turno(page)).toContainText('Oferta abierta para');

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Esta demo' }).click();
  await page.getByRole('button', { name: 'Compartir esta demo' }).click();
  await expect(page.getByText('Enlace copiado')).toBeVisible();
  const enlace = await page.evaluate(() => navigator.clipboard.readText());
  expect(enlace).toMatch(new RegExp(`^${baseURL}/demo/[0-9a-f-]{36}$`));

  const otra = await (await browser.newContext()).newPage();
  await otra.goto(enlace);
  await expect(otra).toHaveURL(/\/agenda$/);
  await otra.goto('/cupos/CIT-0068');
  await expect(turno(otra)).toContainText('PAC-022');
  await turno(otra).getByRole('button', { name: 'No contestó' }).click();
  await expect(turno(otra)).toContainText('PAC-014');

  await page.keyboard.press('Escape');
  await expect(turno(page)).toContainText('PAC-014', { timeout: 20_000 });
});

test('empezar de nuevo vuelve a los datos originales', async ({ page }) => {
  await liberarCupo(page);
  const cupos = page.getByRole('navigation', { name: 'Cupos liberados' }).getByRole('link');
  await expect(cupos).toHaveCount(6);
  await page.getByRole('button', { name: 'Esta demo' }).click();
  await page.getByRole('button', { name: 'Empezar de nuevo' }).click();
  await page.getByRole('button', { name: 'Sí, empezar de nuevo' }).click();
  await expect(page).toHaveURL(/\/agenda$/);
  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Cupos' }).click();
  await expect(cupos).toHaveCount(5);
});

test('un enlace a una demo que no existe permite empezar otra', async ({ page }) => {
  await page.goto('/demo/01a28f0c-5e66-70db-bd21-b0c4c60b6e0e');
  await expect(page.getByRole('heading', { name: 'Esta demo no existe' })).toBeVisible();
  await page.getByRole('button', { name: 'Empezar una demo nueva' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Agenda del/ })).toBeVisible();
});

test('la pestaña lleva el escudo de la UC como ícono', async ({ page, request }) => {
  await page.goto('/agenda');
  for (const [rel, ruta] of [['icon', '/favicon-32.png'], ['apple-touch-icon', '/apple-touch-icon.png']] as const) {
    await expect(page.locator(`link[rel="${rel}"]`)).toHaveAttribute('href', ruta);
    const r = await request.get(ruta);
    expect(r.headers()['content-type'], ruta).toBe('image/png');
  }
});
