// Snímky na kontrolu vzhľadu, tri stránky naraz: node tests/e2e/shots.mjs [let-1 let-9 menu …]
import { chromium } from '@playwright/test';
const only = process.argv.slice(2);
// LOCALE=en-US nasníma anglickú verziu do test-results/en.
const locale = process.env.LOCALE ?? 'sk-SK';
const out = locale === 'sk-SK' ? 'test-results' : 'test-results/en';
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', '--use-angle=metal'],
});

const flights = [
  [0, 15],
  [1, 40],
  [2, 40],
  [3, 36],
  [4, 52],
  [5, 34],
  [6, 28],
  [7, 44],
  [8, 40],
  [2, 80],
  [5, 84],
  [8, 86],
].map(([mission, skip]) => ({
  name: `${skip > 70 ? 'boss' : 'let'}-${mission + 1}`,
  async shoot(page) {
    // Let sa pretočí dopredu priamo v simulácii, aby sa nečakalo minúty.
    await page.evaluate(
      ([m, s]) => {
        const g = window.umbra;
        g.launch(0, m);
        const f = g.flight;
        f.spawns = f.spawns.filter((one) => one.at > s);
        f.time = s;
        // Krajina musí byť na tom istom mieste misie ako let.
        g.world.terrain.distance += s * 7;
        f.ship.hull = f.hull = 1e6;
      },
      [mission, skip],
    );
    const job = skip > 70 ? 'boss' : 'let';
    await page.mouse.move(600, 600);
    await page.waitForTimeout(3000);
    await page.mouse.move(800, 560, { steps: 5 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${out}/${job}-${mission + 1}.png` });
  },
}));
const menu = {
  name: 'menu',
  async shoot(page) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/uvod.png` });
    await page.locator('.title .main').click();
    await page.waitForTimeout(300);
    for (const [tab, file] of [
      [0, 'misie'],
      [1, 'vybava'],
      [2, 'obchod'],
      [3, 'schopnosti'],
    ]) {
      await page.getByRole('navigation').getByRole('button').nth(tab).click();
      await page.screenshot({ path: `${out}/${file}.png` });
    }
  },
};
/** Plný boj s výbavou z konca hry: čitateľnosť a plynulosť. */
const fight = {
  name: 'boj',
  async shoot(page) {
    await page.evaluate(() => {
      const g = window.umbra;
      const p = g.pilot;
      p.level = 82;
      p.credits = 254000;
      const make = (id, base, rarity, affixes, special) => ({
        id,
        base,
        level: 78,
        rarity,
        power: 7,
        affixes,
        ...(special && { special }),
      });
      const a = (stat, value) => ({ stat, value });
      p.gear = {
        front: make(
          901,
          'fan',
          4,
          [a('damage', 0.1), a('crit', 0.06), a('rate', 0.08), a('boss', 0.15)],
          'fork',
        ),
        rear: make(902, 'seeker', 3, [a('damage', 0.1), a('crit', 0.05), a('rear', 0.2)]),
        left: make(903, 'turret', 2, [a('module', 0.3), a('loot', 0.1)]),
        right: make(904, 'guard', 3, [a('module', 0.3), a('energy', 0.1), a('xp', 0.05)]),
        shield: make(905, 'wall', 2, [a('shield', 0.15), a('armor', 0.04)]),
        generator: make(906, 'reactor', 3, [a('energy', 0.1), a('rate', 0.07), a('damage', 0.1)]),
        hull: make(907, 'anvil', 3, [a('hull', 0.14), a('armor', 0.04), a('xp', 0.05)]),
      };
      p.bag = [
        make(910, 'plasma', 3, [a('damage', 0.1), a('crit', 0.06), a('front', 0.1)]),
        make(911, 'swift', 2, [a('speed', 0.06), a('hull', 0.1)]),
        make(912, 'drone', 1, [a('module', 0.3)]),
      ];
      p.masteries = [
        'weapons-0-0',
        'weapons-1-0',
        'weapons-2-1',
        'weapons-3-2',
        'weapons-4-2',
        'weapons-5-1',
        'tech-0-0',
        'tech-1-2',
        'tech-2-0',
        'tech-3-0',
        'tech-4-1',
      ];
      p.done = [9, 9, 9, 3];
      g.go('hangar');
    });
    const nav = page.getByRole('navigation');
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/misie-neskor.png` });
    await nav.getByRole('button').nth(1).click();
    await page.locator('.tiles .tile').first().click();
    await page.screenshot({ path: `${out}/vybava-neskor.png` });
    await nav.getByRole('button').nth(3).click();
    await page.screenshot({ path: `${out}/schopnosti-neskor.png` });
    const fps = await page.evaluate(async () => {
      const g = window.umbra;
      g.launch(3, 4);
      const f = g.flight;
      f.spawns = f.spawns.filter((one) => one.at > 30);
      f.time = 30;
      f.ship.hull = f.hull = 1e9;
      let n = 0;
      const from = performance.now();
      await new Promise((done) => {
        const tick = () => {
          n++;
          const t = performance.now() - from;
          if (t > 9000) done();
          else requestAnimationFrame(tick);
        };
        tick();
      });
      return Math.round(n / 9);
    });
    console.log('snímok za sekundu v plnom boji:', fps);
    await page.screenshot({ path: `${out}/boj.png` });
    await page.evaluate(() => window.umbra.leave());
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${out}/vysledok.png` });
  },
};
const phone = {
  name: 'mobil',
  viewport: { width: 390, height: 844 },
  async shoot(page) {
    await page.screenshot({ path: `${out}/mobil-uvod.png` });
    await page.locator('.title .main').click();
    for (const [tab, file] of [
      [0, 'misie'],
      [2, 'obchod'],
      [3, 'schopnosti'],
    ]) {
      await page.getByRole('navigation').getByRole('button').nth(tab).click();
      await page.screenshot({ path: `${out}/mobil-${file}.png` });
    }
    await flights[9].shoot(page);
    await page.screenshot({ path: `${out}/mobil-let.png` });
  },
};
/** Prekážky krajiny tesne pred zásahom. */
const hazards = [
  [
    'vybuch',
    3,
    (f) =>
      f.vents.push(
        { x: -8, y: 2, age: 0.2, fired: false },
        { x: 9, y: -3, age: -0.5, fired: false },
      ),
  ],
  ['brana', 7, (f) => f.gates.push({ x: 5, y: 7, hit: false })],
  // Prvá elektráreň misie, ako k nej loď prichádza; najprv z medzery, potom spod nej.
  ['laser', 6, (f) => ((f.x = f.fences[0].x), f.fences[0].at - 3.4)],
  [
    'laser-zhasnuty',
    6,
    (f) => {
      const plant = f.ground.find((t) => t.kind === 'plant');
      plant.hp = 1;
      f.x = plant.x;
      return plant.at - 2.4;
    },
  ],
  ['miny', 1, (f) => ((f.spawns = f.spawns.filter((s) => s.at > 44)), (f.y = 2), 49)],
  ['delo', 4, (f) => f.ground.find((t) => t.kind === 'gun').at - 3],
].map(([name, mission, add]) => ({
  name,
  async shoot(page) {
    await page.evaluate(
      ([m, code]) => {
        const g = window.umbra;
        g.launch(0, m);
        const f = g.flight;
        f.time = 6;
        f.safe = 99;
        const road = new Function('f', `return (${code})(f)`)(f);
        // Kto vráti miesto misie, tomu sa tam posunie let aj krajina (výbuchy a brány vracajú dĺžku poľa).
        if (m !== 3 && m !== 7) {
          g.world.terrain.distance += (road - f.road) * 7;
          f.road = f.time = road;
          f.spawns = f.spawns.filter((one) => one.at > road - 5);
        }
      },
      [mission, add.toString()],
    );
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${out}/${name}.png` });
  },
}));
const queue = [...hazards, menu, fight, phone, ...flights].filter(
  (one) => !only.length || only.includes(one.name),
);
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const context = await browser.newContext({
        locale,
        viewport: job.viewport ?? { width: 1440, height: 810 },
        hasTouch: Boolean(job.viewport),
        isMobile: Boolean(job.viewport),
      });
      const page = await context.newPage();
      page.on('console', (m) => m.type() === 'error' && console.log(job.name, 'chyba:', m.text()));
      page.on('pageerror', (e) => console.log(job.name, 'pád:', e.message));
      await page.goto('http://localhost:4191');
      await page.waitForFunction(() => window.umbra);
      await job.shoot(page);
      await context.close();
    }
  }),
);
await browser.close();
