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

test('el texto crece con la pantalla, sin bajar de 12 px ni achicar los botones', async ({ page }) => {
  const medir = () =>
    page.evaluate(() => {
      const px = (e: Element) => parseFloat(getComputedStyle(e).fontSize);
      const conTexto = [...document.querySelectorAll('body *')].filter(
        (e) => e.getClientRects().length > 0 && [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()),
      );
      const botones = [...document.querySelectorAll('button')].filter((e) => e.getClientRects().length > 0);
      return {
        base: px(document.body),
        titulo: px(document.querySelector('h1')!),
        minimo: Math.min(...conTexto.map(px)),
        boton: Math.min(...botones.map((e) => e.getBoundingClientRect().height)),
      };
    });
  for (const { ruta, lista } of VISTAS) {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(ruta);
    await lista(page).waitFor();
    const celular = await medir();
    await page.setViewportSize({ width: 820, height: 900 });
    const tableta = await medir();
    await page.setViewportSize({ width: 1366, height: 900 });
    await lista(page).waitFor();
    const escritorio = await medir();
    expect.soft([celular.base, escritorio.base], ruta).toEqual([14, 15]);
    expect.soft(tableta.base, ruta).toBeGreaterThan(14);
    expect.soft(tableta.base, ruta).toBeLessThan(15);
    expect.soft([celular.titulo, escritorio.titulo], ruta).toEqual([19, 22]);
    for (const m of [celular, tableta, escritorio]) {
      expect.soft(m.minimo, ruta).toBeGreaterThanOrEqual(12);
      expect.soft(m.boton, ruta).toBeGreaterThanOrEqual(44);
    }
  }
});

for (const [ancho, porFila] of [[360, 2], [640, 3], [1023, 3]] as const) test(`la agenda a ${ancho} px muestra ${porFila} citas por fila, sin cortar sus botones`, async ({ page }) => {
  await page.setViewportSize({ width: ancho, height: 800 });
  await page.goto('/agenda?fecha=2026-12-17');
  const tarjetas = page.getByRole('region', { name: '10:00' }).getByRole('article');
  await tarjetas.first().waitFor();
  const cajas = await tarjetas.evaluateAll((ts) => ts.map((t) => t.getBoundingClientRect().toJSON() as DOMRect));
  const primeraFila = cajas.filter((c) => c.top === cajas[0]!.top);
  expect(primeraFila).toHaveLength(porFila);
  const cortados = await tarjetas.evaluateAll((ts) =>
    ts.flatMap((t) => {
      const c = t.getBoundingClientRect();
      return [...t.querySelectorAll('button')].filter((b) => {
        const r = b.getBoundingClientRect();
        return r.left < c.left || r.right > c.right || b.scrollWidth > b.clientWidth + 1 || r.height < 44;
      }).map((b) => b.textContent);
    }),
  );
  expect(cortados).toEqual([]);
  await expect(page.getByRole('article', { name: 'PAC-200, 10:00, box B1' })).toContainText('Box B1, PROF-01Cardiología');
});

test('los íconos del menú son más pequeños que su círculo, y los días tienen aire en escritorio', async ({ page }) => {
  await page.goto('/agenda');
  const icono = page.getByRole('navigation', { name: 'Principal' }).locator('svg').first();
  expect((await icono.boundingBox())!.width).toBe(16);
  const dias = page.getByRole('group', { name: 'Día' }).getByRole('button');
  const [a, b] = [(await dias.nth(0).boundingBox())!, (await dias.nth(1).boundingBox())!];
  expect(b.x - (a.x + a.width)).toBeGreaterThanOrEqual(16);
});

test('al filtrar la agenda, las citas mantienen su ancho', async ({ page }) => {
  const ancho = async (ruta: string) => {
    await page.goto(ruta);
    const t = page.getByRole('article', { name: 'PAC-200, 10:00, box B1' });
    await t.waitFor();
    return (await t.boundingBox())!.width;
  };
  const sinFiltro = await ancho('/agenda?fecha=2026-12-17');
  expect(await ancho('/agenda?fecha=2026-12-17&box=B1')).toBeCloseTo(sinFiltro, 0);
  expect(await ancho('/agenda?fecha=2026-12-17&profesional=PROF-01')).toBeCloseTo(sinFiltro, 0);
});

test('la cabecera respira y el menú se ajusta al ancho', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'Principal' });
  const medir = async (ancho: number) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await page.goto('/agenda');
    await nav.waitFor();
    return page.evaluate(() => {
      const caja = (e: Element) => e.getBoundingClientRect();
      const enlaces = [...document.querySelectorAll('nav[aria-label="Principal"] a')].map(caja);
      const circulos = [...document.querySelectorAll('nav[aria-label="Principal"] a > span')].map(caja);
      const circulo = circulos[0]!;
      const logo = caja(document.querySelector('header img')!);
      const reloj = caja([...document.querySelectorAll('header button')].find((b) => b.textContent?.includes('Hora simulada'))!);
      return {
        arriba: logo.top,
        circulo: circulo.width,
        entreCirculos: circulos.slice(1).map((c, i) => c.left - circulos[i]!.right),
        izquierda: enlaces[0]!.left - caja(document.querySelector('header img')!).left,
        objetivo: Math.min(...enlaces.map((e) => Math.min(e.width, e.height))),
        menuAReloj: reloj.top - Math.max(...enlaces.map((e) => e.bottom)),
      };
    });
  };
  const celular = await medir(390);
  const tableta = await medir(820);
  const limite = await medir(1023);
  const escritorio = await medir(1366);
  expect.soft([celular.circulo, tableta.circulo, escritorio.circulo]).toEqual([42, 43, 44]);
  for (const m of [celular, tableta, limite, escritorio]) {
    expect.soft(m.arriba).toBeGreaterThanOrEqual(20);
    expect.soft(m.objetivo).toBeGreaterThanOrEqual(44);
  }
  for (const m of [celular, tableta, limite]) {
    expect.soft(m.izquierda, 'menú alineado a la izquierda').toBeCloseTo(0, 0);
    // Los círculos quedan a la misma distancia, aunque «Recordatorios» sea más largo que «Panel».
    expect.soft(Math.max(...m.entreCirculos) - Math.min(...m.entreCirculos), 'distancias iguales').toBeLessThanOrEqual(1);
    expect.soft(Math.min(...m.entreCirculos)).toBeGreaterThanOrEqual(38);
    expect.soft(m.menuAReloj).toBeGreaterThanOrEqual(16);
  }
});
