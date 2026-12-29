// Dve karty s tou istou hrou si nesmú prepísať postup: node tests/e2e/tabs.mjs (potrebuje spustený náhľad na 4191)
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', '--use-angle=metal'],
});
const errors = [];
const failed = [];
const check = async (name, run) => {
  const context = await browser.newContext({ locale: 'sk-SK' });
  // Zaregistruje sa skôr než hra, preto jej vie oznámenie zadržať.
  await context.addInitScript(() =>
    window.addEventListener('storage', (e) => window.deaf && e.stopImmediatePropagation()),
  );
  const open = async () => {
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(4000);
    await page.goto(process.env.URL ?? 'http://localhost:4191');
    return page;
  };
  try {
    await run(open);
    console.log('v poriadku:', name);
  } catch (error) {
    failed.push(name);
    console.log('CHYBA:', name, '\n ', error.message.split('\n').slice(0, 6).join('\n  '));
  }
  await context.close();
};
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('umbra')));
const hangar = (page) => page.evaluate(() => window.umbra.go('hangar'));
/** Karta, ktorá o cudzom zápise nevie: prehliadač ju mohol uspať skôr, než jej ho oznámil. */
const deaf = (page) => page.evaluate(() => void (window.deaf = true));
const grow = (page) =>
  page.evaluate(() => window.umbra.act((p) => void Object.assign(p, { level: 8, credits: 650 })));
/** Pristane s korisťou; `won` dohrá misiu víťazne. */
const finish = (page, won) =>
  page.evaluate((win) => {
    const { umbra } = window;
    umbra.flight.credits = 100;
    if (win) Object.assign(umbra.flight, { state: 'won', after: 9 });
    if (win) umbra.advance(0.1);
    else umbra.leave();
  }, won);

for (const asleep of [false, true]) {
  const how = asleep ? ', uspaná karta' : '';
  await check(`Pokračovať${how}`, async (open) => {
    const a = await open();
    await hangar(a);
    const b = await open();
    if (asleep) await deaf(b);
    await grow(a);
    if (!asleep) await b.getByRole('button', { name: 'Pokračovať, úroveň 8' }).waitFor();
    await b.getByRole('button', { name: /^Pokračovať/ }).click();
    const { level, credits } = await saved(b);
    assert.deepEqual([level, credits], [8, 650]);
  });
  await check(`zmena v hangári${how}`, async (open) => {
    const [a, b] = [await open(), await open()];
    await hangar(a);
    await hangar(b);
    if (asleep) await deaf(b);
    await grow(a);
    await b.waitForTimeout(200);
    const paint = () => b.evaluate(() => window.umbra.act((p) => void (p.paint = 'gold')));
    // Kliknutie na zastaranú obrazovku ju len obnoví, až ďalšie platí.
    assert.equal(await paint(), !asleep);
    if (asleep) await paint();
    const { level, credits, paint: color } = await saved(b);
    assert.deepEqual([level, credits, color], [8, 650, 'gold']);
  });
  await check(`koniec letu${how}`, async (open) => {
    const [a, b] = [await open(), await open()];
    await hangar(a);
    await b.evaluate(() => window.umbra.launch(0, 0));
    if (asleep) await deaf(b);
    await grow(a);
    await finish(b, false);
    const { level, credits } = await saved(b);
    assert.deepEqual([level, credits], [8, 750], 'korisť sa pripíše k novšiemu postupu');
  });
  await check(`nová hra počas letu inde${how}`, async (open) => {
    const [a, b] = [await open(), await open()];
    await hangar(a);
    await a.evaluate(() =>
      window.umbra.act((p) => void Object.assign(p, { done: [5, 0, 0, 0], nextId: 90 })),
    );
    await b.waitForTimeout(200);
    await b.evaluate(() => window.umbra.launch(0, 5));
    if (asleep) await deaf(b);
    await a.evaluate(() => window.umbra.restart());
    await b.waitForTimeout(200);
    if (asleep) await finish(b, true);
    assert.equal(await b.evaluate(() => window.umbra.screen), 'title');
    const { done, credits } = await saved(b);
    assert.deepEqual([done, credits], [[0, 0, 0, 0], 150]);
  });
}
await check('postup z novšej verzie hry', async (open) => {
  const a = await open();
  await hangar(a);
  await a.evaluate(() => localStorage.setItem('umbra', '{"version":99,"level":50}'));
  await a.evaluate(() => window.umbra.act((p) => void (p.credits = 1))).catch(() => {});
  await a.waitForLoadState();
  await a.waitForTimeout(500);
  assert.equal((await saved(a)).level, 50);
});
await browser.close();
assert.deepEqual(errors, []);
assert.deepEqual(failed, []);
console.log('karty v poriadku');
