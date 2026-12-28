// Ovládanie a uloženie v skutočnom prehliadači: node tests/e2e/controls.mjs (potrebuje spustený náhľad na 4191)
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', '--use-angle=metal'],
});
const page = await browser.newPage({ locale: 'sk-SK', viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(process.env.URL ?? 'http://localhost:4191');
const flight = (key) => page.evaluate((k) => window.umbra.flight?.[k], key);

await page.getByRole('button', { name: 'Začať hrať' }).click();
await page.getByRole('navigation').getByRole('button', { name: 'Obchod' }).click();
await page.getByRole('button', { name: /Kúpiť a namontovať/ }).click();
assert.equal(await page.evaluate(() => window.umbra.pilot.gear.rear.base), 'flank', 'nákup');
await page.getByRole('navigation').getByRole('button', { name: 'Misie' }).click();
await page.getByRole('button', { name: 'Vzlietnuť' }).click();

const start = await flight('x');
const bombs = await flight('bombs');
await page.mouse.move(900, 500);
await page.mouse.down({ button: 'right' });
await page.waitForTimeout(500);
await page.mouse.up({ button: 'right' });
assert.equal(await flight('x'), start, 'myš loďou nehýbe');
assert.equal(await flight('bombs'), bombs, 'myš neminie novu');
const touch = (x) =>
  page.evaluate((clientX) => {
    const at = { clientX, clientY: 500, pointerType: 'touch', bubbles: true };
    document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerdown', at));
  }, x);
await touch(900);
await page.waitForTimeout(900);
assert.ok((await flight('x')) > 4, 'loď letí za prstom');
await page.keyboard.down('KeyA');
await page.waitForTimeout(500);
await page.keyboard.up('KeyA');
assert.ok((await flight('x')) < 2, 'klávesy majú prednosť');
await page.keyboard.down('Space');
await page.waitForTimeout(150);
await page.keyboard.up('Space');
assert.equal(await flight('bombs'), bombs - 1, 'medzerník odpáli novu');
await page.keyboard.down('KeyD');
await page.keyboard.press('Escape');
const time = await flight('time');
await page.waitForTimeout(300);
assert.equal(await flight('time'), time, 'pauza zastaví čas');
await page.getByRole('button', { name: 'Pokračovať' }).click();
await touch(400);
await page.waitForTimeout(700);
assert.ok((await flight('x')) < -3, 'po pauze neostal stlačený kláves');

await page.evaluate(() => {
  window.umbra.flight.xp = 500;
  window.umbra.flight.credits = 1234;
});
await page.reload();
await page.getByRole('button', { name: /Pokračovať, úroveň [3-9]/ }).waitFor();
assert.ok(
  (await page.evaluate(() => window.umbra.pilot.credits)) > 1200,
  'zatvorenie počas letu nezahodí korisť',
);
await page.getByRole('button', { name: 'English' }).click();
await page.getByRole('button', { name: /Continue, level [3-9]/ }).waitFor();
await page.reload();
await page.getByRole('button', { name: /Continue, level/ }).waitFor();
assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', 'jazyk sa pamätá');
const foreign = await browser.newPage({ locale: 'de-DE' });
await foreign.goto(page.url());
await foreign.getByRole('button', { name: 'Start playing' }).waitFor();
assert.deepEqual(errors, []);
await browser.close();
console.log('ovládanie v poriadku');
