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
await page.getByText('Kúpené a namontované').waitFor();
assert.equal(await page.locator('.hold li').count(), 100, 'sklad je aj v obchode');

// Výbava: vybraný kus sa ukáže na obrázku lode a namontuje sa na zvolené miesto.
await page.evaluate(() => {
  const { pilot } = window.umbra;
  const drone = (level) => ({ ...pilot.gear.front, id: pilot.nextId++, base: 'drone', level });
  pilot.bag.push(drone(3), drone(5));
});
await page
  .getByRole('navigation')
  .getByRole('button', { name: /^Výbava/ })
  .click();
await page.getByRole('button', { name: /Pravý modul/ }).click();
const drones = page.locator('.stock .tile[aria-label*="Dron"]');
const card = (text) => page.locator('.card .kind', { hasText: text }).waitFor({ timeout: 2000 });
const ship = () => page.locator('.doll .hull').getAttribute('src');
assert.equal(await page.locator('.stock li').count(), 100, 'celý sklad je na obrazovke');
await card('úroveň 5');
const better = await ship();
assert.ok(better?.startsWith('data:image/png'), 'loď je nakreslená');
await drones.nth(1).click();
await card('úroveň 3');
await page.getByRole('button', { name: 'Namontovať' }).click();
assert.deepEqual(
  await page.evaluate(() => [
    window.umbra.pilot.gear.right.level,
    window.umbra.pilot.gear.left ?? null,
  ]),
  [3, null],
  'montáž na zvolené miesto',
);
await drones.first().click();
await card('úroveň 5');
await page.locator('.sides').getByRole('button', { name: 'Ľavý modul' }).click();
assert.notEqual(await ship(), better, 'ukážka je na druhej strane lode');
await drones.first().dblclick();
assert.equal(await page.evaluate(() => window.umbra.pilot.gear.left.level), 5, 'dvojklik montuje');
await page.evaluate(() => {
  const { pilot } = window.umbra;
  pilot.bag.push({ ...pilot.gear.left, id: pilot.nextId++, level: 2 });
});
await page.getByRole('button', { name: /Ľavý modul$/ }).click();
await drones.first().click();
await page.getByRole('button', { name: /^Predať \S+$/ }).click();
assert.equal(await page.evaluate(() => window.umbra.pilot.bag.length), 0, 'predaj');

// Hromadný predaj: Shift označí rad bez zamknutých, legendárny kus si pýta druhé potvrdenie.
await page.evaluate(() =>
  window.umbra.act((pilot) => {
    for (let i = 0; i < 6; i++)
      pilot.bag.push({
        ...pilot.gear.front,
        id: pilot.nextId++,
        level: 20 - i,
        locked: i === 2,
        rarity: i === 4 ? 4 : 0,
      });
  }),
);
const left = () => page.evaluate(() => window.umbra.pilot.bag.length);
const hold = page.locator('.hold .tile');
const marked = page.locator('.hold .tile.picked');
await hold.nth(0).click();
await hold.nth(5).click({ modifiers: ['Shift'] });
assert.equal(await marked.count(), 5, 'Shift označí rad, zamknutý vynechá');
await hold.nth(5).click();
assert.equal(await marked.count(), 4, 'klik pri označovaní kus odznačí');
await page.getByRole('button', { name: /^Predať \(4\)/ }).click();
assert.equal(await left(), 6, 'legendárny kus sa nepredá na jedno kliknutie');
await page.getByRole('button', { name: /^Naozaj/ }).click();
assert.equal(await left(), 2, 'hromadný predaj');
await page.getByRole('button', { name: 'Označiť', exact: true }).click();
await hold.nth(0).click();
await hold.nth(1).click();
assert.equal(await marked.count(), 1, 'označiť sa dá aj bez klávesnice');
await page.getByRole('button', { name: 'Zrušiť', exact: true }).click();
assert.equal(await marked.count(), 0, 'zrušenie');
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
// Hudba: boss ju rozbúri, pauza utíši a po pokračovaní sa vráti.
const music = () =>
  page.evaluate(() => {
    const { heat, music } = window.umbra.sound;
    return { heat, level: music.gain.value };
  });
await page.evaluate(() => window.umbra.sound.hear({ type: 'boss' }));
await page.waitForTimeout(900);
const loud = await music();
assert.equal(loud.heat, 1, 'boss má plnú hudbu');
await page.keyboard.down('KeyD');
await page.keyboard.press('Escape');
await page.waitForTimeout(900);
const calm = await music();
assert.equal(calm.heat, 0, 'v pauze nehrá bossova hudba');
assert.ok(calm.level < loud.level / 2, 'pauza stíši hudbu');
const time = await flight('time');
await page.waitForTimeout(300);
assert.equal(await flight('time'), time, 'pauza zastaví čas');
await page.getByRole('button', { name: 'Pokračovať' }).click();
await touch(400);
await page.waitForTimeout(900);
assert.equal((await music()).heat, 1, 'po pauze sa hudba bossa vráti');
await page.evaluate(() => window.umbra.sound.hear({ type: 'end', won: false }));
await page.waitForTimeout(900);
assert.ok((await music()).heat < 1, 'po boji bossova hudba skončí');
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

// Relikt: vyberie sa vo Výbave a stlačenie ho v lete minie.
await page.evaluate(() => {
  window.umbra.pilot.done = [9, 0, 0, 0];
  window.umbra.go('hangar');
});
await page
  .getByRole('navigation')
  .getByRole('button', { name: /^Výbava/ })
  .click();
await page.getByRole('button', { name: /Relikt$/ }).click();
await page.getByRole('button', { name: 'Kyvadlo', exact: true }).click();
await page.evaluate(() => window.umbra.launch(0, 0));
await page.waitForTimeout(300);
await page.keyboard.press('Shift');
await page.waitForFunction(() => window.umbra.flight.bubble > 0, null, { timeout: 2000 });
await page.evaluate(() => window.umbra.go('hangar'));

// Nekonečný let: po bossovi výber úpravy, korisť a rekord prežijú zatvorenie stránky.
await page.evaluate(() => {
  window.umbra.pilot.done = [9, 9, 9, 8];
  window.umbra.go('hangar');
});
await page.getByText('Nekonečný let sa otvorí po dohraní kampane').waitFor();
const endless = page.getByRole('button', { name: /^Nekonečný let/ });
// Kto má len starší rekord, má predvybranú misiu, ktorá mu v kampani chýba.
await page.evaluate(() => {
  window.umbra.go('title');
  window.umbra.pilot.endless = 1;
});
await page.evaluate(() => window.umbra.go('hangar'));
assert.equal(await endless.getAttribute('aria-pressed'), 'false', 'kampaň ešte nie je dohraná');
await page.evaluate(() => {
  window.umbra.go('title');
  window.umbra.pilot.endless = 0;
});
await page.evaluate(() => window.umbra.go('hangar'));
await page.getByText('Nekonečný let sa otvorí po dohraní kampane').waitFor();
assert.equal(await endless.count(), 0, 'zamknutý');
await page.evaluate(() => {
  window.umbra.launch(3, 8);
  Object.assign(window.umbra.flight, { state: 'won', after: 9 });
  window.umbra.advance(0.1);
});
await page.getByText('Otvoril sa nekonečný let').waitFor();
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await page.evaluate(() => window.umbra.go('hangar'));
await endless.waitFor();
assert.equal(await endless.getAttribute('aria-pressed'), 'true', 'po kampani je predvybraný');
const desk = page.viewportSize();
await page.setViewportSize({ width: 390, height: 844 });
const { y, height } = await page.getByRole('button', { name: 'Vzlietnuť' }).boundingBox();
assert.ok(y + height <= 844, 'na telefóne vidno tlačidlo na vzlietnutie');
await page.setViewportSize(desk);
await page.getByRole('button', { name: 'Vzlietnuť' }).click();
await page.evaluate(() => {
  const { umbra } = window;
  Object.assign(umbra.flight, { spawns: [], enemies: [], boss: 1 });
  for (let i = 0; i < 30 && umbra.flight; i++) umbra.advance(0.5);
});
await page.getByRole('dialog', { name: 'Výber úpravy' }).waitFor();
await page.keyboard.press('Space');
assert.equal(
  await page.evaluate(() => window.umbra.screen),
  'choice',
  'medzerník nevyberie úpravu',
);
await page.locator('.mods button').first().click();
assert.equal(await page.evaluate(() => window.umbra.run.mods.length), 1, 'úprava platí');
await page.reload();
await page.getByRole('button', { name: /Pokračovať, úroveň/ }).waitFor();
assert.equal(await page.evaluate(() => window.umbra.pilot.endless), 1, 'rekord sa pamätá');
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
