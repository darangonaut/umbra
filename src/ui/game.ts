import { useSyncExternalStore } from 'react';
import { crowd } from '@/audio/songs';
import { Sound } from '@/audio/sound';
import { ALL, type Mission } from '@/game/campaign';
import { STEP, newFlight, step, type Flight, type Input } from '@/game/flight';
import type { Item, Slot } from '@/game/items';
import {
  help,
  REPLAY,
  reward,
  frontier,
  loadout,
  missionDone,
  newPilot,
  settle,
  type Pilot,
} from '@/game/pilot';
import { land, newRun, nextLeg, offers, type ModId, type Run } from '@/game/endless';
import { World } from '@/world/World';
import { t } from './lang';
import { BOSS_HINT } from './texts';
import {
  loadPilot,
  loadSettings,
  newerPilot,
  savePilot,
  saveSettings,
  type Settings,
} from './save';

export type Screen = 'title' | 'hangar' | 'flight' | 'result' | 'choice' | 'run';
export interface Result {
  won: boolean;
  difficulty: number;
  mission: number;
  xp: number;
  credits: number;
  loot: Item[];
  sold: Item[];
  levels: number;
  /** Kredity za misiu a zvlášť za zostrely. */
  prize: number;
  bonus: number;
  /** Misia je splnená prvý raz. */
  first: boolean;
  kills: number;
  total: number;
  razed: number;
  targets: number;
  /** Tajná misia, o ktorej pilot doteraz nevedel. */
  found: string | null;
}
export interface Notice {
  id: number;
  text: string;
  tone: string;
}

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/** E je pre systémy, kde päť stlačení Shiftu otvorí nastavenia. */
const RELIC_KEYS = ['ShiftLeft', 'ShiftRight', 'KeyE'];

/** Spája simuláciu, obraz, zvuk a ovládanie; React len číta stav a volá metódy. */
export class Game {
  screen: Screen = 'title';
  pilot: Pilot;
  fresh: boolean;
  flight: Flight | null = null;
  paused = false;
  result: Result | null = null;
  /** Rozbehnutý alebo práve skončený nekonečný let. */
  run: Run | null = null;
  offers: ModId[] = [];
  settings: Settings = loadSettings();
  notices: Notice[] = [];
  /** Koľkokrát v tomto lete dostal zásah trup; každý raz sa červeno rozsvieti okraj obrazovky. */
  wounds = 0;
  readonly sound = new Sound();
  private readonly world: World;
  /** Na skúšanie: násobok rýchlosti hry. Pri nule stojí a posúva ju len `advance`. */
  tempo = 1;
  /** Na skúšanie: riadi loď namiesto kláves. */
  driver: ((flight: Flight) => Input) | null = null;
  private readonly held = new Set<string>();
  /** Miesto dotyku na telefóne; myš loď neovláda. */
  private finger: { x: number; y: number } | null = null;
  private bombing = false;
  private relicOn = false;
  /** Ťuknutie kratšie než jedna snímka by sa inak stratilo. */
  private readonly tapped = new Set<'bomb' | 'relic'>();
  private last = 0;
  private rest = 0;
  private painted = 0;
  private noticeId = 0;
  private version = 0;
  private readonly listeners = new Set<() => void>();

  constructor(canvas: HTMLCanvasElement) {
    const saved = loadPilot();
    this.fresh = !saved;
    this.pilot = saved ?? newPilot(Date.now() | 0);
    this.world = new World(canvas);
    this.sound.set(this.settings);
    this.dress();
    this.listen();
    requestAnimationFrame(this.frame);
  }

  // ------------------------------------------------------------ stav pre React
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  readonly snapshot = () => this.version;
  private changed() {
    this.version++;
    for (const listener of this.listeners) listener();
  }

  /**
   * Prevezme postup, ktorý medzitým uložila iná karta. Volá sa pred každou zmenou pilota, inak by ho táto karta
   * prepísala svojím starším. Vráti, či sa niečo zmenilo.
   */
  private sync(): boolean {
    const latest = newerPilot();
    if (!latest) return false;
    if (latest === 'outdated') {
      // Rozohraný let sa neruší; novú verziu hry načíta až ďalšie kliknutie.
      if (!this.flight) location.reload();
      return true;
    }
    // Čísla kusov v jednej hre len rastú, menšie znamená, že iná karta začala novú hru. Starý let do nej nepatrí.
    const restarted = latest.nextId < this.pilot.nextId;
    this.pilot = latest;
    this.fresh = false;
    if (restarted) {
      this.flight = null;
      this.run = null;
      this.paused = false;
      this.world.clear();
      this.screen = 'title';
    }
    if (!this.flight) this.dress();
    this.changed();
    return true;
  }

  /** Zmena pilota v hangári: uloží sa a premietne na loď. */
  act(change: (pilot: Pilot) => boolean | void): boolean {
    // Kliknutie patrilo zastaranej obrazovke: ten istý kus už môže byť predaný alebo stáť inak.
    if (this.sync()) return false;
    const done = change(this.pilot) !== false;
    if (done) {
      savePilot(this.pilot);
      this.dress();
      this.sound.click();
    }
    this.changed();
    return done;
  }
  /** Kus, ktorý si hráč v hangári prezerá, sa hneď ukáže na lodi; bez neho je na nej namontovaná výbava. */
  tryOn(slot?: Slot, item?: Item) {
    if (this.flight || (!item && !this.tried)) return;
    this.tried = slot && item ? { [slot]: item } : null;
    this.dress();
  }
  /** Schová loď v hangári, kým ju obrazovka ukazuje sama. */
  park(on: boolean) {
    this.world.parked = on;
  }
  private tried: Partial<Record<Slot, Item>> | null = null;
  private dress(double = false) {
    const { gear, perks } = loadout(this.pilot);
    this.world.setShip({ ...gear, ...this.tried }, double || perks.has('twin'), this.pilot.paint);
  }

  go(screen: Screen) {
    this.sync();
    this.sound.start();
    this.sound.click();
    this.screen = screen;
    if (screen === 'hangar') {
      this.flight = null;
      this.run = null;
      this.paused = false;
      this.world.clear();
      this.scene(ALL[frontier(this.pilot).mission]!);
      this.sound.play('hangar');
      this.fresh = false;
      savePilot(this.pilot);
    }
    this.changed();
  }
  restart() {
    // Hráč potvrdil zmazanie iného postupu, než aký je teraz uložený.
    if (this.sync()) return;
    this.pilot = newPilot(Date.now() | 0);
    this.dress();
    this.go('hangar');
  }

  /** Krajina aj farba panelov podľa misie. */
  private scene({ id, world }: Mission, flight?: Flight) {
    this.world.use(id, flight);
    document.documentElement.dataset.world = world;
  }

  /** Krajina vybranej misie je v hangári vidno hneď. */
  preview(mission: number) {
    this.scene(ALL[mission]!);
  }

  launch(difficulty: number, mission: number) {
    this.run = null;
    this.takeOff(
      newFlight(
        loadout(this.pilot),
        difficulty,
        mission,
        Date.now() | 0,
        missionDone(this.pilot, difficulty, mission),
        this.settings.help ? help(this.pilot, difficulty, mission) : 0,
      ),
    );
  }
  launchRun() {
    this.run = newRun(this.pilot, Date.now() | 0);
    this.takeOff(nextLeg(this.run, this.pilot));
  }
  choose(mod: ModId) {
    if (!this.run || this.screen !== 'choice') return;
    this.run.mods.push(mod);
    this.takeOff(nextLeg(this.run, this.pilot));
  }
  /** Dobrovoľný koniec nekonečného letu medzi úsekmi. */
  land() {
    this.screen = 'run';
    this.sound.play('hangar');
    this.changed();
  }
  private takeOff(flight: Flight) {
    this.tried = null;
    this.sound.start();
    this.dress(flight.ship.perks.has('twin'));
    this.world.clear();
    this.sound.play(flight.mission.id);
    this.flight = flight;
    this.scene(flight.mission, flight);
    this.screen = 'flight';
    this.paused = false;
    this.finger = null;
    this.release();
    this.notices = [];
    this.wounds = 0;
    this.rest = 0;
    this.changed();
  }

  pause(on = !this.paused) {
    if (this.screen !== 'flight' || this.flight?.state !== 'flying') return;
    this.paused = on;
    this.release();
    this.changed();
  }
  /** Predčasný návrat: čo pilot nazbieral, to mu ostáva. */
  leave() {
    if (this.flight) this.finish(this.flight);
  }
  configure(settings: Settings) {
    this.settings = settings;
    saveSettings(settings);
    this.sound.set(settings);
    this.changed();
  }
  relic(on: boolean) {
    this.relicOn = on;
    if (on) this.tapped.add('relic');
  }
  bomb(on: boolean) {
    this.bombing = on;
    if (on) this.tapped.add('bomb');
  }

  /** Po strate okna alebo pred letom nesmie ostať nič stlačené. */
  private release() {
    this.held.clear();
    this.bombing = this.relicOn = false;
    this.tapped.clear();
  }

  private finish(flight: Flight) {
    this.sync();
    if (this.flight !== flight) return;
    if (this.run) {
      this.finishLeg(this.run, flight);
      return;
    }
    const won = flight.state === 'won';
    const { difficulty, missionIndex: mission, xp, credits, loot, kills, total } = flight;
    const first = won && !missionDone(this.pilot, difficulty, mission);
    const found = flight.found && !(flight.found in this.pilot.secrets) ? flight.found : null;
    const prize = won ? Math.round(reward(difficulty, mission) * (first ? 1 : REPLAY)) : 0;
    const { levels, sold, bonus } = settle(this.pilot, {
      won,
      lost: flight.state === 'lost',
      difficulty,
      mission,
      xp,
      credits,
      loot,
      kills,
      total,
      found,
    });
    savePilot(this.pilot);
    this.dress();
    this.result = {
      won,
      difficulty,
      mission,
      xp,
      credits,
      loot,
      sold,
      levels,
      prize,
      bonus,
      first,
      kills,
      total,
      razed: flight.razed,
      targets: flight.ground.length,
      found,
    };
    this.flight = null;
    this.paused = false;
    this.world.clear();
    this.sound.play('hangar');
    this.screen = 'result';
    this.changed();
  }

  private finishLeg(run: Run, flight: Flight) {
    land(run, this.pilot, flight);
    savePilot(this.pilot);
    this.dress();
    this.flight = null;
    this.paused = false;
    this.world.clear();
    if (flight.state === 'won') {
      this.offers = offers(run, this.pilot);
      this.screen = 'choice';
      this.changed();
    } else this.land();
  }

  private notify(text: string, tone: string) {
    const id = ++this.noticeId;
    this.notices = [...this.notices.slice(-3), { id, text, tone }];
    window.setTimeout(() => {
      this.notices = this.notices.filter((n) => n.id !== id);
    }, 2600);
  }

  // -------------------------------------------------------------------- slučka
  private readonly frame = (time: number) => {
    requestAnimationFrame(this.frame);
    // Po návrate na kartu sa zmeškaný čas nedobieha.
    const dt = Math.min(0.05, (time - this.last) / 1000);
    this.last = time;
    if (this.tempo <= 0) return;
    this.tick(dt * this.tempo);
    if (this.flight && time - this.painted > 66) {
      this.painted = time;
      this.changed();
    }
  };
  /** Odohrá kus hry naraz a nakreslí až jeho koniec. */
  advance(seconds: number) {
    const { flight } = this;
    for (let left = seconds; left > 0 && this.flight === flight; left -= 1 / 30)
      this.tick(Math.min(left, 1 / 30), left <= 1 / 30);
    this.changed();
  }
  private tick(dt: number, draw = true) {
    const { flight } = this;
    // Zničenie lode alebo bossa na chvíľu spomalí čas, aby malo váhu.
    const heavy = flight?.state === 'lost' || (flight?.state === 'won' && flight.mission.boss);
    if (flight && heavy && flight.after < 0.3) dt *= 0.4;
    if (flight && !this.paused) {
      this.rest += dt;
      // Na rýchlejšom displeji nemá každá snímka krok; ovládanie sa číta, až keď sa naozaj použije.
      const input = this.rest >= STEP ? this.input() : null;
      while (this.rest >= STEP) {
        step(flight, this.driver?.(flight) ?? input!);
        this.rest -= STEP;
      }
      for (const event of flight.events) {
        this.sound.hear(event);
        if (event.type === 'hurt' && event.hull) this.wounds++;
        const hint = event.type === 'boss' && BOSS_HINT[flight.mission.boss!];
        if (hint) this.notify(hint, 'level');
        if (event.type === 'level') this.notify(t`Úroveň ${event.level}`, 'level');
        if (event.type === 'worn') this.notify(t`Boss sa prehrieva a slabne`, 'level');
        if (event.type === 'fury') this.notify(t`Hnev Pyry, zbrane sú silnejšie`, 'level');
        if (event.type === 'reload') this.notify(t`Nočná zmena pridala novu`, 'level');
        if (event.type === 'jam') this.notify(t`Anténa zničená, nepriatelia nestrieľajú`, 'level');
        if (event.type === 'secret' && !(event.id in this.pilot.secrets))
          this.notify(t`Našiel si tajnú misiu`, 'gold');
        if (event.type === 'saved') this.notify(t`Posledná nádej`, 'gold');
        if (event.type === 'pickup' && event.item)
          this.notify(this.itemName(event.item), `r${event.item.rarity}`);
      }
    }
    this.world.frame(flight, this.paused ? 0 : dt, this.paused, draw);
    if (flight) {
      this.sound.feel(this.paused ? 0 : crowd(flight));
      flight.events.length = 0;
      if (flight.state !== 'flying' && flight.after > (flight.state === 'won' ? 3 : 2.2))
        this.finish(flight);
    }
  }
  /** Názvy sú v textoch rozhrania; nastaví ich `main.tsx`, aby tu nebol kruhový import. */
  itemName: (item: Item) => string = (item) => item.base;

  private input(): Input {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      x += KEYS[code]?.[0] ?? 0;
      y += KEYS[code]?.[1] ?? 0;
    }
    if (x || y) this.finger = null;
    let target = null;
    if (this.finger) {
      target = this.world.point(this.finger.x, this.finger.y);
      // Prst by loď zakryl, preto letí kúsok pred ním.
      if (target) target.y += 3;
    }
    const bomb = this.bombing || this.held.has('Space') || this.tapped.has('bomb');
    const relic =
      this.relicOn || this.tapped.has('relic') || RELIC_KEYS.some((code) => this.held.has(code));
    this.tapped.clear();
    return { x, y, target, fire: true, bomb, relic };
  }

  private listen() {
    window.addEventListener('keydown', (e) => {
      if (this.screen !== 'flight') return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (!e.repeat) this.pause();
      } else if (e.code in KEYS || e.code === 'Space' || RELIC_KEYS.includes(e.code)) {
        if (!this.paused) {
          this.held.add(e.code);
          if (!e.repeat && e.code === 'Space') this.tapped.add('bomb');
          if (!e.repeat && RELIC_KEYS.includes(e.code)) this.tapped.add('relic');
          e.preventDefault();
        }
      }
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => {
      this.release();
      this.pause(true);
    });
    window.addEventListener('storage', () => this.sync());
    // Uspaná karta sa o zápise inej karty nemusela dozvedieť.
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) this.sync();
    });
    // Zatvorená karta: čo pilot nazbieral, to sa ešte stihne uložiť.
    window.addEventListener('pagehide', () => this.leave());
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || this.screen !== 'flight') return;
      if ((e.target as HTMLElement).closest('button')) return;
      this.finger = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', move);
    for (const type of ['pointerup', 'pointercancel'])
      window.addEventListener(type, (event) => {
        const e = event as PointerEvent;
        this.bombing = false;
        // Lúč sa drží jedným prstom, kým druhý riadi: zdvihnutie toho druhého ho nesmie vypnúť.
        if (e.pointerType === 'mouse' || (e.target as HTMLElement).closest('.relic'))
          this.relicOn = false;
      });
    window.addEventListener('contextmenu', (e) => {
      if (this.screen === 'flight') e.preventDefault();
    });
  }
}

export function useGame(game: Game): Game {
  useSyncExternalStore(game.subscribe, game.snapshot);
  return game;
}
