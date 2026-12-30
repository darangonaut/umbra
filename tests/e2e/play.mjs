// Hranie na skúšku po kúskoch. Server drží otvorené hry, príkazy ich posúvajú; kým nepríde príkaz, hra stojí.
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const PORT = 4193;
const HELP = `node tests/e2e/play.mjs <hráč> <príkaz> …   (server: node tests/e2e/play.mjs serve)
  new [phone] [en]        otvorí novú hru s prázdnym postupom (inak počítač a slovenčina)
  look                    stav a snímka obrazovky
  click "<názov>"         klikne na tlačidlo podľa názvu, v hangári aj po lete
  dbl "<názov>"           dvojklik (naučí schopnosť)
  fly <kroky>             letí ručne, krok je smer:sekundy, napr.  fly l:0.4 ur:0.3 hold:0.5 nova:0.1
                          smery l r u d ul ur dl dr hold nova, alebo miesto x,y (napr. -5,-8:0.6)
  auto <sekundy> [clumsy|novice|average|good]   letí autopilot danej šikovnosti; zastane na konci letu,
                          pri príchode bossa a keď trup prvý raz klesne pod 35 %
  film <sekundy> [šikovnosť]   to isté, ale vráti šesť snímok z priebehu v jednom obrázku
  front <druh>            odteraz bude každá predná zbraň tohto druhu (pulse fan lance plasma arc)
  key <kláves>            stlačí kláves (Escape, Tab, Enter)
  jump <obťažnosť 0-3> <misia 1-9> [zbrane: weapons|defense|tech dvakrát]   bot dohrá kampaň až sem (do minúty)
Pole: x od -22 do 22, y od -15.5 (dole) do 15.5 (hore). Loď strieľa sama smerom hore.`;

const [who, command, ...rest] = process.argv.slice(2);
if (who === 'serve') await serve();
else if (!who || who === 'help' || !command) console.log(HELP);
else {
  const answer = await fetch(`http://localhost:${PORT}`, {
    method: 'POST',
    body: JSON.stringify({ who, command, rest }),
  });
  console.log(await answer.text());
  process.exitCode = answer.ok ? 0 : 1;
}

/** Beží v stránke: posunie hru a zapíše, čo sa medzitým stalo. */
function installTools() {
  const DIRS = { l: [-1, 0], r: [1, 0], u: [0, 1], d: [0, -1], hold: [0, 0] };
  for (const v of 'ud') for (const h of 'lr') DIRS[v + h] = [DIRS[h][0], DIRS[v][1]];
  const run = (seconds, driver, stop = () => false) => {
    const g = window.umbra;
    const f = g.flight;
    if (!f) return 'Nie je let.';
    const before = { hull: f.hull, kills: f.kills, time: f.time, boss: f.boss };
    let low = f.hull < f.ship.hull * 0.35;
    let hurt = 0;
    let last = f.hull;
    g.driver = driver;
    for (let t = 0; t < seconds && g.flight === f && !g.paused; t += 0.05) {
      g.advance(Math.min(0.05, seconds - t));
      hurt += Math.max(0, last - f.hull);
      last = f.hull;
      if (stop(f, before, low)) break;
      low ||= f.hull < f.ship.hull * 0.35;
    }
    g.driver = null;
    return `Prešlo ${(f.time - before.time).toFixed(2)} s, zničené ${f.kills - before.kills}, trup stratil ${Math.round(hurt)}.`;
  };
  window.tools = {
    fly(steps) {
      const log = [];
      for (const one of steps) {
        const [where, time = '0.5'] = one.split(':');
        const point = where.match(/^(-?[\d.]+),(-?[\d.]+)$/);
        const dir = DIRS[where === 'nova' ? 'hold' : where];
        if (!point && !dir) return `Neznámy smer ${where}.`;
        const input = {
          x: dir?.[0] ?? 0,
          y: dir?.[1] ?? 0,
          target: point && { x: +point[1], y: +point[2] },
          fire: true,
          bomb: where === 'nova',
        };
        log.push(`${where}: ${run(+time, () => input)}`);
      }
      return log.join('\n');
    },
    async auto(seconds, skill = 'novice', stops = true) {
      const bot = await import('/tests/bot.ts');
      this.pilot = this.skill === skill ? this.pilot : bot.autopilot(bot.SKILLS[skill]);
      this.skill = skill;
      return run(
        seconds,
        this.pilot,
        (f, before, low) =>
          stops &&
          ((f.boss && !before.boss) || (!low && f.hull > 0 && f.hull < f.ship.hull * 0.35)),
      );
    },
    async only(front = this.front) {
      if (!front) return;
      this.front = front;
      (await import('/tests/bot.ts')).only(window.umbra.pilot, front);
    },
    async jump(difficulty, mission, branches) {
      const bot = await import('/tests/bot.ts');
      const { pilot, flights } = bot.campaign(
        Math.floor(performance.now()),
        bot.SKILLS.average,
        branches.length === 2 ? branches : undefined,
        160,
        { difficulty, mission: mission - 1 },
        { front: this.front },
      );
      const g = window.umbra;
      g.pilot = pilot;
      g.flight = null;
      g.go('hangar');
      return `Bot sem došiel za ${flights} letov.`;
    },
    state() {
      const g = window.umbra;
      const n = (v) => Math.round(v * 10) / 10;
      const lines = [];
      const f = g.flight;
      if (f) {
        const d = (o) => Math.hypot(o.x - f.x, o.y - f.y);
        const near = (list, max, text) =>
          [...list]
            .sort((a, b) => d(a) - d(b))
            .slice(0, max)
            .map(text)
            .join(' | ') || '-';
        lines.push(
          `LET ${f.mission.id}, obťažnosť ${f.difficulty}, čas ${n(f.time)} s, stav ${f.state}${g.paused ? ', PAUZA' : ''}`,
          `loď ${n(f.x)},${n(f.y)} | trup ${Math.round(f.hull)}/${Math.round(f.ship.hull)} štít ${Math.round(f.shield)}/${Math.round(f.ship.shield)} energia ${Math.round(f.energy)}/${Math.round(f.ship.energy)} novy ${f.bombs} | úroveň ${f.level} kredity ${f.credits} | zničené ${f.kills}/${f.total}${f.wind ? ` | vietor ${n(f.wind)}` : ''}`,
          `nepriatelia (${f.enemies.length}): ${near(f.enemies, 10, (e) => `${e.kind} ${n(e.x)},${n(e.y)} ${Math.round((100 * e.hp) / e.max)}%${e.guarded ? ' chránený' : ''}`)}`,
          `strely (${f.bullets.length}): ${near(f.bullets, 10, (b) => `${b.kind} ${n(b.x)},${n(b.y)} smer ${n(b.vx)},${n(b.vy)}`)}`,
          `nálezy: ${near(f.pickups, 5, (p) => `${p.kind ?? 'vec'} ${n(p.x)},${n(p.y)}`)}`,
        );
        const ground = f.ground.filter((t) => !t.dead && Math.abs(t.y) < 16);
        if (ground.length)
          lines.push(`na zemi: ${ground.map((t) => `${t.kind} ${n(t.x)},${n(t.y)}`).join(' | ')}`);
        if (f.beams.length)
          lines.push(`lúče: ${f.beams.map((b) => `x=${n(b.x)} vek ${n(b.age)}`).join(' | ')}`);
        if (f.vents.length)
          lines.push(
            `výbuchy zo zeme: ${f.vents.map((v) => `${n(v.x)},${n(v.y)} vek ${n(v.age)}`).join(' | ')}`,
          );
        const fences = f.fences.filter((v) => v.on && Math.abs(v.y) < 20);
        if (fences.length)
          lines.push(
            `laserové ploty: ${fences.map((v) => `medzera x=${n(v.x)} y=${n(v.y)}`).join(' | ')}`,
          );
        if (f.gates.length)
          lines.push(`brány: ${f.gates.map((v) => `medzera x=${n(v.x)} y=${n(v.y)}`).join(' | ')}`);
      } else {
        const p = g.pilot;
        lines.push(
          `OBRAZOVKA ${g.screen} | úroveň ${p.level}, kredity ${p.credits}, dohrané misie ${p.done.join('/')}, sklad ${p.bag.length}`,
        );
      }
      const names = [...document.querySelectorAll('button')].map(
        (b) =>
          (b.getAttribute('aria-label') ?? b.textContent).trim().replace(/\s+/g, ' ') +
          (b.disabled ? ' (nedá sa)' : ''),
      );
      lines.push(`tlačidlá: ${names.join(' | ')}`);
      return lines.join('\n');
    },
  };
}

async function serve() {
  const { chromium } = await import('@playwright/test');
  const vite = await import('vite');
  // Vývojový server bez obnovovania: úprava kódu nesmie hráčom zhodiť rozohranú hru.
  const site = await vite.createServer({
    server: { port: 4192, strictPort: true, hmr: false, watch: null },
    logLevel: 'error',
  });
  await site.listen();
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--enable-gpu', '--use-angle=metal'],
  });
  const sheet = await browser.newPage();
  const players = new Map();

  const act = async ({ who, command, rest }) => {
    const dir = resolve('test-results/play', who.replace(/\W/g, ''));
    mkdirSync(dir, { recursive: true });
    if (command === 'new') {
      await players.get(who)?.page.context().close();
      const phone = rest.includes('phone');
      const context = await browser.newContext({
        viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 810 },
        locale: rest.includes('en') ? 'en-US' : 'sk-SK',
      });
      await context.addInitScript(() =>
        localStorage.setItem('umbra-settings', '{"sound":false,"music":false}'),
      );
      const page = await context.newPage();
      page.setDefaultTimeout(5000);
      const player = { page, shots: 0, errors: [] };
      page.on('pageerror', (e) => player.errors.push(e.message));
      await page.goto('http://localhost:4192', { timeout: 30000 });
      await page.waitForFunction(() => window.umbra);
      await page.evaluate(installTools);
      await page.evaluate(() => (window.umbra.tempo = 0));
      players.set(who, player);
    }
    const player = players.get(who);
    if (!player) throw new Error('Najprv otvor hru príkazom new.');
    const { page } = player;
    const shoot = async () => {
      const path = `${dir}/${String(++player.shots).padStart(3, '0')}.jpg`;
      return { path, data: await page.screenshot({ path, type: 'jpeg', quality: 80 }) };
    };
    let said = '';
    let picture = '';
    if (command === 'click' || command === 'dbl') {
      const name = rest.join(' ');
      const exact = page.getByRole('button', { name, exact: true });
      const target = ((await exact.count()) ? exact : page.getByRole('button', { name })).first();
      if (command === 'dbl') await target.dblclick();
      else await target.click();
    } else if (command === 'key') await page.keyboard.press(rest[0]);
    else if (command === 'fly')
      said = await page.evaluate((steps) => window.tools.fly(steps), rest);
    else if (command === 'auto')
      said = await page.evaluate(
        ([s, skill]) => window.tools.auto(+s, skill),
        [rest[0] ?? 10, rest[1]],
      );
    else if (command === 'jump')
      said = await page.evaluate(([d, m, ...b]) => window.tools.jump(+d, +m, b), rest);
    else if (command === 'front') await page.evaluate((b) => window.tools.only(b), rest[0]);
    else if (command === 'film') {
      const frames = [];
      for (let i = 0; i < 6; i++) {
        said +=
          (await page.evaluate(
            ([s, skill]) => window.tools.auto(s, skill, false),
            [(rest[0] ?? 2) / 6, rest[1]],
          )) + '\n';
        frames.push((await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64'));
      }
      const { width, height } = page.viewportSize();
      const w = width > height ? 640 : 300;
      await sheet.setViewportSize({ width: w * 3, height: Math.round((w * height) / width) * 2 });
      await sheet.setContent(
        `<body style="margin:0;display:grid;grid-template-columns:repeat(3,${w}px)">${frames.map((f) => `<img width=${w} src="data:image/jpeg;base64,${f}">`).join('')}`,
      );
      picture = `${dir}/${String(++player.shots).padStart(3, '0')}-film.jpg`;
      await sheet.screenshot({ path: picture, type: 'jpeg', quality: 80 });
    } else if (!['new', 'look'].includes(command))
      throw new Error(`Neznámy príkaz ${command}.\n${HELP}`);
    await page.evaluate(() => window.tools.only());
    // V hangári sa obraz posunie sám, let len príkazom.
    await page.evaluate(() => !window.umbra.flight && window.umbra.advance(0.6));
    await page.waitForTimeout(60);
    if (!picture) picture = (await shoot()).path;
    const state = await page.evaluate(() => window.tools.state());
    const errors = player.errors.splice(0).map((e) => `CHYBA V HRE: ${e}`);
    return [said, state, ...errors, `snímka: ${picture}`].filter(Boolean).join('\n');
  };

  // Spoločná stránka na skladanie filmu znesie len jeden naraz.
  let filming = Promise.resolve();
  createServer(async (request, response) => {
    let body = '';
    for await (const part of request) body += part;
    try {
      const order = JSON.parse(body);
      const job =
        order.command === 'film'
          ? (filming = filming.catch(() => {}).then(() => act(order)))
          : act(order);
      response.end(await job);
    } catch (error) {
      response.statusCode = 400;
      response.end(String(error.message ?? error));
    }
  }).listen(PORT, '127.0.0.1', () => console.log('hranie pripravené'));
}
