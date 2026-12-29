import { Fragment, useState } from 'react';
import { ALL, DIFFICULTIES, MISSIONS, SECRETS, WORLDS, hostOf, threat } from '@/game/campaign';
import {
  SETTABLE,
  maxPower,
  reforgePrice,
  resetPrice,
  setCount,
  setTier,
  SLOTS,
  advice,
  mainValue,
  kindOf,
  price,
  rating,
  sellPrice,
  spec,
  upgradePrice,
  type Item,
  type Slot,
} from '@/game/items';
import {
  BRANCHES,
  MASTERIES,
  ROW_LEVEL,
  mastery,
  masteryProblem,
  pointsAt,
} from '@/game/masteries';
import {
  BAG,
  REPLAY,
  MAX_LEVEL,
  buy,
  demand,
  difficultyOpen,
  enlightened,
  equip,
  forget,
  frontier,
  help,
  learn,
  lock,
  loadout,
  missionDone,
  missionOpen,
  reforge,
  reset,
  reward,
  sell,
  tier,
  upgrade,
  xpNeeded,
  type Pilot,
} from '@/game/pilot';
import { MYTHIC_FROM, PAINTS, PAINT_LEGS, endlessOpen } from '@/game/endless';
import { PERK, SET_IDS } from '@/game/stats';
import { t } from './lang';
import { Milestones } from './Endless';
import type { Game } from './game';
import { Icon, masteryGlyph } from './icons';
import { Details, Tile } from './Item';
import { Relics } from './Relics';
import {
  BRANCH,
  DIFFICULTY,
  HAZARD,
  MORE,
  MISSION,
  PAINT,
  SET,
  STAT,
  percent,
  plus,
  setTwo,
  PROBLEM,
  SLOT,
  WORLD,
  boon,
  count,
  masteryText,
  short,
} from './texts';

type Tab = 'missions' | 'gear' | 'shop' | 'masteries';
const TABS: [Tab, string][] = [
  ['missions', t`Misie`],
  ['gear', t`Výbava`],
  ['shop', t`Obchod`],
  ['masteries', t`Schopnosti`],
];

const slotsFor = (item: Item) => SLOTS.filter((slot) => kindOf(slot) === spec(item.base).kind);
/** Kam kus patrí: prázdne miesto, inak to so slabším kusom. */
const slotFor = (pilot: Pilot, item: Item): Slot =>
  slotsFor(item).sort(
    (a, b) =>
      (pilot.gear[a] ? rating(pilot.gear[a]) : 0) - (pilot.gear[b] ? rating(pilot.gear[b]) : 0),
  )[0]!;
const mark = (pilot: Pilot, item: Item) => {
  const slot = slotFor(pilot, item);
  const now = pilot.gear[slot];
  const tip = advice(now, item);
  // Výmena, ktorá rozbije bonus sady, nie je jasné zlepšenie.
  const breaks =
    now?.set &&
    now.set !== item.set &&
    setTier(setCount(pilot.gear, now.set)) >
      setTier(setCount({ ...pilot.gear, [slot]: item }, now.set));
  return tip && breaks ? 'other' : tip;
};

export function Hangar({ game }: { game: Game }) {
  const [tab, setTab] = useState<Tab>('missions');
  const { pilot } = game;
  const free = pointsAt(pilot.level) - pilot.masteries.length;
  const fresh = pilot.bag.filter((item) => mark(pilot, item) === 'better').length;
  const badge: Partial<Record<Tab, number>> = { masteries: free, gear: fresh };
  return (
    <div className="hangar">
      <header className="panel">
        <div className="level">
          <strong>{pilot.level}</strong>
          <div>
            <span>
              {pilot.level >= MAX_LEVEL
                ? t`Najvyššia úroveň`
                : t`${short(pilot.xp)} z ${short(xpNeeded(pilot.level))} skúseností`}
            </span>
            <i className="route">
              <em
                style={{
                  transform: `scaleX(${pilot.level >= MAX_LEVEL ? 1 : pilot.xp / xpNeeded(pilot.level)})`,
                }}
              />
            </i>
          </div>
        </div>
        <nav>
          {TABS.map(([id, label]) => (
            <button
              key={id}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => {
                game.sound.click();
                setTab(id);
              }}
            >
              {label}
              {(badge[id] ?? 0) > 0 && <sup>{badge[id]}</sup>}
            </button>
          ))}
        </nav>
        <p className="money">
          <Icon glyph="coin" size={18} /> {short(pilot.credits)}
        </p>
        <button className="quiet" onClick={() => game.go('title')}>{t`Úvod`}</button>
      </header>
      {tab === 'missions' && <Missions game={game} />}
      {tab === 'gear' && <Gear game={game} />}
      {tab === 'shop' && <Shop game={game} />}
      {tab === 'masteries' && <Masteries game={game} />}
    </div>
  );
}

function Missions({ game }: { game: Game }) {
  const { pilot } = game;
  const next = frontier(pilot);
  const [difficulty, setDifficulty] = useState(next.difficulty);
  const [chosen, setChosen] = useState(next.mission);
  const [endless, setEndless] = useState(false);
  const [name, text] = MISSION[ALL[chosen]!.id]!;
  const level = threat(difficulty, chosen);
  const { secret } = ALL[chosen]!;
  const owned = tier(pilot, ALL[chosen]!.id);
  const choose = (mission: number) => {
    setChosen(mission);
    setEndless(false);
    game.preview(mission);
  };
  const pick = (d: number) => {
    setDifficulty(d);
    choose(Math.min(pilot.done[d]!, MISSIONS.length - 1));
  };
  /** O tajnej misii sa hangár zmieni, až keď je splnená misia, v ktorej sa skrýva. */
  const trace = (secret: number) => {
    const { id } = SECRETS[secret]!;
    if (id in pilot.secrets) return 'found';
    return missionDone(pilot, 0, hostOf(MISSIONS.length + secret)) ? 'hint' : null;
  };
  const button = (i: number) => (
    <button
      className={`${ALL[i]!.world} ${ALL[i]!.secret ? 'secret' : ''}`}
      disabled={!missionOpen(pilot, difficulty, i)}
      aria-pressed={i === chosen && !endless}
      onClick={() => choose(i)}
    >
      <b>{MISSION[ALL[i]!.id]![0]}</b>
      <span>
        {missionDone(pilot, difficulty, i) ? t`splnená` : t`úroveň ${threat(difficulty, i)}`}
      </span>
      {ALL[i]!.boss && <Icon glyph="skull" size={16} />}
      {ALL[i]!.secret && <Icon glyph="moon" size={16} />}
    </button>
  );
  return (
    <section className="panel page missions">
      <div className="tabs" role="group" aria-label={t`Obťažnosť`}>
        {Array.from({ length: DIFFICULTIES }, (_, d) => (
          <button
            key={d}
            disabled={!difficultyOpen(pilot, d)}
            aria-pressed={d === difficulty && !endless}
            onClick={() => pick(d)}
          >
            {DIFFICULTY[d]}
          </button>
        ))}
      </div>
      <ol className={SECRETS.some((_, i) => trace(i)) ? 'deep' : ''}>
        {WORLDS.map((world) => (
          <Fragment key={world}>
            {MISSIONS.map(
              (m, i) =>
                m.world === world && (
                  <li key={m.id}>
                    {i % 3 === 0 && <h3>{WORLD[world]}</h3>}
                    {button(i)}
                  </li>
                ),
            )}
            {SECRETS.map(
              (m, i) =>
                m.world === world && (
                  <li key={m.id}>
                    {trace(i) === 'found' && button(MISSIONS.length + i)}
                    {trace(i) === 'hint' && (
                      <p className="hint">
                        <b>{t`Niečo tu ostalo ukryté`}</b>
                        <span>{t`Hľadaj fialové svetlo: ${MISSION[m.secret!.host]![0]}`}</span>
                      </p>
                    )}
                  </li>
                ),
            )}
          </Fragment>
        ))}
      </ol>
      {endlessOpen(pilot) && (
        <button className="endless" aria-pressed={endless} onClick={() => setEndless(true)}>
          <b>{t`Nekonečný let`}</b>
          <span>
            {pilot.endless ? t`rekord: ${pilot.endless}` : t`po každom bossovi si vyberieš úpravu`}
          </span>
        </button>
      )}
      {endless ? (
        <footer ref={reveal}>
          <div>
            <h2>{t`Nekonečný let`}</h2>
            <p>{t`Úsek za úsekom, každý ťažší a s bossom na konci. Po ňom si vyberieš jednu z troch úprav.`}</p>
            <p className="quiet">{t`Čo získaš, je hneď tvoje, aj keď potom prehráš.`}</p>
            <Milestones best={pilot.endless} />
            <p className="boon">
              <span>{t`Od ${MYTHIC_FROM}. úseku padajú aj mýtické kusy. Inde ich nezískaš.`}</span>
            </p>
          </div>
          <button className="main" onClick={() => game.launchRun()}>{t`Vzlietnuť`}</button>
        </footer>
      ) : (
        <footer>
          <div>
            <h2>{name}</h2>
            <p>{text}</p>
            {HAZARD[ALL[chosen]!.id] && <p className="warn">{HAZARD[ALL[chosen]!.id]}</p>}
            {secret && (
              <p className="boon">
                {owned > 0 && <span>{t`Máš natrvalo: ${boon(secret.rule, owned)}.`}</span>}
                {!missionDone(pilot, difficulty, chosen) && (
                  <span>{t`Za splnenie natrvalo: ${boon(secret.rule, owned + 1)}.`}</span>
                )}
                {!enlightened(pilot) && (
                  <span className="quiet">{t`Všetky tri tajné misie dajú lodi fialový náter a prezradia, kto stroje zapol.`}</span>
                )}
              </p>
            )}
            <Help game={game} difficulty={difficulty} mission={chosen} />
            <p className="quiet">
              {t`Nepriatelia úrovne ${level}. Odmena ${short(reward(difficulty, chosen) * (missionDone(pilot, difficulty, chosen) ? REPLAY : 1))} kreditov.`}
              {ALL[chosen]!.secret?.rule !== 'silent' && ` ${t`Za zostrely pribudnú ďalšie.`}`}
              {ALL[chosen]!.secret &&
                !missionDone(pilot, difficulty, chosen) &&
                ` ${t`Prvé splnenie dá aspoň epický nález.`}`}
              {difficulty > 0 && ` ${MORE[difficulty]}`}
              {level > pilot.level + 6 && <strong> {t`Na teba sú zatiaľ silní.`}</strong>}
            </p>
          </div>
          <button
            className="main"
            onClick={() => game.launch(difficulty, chosen)}
          >{t`Vzlietnuť`}</button>
        </footer>
      )}
      {difficulty === 0 && !difficultyOpen(pilot, 1) && (
        <p className="quiet">{t`Po porazení Matky sa otvorí Ťažká obťažnosť.`}</p>
      )}
      {!endlessOpen(pilot) && (
        <p className="quiet">{t`Nekonečný let sa otvorí po dohraní kampane na všetkých obťažnostiach.`}</p>
      )}
    </section>
  );
}

/** Pomoc po prehrách sa dá vypnúť, nech si ju nikto nemusí nechať vnútiť. */
export function Help({
  game,
  difficulty,
  mission,
}: {
  game: Game;
  difficulty: number;
  mission: number;
}) {
  const aid = help(game.pilot, difficulty, mission);
  if (!aid) return null;
  const { settings } = game;
  return (
    <p className="aid">
      <span>
        {settings.help
          ? t`Pomoc po prehrách: tvoje zbrane sú o ${percent(Math.round(aid * 100))} silnejšie a údery slabšie. Výhrou sa skončí.`
          : t`Pomoc po prehrách je vypnutá.`}
      </span>{' '}
      <button onClick={() => game.configure({ ...settings, help: !settings.help })}>
        {settings.help ? t`Vypnúť pomoc` : t`Zapnúť pomoc`}
      </button>
    </p>
  );
}

/** Zmena kusu za kredity: vlastnosť naslepo, sada podľa výberu. */
function Reforge({ game, item }: { game: Game; item: Item }) {
  if (!item.affixes.length) return null;
  const { credits } = game.pilot;
  return (
    <details className="reforge">
      <summary>{t`Prekovať`}</summary>
      <p className="quiet">{t`Vybraná vlastnosť sa zmení na inú náhodnú. Späť sa vrátiť nedá.`}</p>
      {item.affixes.map((one, i) => (
        <button
          key={i}
          disabled={credits < reforgePrice(item)}
          onClick={() => game.act((p) => reforge(p, item.id, i))}
        >
          {plus(one.value)} {STAT[one.stat]} <Price value={reforgePrice(item)} />
        </button>
      ))}
      {item.rarity >= SETTABLE && (
        <>
          <p className="quiet">{t`Zaradiť do sady:`}</p>
          {SET_IDS.filter((id) => id !== item.set).map((id) => (
            <button
              key={id}
              disabled={credits < resetPrice(item)}
              onClick={() => game.act((p) => reset(p, item.id, id))}
            >
              {SET[id][0]} <Price value={resetPrice(item)} />
            </button>
          ))}
        </>
      )}
    </details>
  );
}

/** Na telefóne by tlačidlo na vzlietnutie ostalo pod okrajom. */
const reveal = (one: HTMLElement | null) => one?.scrollIntoView({ block: 'nearest' });

function Upgrade({ game, item }: { game: Game; item: Item }) {
  const cost = upgradePrice(item);
  if (item.power >= maxPower(item))
    return <p className="quiet">{t`Lepšie sa už vylepšiť nedá.`}</p>;
  return (
    <button
      disabled={game.pilot.credits < cost}
      onClick={() => game.act((p) => upgrade(p, item.id))}
    >
      {t`Vylepšiť na +${item.power + 1}`}{' '}
      <small>
        {short(mainValue(item))} → {short(mainValue({ ...item, power: item.power + 1 }))}
      </small>{' '}
      <Price value={cost} />
    </button>
  );
}
const Price = ({ value }: { value: number }) => (
  <span className="price">
    <Icon glyph="coin" size={14} /> {short(value)}
  </span>
);

function Gear({ game }: { game: Game }) {
  const { pilot } = game;
  const [id, setId] = useState<number | null>(pilot.gear.front?.id ?? null);
  const slot = SLOTS.find((s) => pilot.gear[s]?.id === id);
  const item = slot ? pilot.gear[slot] : pilot.bag.find((one) => one.id === id);
  const bag = [...pilot.bag].sort(
    (a, b) =>
      SLOTS.indexOf(slotsFor(a)[0]!) - SLOTS.indexOf(slotsFor(b)[0]!) || rating(b) - rating(a),
  );
  const junk = pilot.bag.filter((one) => one.rarity < 4 && !one.locked && !mark(pilot, one));
  const ship = loadout(pilot);
  const need = Math.round(
    demand(pilot.gear, ship.stats.rate + (ship.perks.has('heated') ? PERK.heated : 0)),
  );
  const flow = Math.round(ship.energyRegen);
  const hungry = need > flow;
  const sets = SET_IDS.filter((id) => setTier(setCount(pilot.gear, id)) > 0);
  const paints = PAINTS.filter(
    (one) =>
      one === 'plain' || (one === 'violet' ? enlightened(pilot) : pilot.endless >= PAINT_LEGS[one]),
  );
  return (
    <section className="panel page gear">
      <div className="mounted">
        {SLOTS.map((s) => (
          <div key={s}>
            <Tile
              item={pilot.gear[s]}
              label={t`${SLOT[s]}, prázdne`}
              on={pilot.gear[s]?.id === id}
              {...(pilot.gear[s] && { onClick: () => setId(pilot.gear[s]!.id) })}
            />
            <span>{SLOT[s]}</span>
          </div>
        ))}
      </div>
      <dl className="ship">
        <dt>{t`Trup`}</dt>
        <dd>{short(ship.hull)}</dd>
        <dt>{t`Štít`}</dt>
        <dd>{short(ship.shield)}</dd>
        <dt>{t`Energia`}</dt>
        <dd className={hungry ? 'dn' : 'up'}>{t`vyrobí ${flow}, zbrane minú ${need}`}</dd>
      </dl>
      {sets.length > 0 && (
        <ul className="sets">
          {sets.map((id) => {
            const count = setCount(pilot.gear, id);
            return (
              <li key={id}>
                <b>{t`Sada ${SET[id][0]}, namontované ${count}`}</b>{' '}
                <span className="up">{setTwo(id)}</span>
                {count >= 4 ? (
                  <span className="up">{`, ${SET[id][1]}`}</span>
                ) : (
                  <span className="quiet">{`, ${t`4 kusy: ${SET[id][1]}`}`}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {hungry && (
        <p className="warn">{t`Zbrane chcú viac energie, než generátor vyrobí. Pri dlhej paľbe budú strieľať pomalšie.`}</p>
      )}
      <Relics game={game} />
      {paints.length > 1 && (
        <div className="paints" role="group" aria-label={t`Náter lode`}>
          <span>{t`Náter lode`}</span>
          {paints.map((one) => (
            <button
              key={one}
              aria-pressed={pilot.paint === one}
              onClick={() => game.act((p) => void (p.paint = one))}
            >
              {PAINT[one]}
            </button>
          ))}
        </div>
      )}
      <div className="split">
        <div>
          <div className="row">
            <h3>
              {t`Sklad`} {pilot.bag.length}/{BAG}
            </h3>
            {junk.length > 0 && (
              <button onClick={() => game.act((p) => junk.forEach((one) => sell(p, one.id)))}>
                {t`Predať slabšie (${junk.length})`}{' '}
                <Price value={junk.reduce((sum, one) => sum + sellPrice(one), 0)} />
              </button>
            )}
          </div>
          <div className="tiles">
            {bag.map((one) => (
              <Tile
                key={one.id}
                item={one}
                on={one.id === id}
                mark={mark(pilot, one)}
                onClick={() => setId(one.id)}
              />
            ))}
            {bag.length === 0 && (
              <p className="quiet">{t`Sklad je prázdny. Výbava padá z veliteľov a bossov, alebo sa dá kúpiť.`}</p>
            )}
          </div>
        </div>
        {item && (
          <div>
            <Details
              gear={pilot.gear}
              item={item}
              against={slot ? undefined : pilot.gear[slotFor(pilot, item)]}
            />
            <div className="actions">
              {!slot &&
                slotsFor(item).map((s) => (
                  <button
                    key={s}
                    className="main"
                    onClick={() => game.act((p) => equip(p, item.id, s))}
                  >
                    {slotsFor(item).length === 1
                      ? t`Namontovať`
                      : s === 'left'
                        ? t`Namontovať vľavo`
                        : t`Namontovať vpravo`}
                  </button>
                ))}
              <Upgrade game={game} item={item} />
              <Reforge key={item.id} game={game} item={item} />
              {!slot && (
                <button disabled={item.locked} onClick={() => game.act((p) => sell(p, item.id))}>
                  {t`Predať`} <Price value={sellPrice(item)} />
                </button>
              )}
              <button
                className="lock"
                aria-pressed={Boolean(item.locked)}
                onClick={() => game.act((p) => lock(p, item.id))}
              >
                <Icon glyph="lock" size={15} /> {item.locked ? t`Odomknúť` : t`Zamknúť`}
              </button>
            </div>
            {item.locked && (
              <p className="quiet">{t`Zamknutý kus sa nepredá, ani keď je sklad plný.`}</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Shop({ game }: { game: Game }) {
  const { pilot } = game;
  const [id, setId] = useState<number | null>(pilot.stock[0]?.id ?? null);
  const mounted = SLOTS.some((s) => pilot.gear[s]?.id === id);
  const bought =
    SLOTS.map((s) => pilot.gear[s]).find((one) => one?.id === id) ??
    pilot.bag.find((one) => one.id === id);
  const item = pilot.stock.find((one) => one.id === id);
  const slot = item && slotFor(pilot, item);
  const full = pilot.bag.length >= BAG;
  return (
    <section className="panel page shop">
      <div className="split">
        <div>
          <h3>{t`Tovar`}</h3>
          <ul className="stock">
            {pilot.stock.map((one) => (
              <li key={one.id}>
                <Tile
                  item={one}
                  on={one.id === id}
                  mark={mark(pilot, one)}
                  onClick={() => setId(one.id)}
                />
                <Price value={price(one)} />
              </li>
            ))}
          </ul>
          {pilot.stock.length === 0 && <p>{t`Všetko si vykúpil.`}</p>}
          <p className="quiet">{t`Po každom lete príde nový tovar. Legendárne kusy sa kúpiť nedajú, padajú len z nepriateľov.`}</p>
        </div>
        {!item && bought && (
          <div>
            <Details gear={pilot.gear} item={bought} />
            <p className="done">{mounted ? t`Kúpené a namontované` : t`Kúpené, je v sklade`}</p>
          </div>
        )}
        {item && slot && (
          <div>
            <Details gear={pilot.gear} item={item} against={pilot.gear[slot]} />
            <div className="actions">
              <button
                className="main"
                disabled={pilot.credits < price(item) || full}
                onClick={() => game.act((p) => buy(p, item.id) && equip(p, item.id, slot))}
              >
                {t`Kúpiť a namontovať`} <Price value={price(item)} />
              </button>
              <button
                disabled={pilot.credits < price(item) || full}
                onClick={() => game.act((p) => buy(p, item.id))}
              >{t`Kúpiť do skladu`}</button>
              {pilot.credits < price(item) && (
                <p className="quiet">{t`Chýba ti ${short(price(item) - pilot.credits)} kreditov.`}</p>
              )}
              {full && <p className="quiet">{t`Sklad je plný.`}</p>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Masteries({ game }: { game: Game }) {
  const { pilot } = game;
  const [id, setId] = useState(MASTERIES[0]!.id);
  const one = mastery(id)!;
  const [name, text] = masteryText(one);
  const problem = masteryProblem(pilot.masteries, pilot.level, id);
  const free = pointsAt(pilot.level) - pilot.masteries.length;
  const nextPoint = pilot.level < 3 ? 3 : (Math.floor(pilot.level / 5) + 1) * 5;
  return (
    <section className="panel page masteries">
      <div className="row">
        <h3>
          {free > 0
            ? count(free, t`voľný bod`, t`voľné body`, t`voľných bodov`)
            : t`Žiadny voľný bod`}
        </h3>
        <span className="quiet">
          {nextPoint <= MAX_LEVEL && t`Ďalší bod na úrovni ${nextPoint}.`}{' '}
          {t`Najviac dve vetvy a jedna schopnosť z posledného radu.`}
        </span>
        {pilot.masteries.length > 0 && (
          <button onClick={() => game.act(forget)}>{t`Rozdeliť body znova, zadarmo`}</button>
        )}
      </div>
      <div className="trees">
        {BRANCHES.map((branch) => (
          <div key={branch} className={`tree ${branch}`}>
            <h2>{BRANCH[branch]}</h2>
            {ROW_LEVEL.map((level, r) => (
              <div key={r} className={`line ${pilot.level < level ? 'locked' : ''}`}>
                {MASTERIES.filter((m) => m.branch === branch && m.row === r).map((m) => {
                  const owned = pilot.masteries.includes(m.id);
                  const open = !masteryProblem(pilot.masteries, pilot.level, m.id);
                  return (
                    <button
                      key={m.id}
                      className={`${owned ? 'owned' : open ? 'open' : ''} ${r === 5 ? 'top' : ''}`}
                      aria-pressed={m.id === id}
                      aria-label={masteryText(m)[0]}
                      onClick={() => setId(m.id)}
                      onDoubleClick={() => game.act((p) => learn(p, m.id))}
                    >
                      <Icon glyph={masteryGlyph(m)} size={r === 5 ? 28 : 22} />
                    </button>
                  );
                })}
                {pilot.level < level && <small>{t`úr. ${level}`}</small>}
              </div>
            ))}
          </div>
        ))}
      </div>
      <footer>
        <div>
          <h2>{name}</h2>
          <p>{text}</p>
        </div>
        {problem ? (
          <p className="quiet">
            {problem === 'level'
              ? t`Otvorí sa na úrovni ${ROW_LEVEL[one.row]!}.`
              : PROBLEM[problem]}
          </p>
        ) : (
          <button
            className="main"
            onClick={() => game.act((p) => learn(p, id))}
          >{t`Naučiť sa`}</button>
        )}
      </footer>
    </section>
  );
}
