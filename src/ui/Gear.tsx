import { useEffect, useState, type ReactNode } from 'react';
import {
  SETTABLE,
  SLOTS,
  mainValue,
  maxPower,
  price,
  rating,
  reforgePrice,
  resetPrice,
  sellPrice,
  setCount,
  setTier,
  spec,
  upgradePrice,
  type Item,
  type Slot,
} from '@/game/items';
import {
  BAG,
  buy,
  demand,
  enlightened,
  equip,
  loadout,
  lock,
  reforge,
  reset,
  sell,
  upgrade,
  type Pilot,
} from '@/game/pilot';
import { PAINTS, PAINT_LEGS } from '@/game/endless';
import { PERK, SET_IDS } from '@/game/stats';
import { fits, mark, slotFor, useNarrow } from './fit';
import type { Game } from './game';
import { Icon, RELIC_GLYPH, type Glyph } from './icons';
import { Picture } from './Picture';
import { Details } from './Item';
import { t } from './lang';
import { Relics } from './Relics';
import {
  KIND,
  PAINT,
  RARITY,
  RELIC_TEXT,
  SET,
  SLOT,
  STAT,
  itemName,
  percent,
  plus,
  short,
} from './texts';

const Price = ({ value, short: missing }: { value: number; short?: boolean }) => (
  <span className={`price ${missing ? 'dn' : ''}`}>
    <Icon glyph="coin" size={14} /> {short(value)}
  </span>
);

/** Riadok s ikonou, menom a údajom na konci; miesto na lodi aj kus v zozname. */
function Line({
  item,
  glyph,
  name,
  note,
  on,
  onClick,
  children,
}: {
  item?: Item | undefined;
  glyph?: Glyph | undefined;
  name: string;
  note: string;
  on: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      className={`item ${item ? `r${item.rarity}` : ''} ${item?.set ? 'set' : ''}`}
      aria-pressed={on}
      onClick={(event) => {
        const row = event.currentTarget.parentElement;
        onClick();
        requestAnimationFrame(() => row?.scrollIntoView({ block: 'nearest' }));
      }}
    >
      <i>
        {item ? <Picture item={item} size={40} /> : glyph ? <Icon glyph={glyph} size={24} /> : '+'}
      </i>
      <span>
        <b>
          {name}
          {item && item.power > 0 && ` +${item.power}`}
        </b>
        <small>
          {note}
          {item?.locked && (
            <>
              {' '}
              <Icon glyph="lock" size={12} />
            </>
          )}
        </small>
      </span>
      {children}
    </button>
  );
}

/** O koľko je kus silnejší než namontovaný. Zelená je jasné zlepšenie, ◆ silný kus, ktorý sa hrá inak. */
function Worth({ pilot, item, slot }: { pilot: Pilot; item: Item; slot: Slot }) {
  const now = pilot.gear[slot];
  const tip = mark(pilot, item, slot);
  const diff = now ? Math.round((rating(item) / rating(now) - 1) * 100) : 0;
  return (
    <em className={tip === 'better' ? 'up' : ''}>
      {tip === 'better' ? '▲ ' : tip === 'other' ? '◆ ' : ''}
      {!now ? t`voľné miesto` : diff ? `${diff > 0 ? '+' : '−'}${percent(Math.abs(diff))}` : '='}
    </em>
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
      <Price value={cost} short={game.pilot.credits < cost} />
    </button>
  );
}

/** Celá loď; s vybraným kusom ukáže, čo by sa po namontovaní zmenilo. */
function Ship({ pilot, slot, item }: { pilot: Pilot; slot?: Slot; item?: Item | undefined }) {
  const measure = (gear: Pilot['gear']) => {
    const ship = loadout({ ...pilot, gear });
    const rate = ship.stats.rate + (ship.perks.has('heated') ? PERK.heated : 0);
    return {
      hull: ship.hull,
      shield: ship.shield,
      flow: Math.round(ship.energyRegen),
      need: Math.round(demand(gear, rate)),
    };
  };
  const now = measure(pilot.gear);
  const next = slot && item ? measure({ ...pilot.gear, [slot]: item }) : now;
  const row = (label: string, before: number, after: number, less = false) => (
    <>
      <dt>{label}</dt>
      <dd>
        {short(before)}
        {short(before) !== short(after) && (
          <span className={after > before !== less ? 'up' : 'dn'}> → {short(after)}</span>
        )}
      </dd>
    </>
  );
  const sets = SET_IDS.filter((id) => setTier(setCount(pilot.gear, id)) > 0);
  return (
    <div className="ship">
      <dl>
        {row(t`Trup`, now.hull, next.hull)}
        {row(t`Štít`, now.shield, next.shield)}
        {row(t`Výroba energie`, now.flow, next.flow)}
        {row(t`Spotreba zbraní`, now.need, next.need, true)}
        {sets.map((id) => (
          <div key={id}>
            <dt>{t`Sada ${SET[id][0]}`}</dt>
            <dd className="up">{Math.min(4, setCount(pilot.gear, id))}/4</dd>
          </div>
        ))}
      </dl>
      {next.need > next.flow && (
        <p className="warn">{t`Málo energie: pri dlhej paľbe budú zbrane strieľať pomalšie.`}</p>
      )}
    </div>
  );
}

export function Gear({ game }: { game: Game }) {
  const { pilot } = game;
  const narrow = useNarrow();
  const [view, setView] = useState<Slot | 'relic' | 'paint'>('front');
  const [id, setId] = useState<number | null>(null);
  const slot = view === 'relic' || view === 'paint' ? undefined : view;
  const now = slot && pilot.gear[slot];
  const spare = slot
    ? pilot.bag.filter((one) => fits(one, slot)).sort((a, b) => rating(b) - rating(a))
    : [];
  const list = now ? [now, ...spare] : spare;
  const item = list.find((one) => one.id === id) ?? (narrow ? undefined : list[0]);
  const other = item !== now ? item : undefined;
  useEffect(() => game.tryOn(slot, other), [game, slot, other]);
  useEffect(() => () => game.tryOn(), [game]);

  const junk = pilot.bag.filter((one) => one.rarity < 4 && !one.locked && !mark(pilot, one));
  const paints = PAINTS.filter(
    (one) =>
      one === 'plain' || (one === 'violet' ? enlightened(pilot) : pilot.endless >= PAINT_LEGS[one]),
  );
  const open = (next: typeof view) => {
    setView(next);
    setId(null);
    game.sound.click();
  };

  const card = item && slot && (
    <div className="card">
      <Details gear={pilot.gear} item={item} against={other && now} />
      <div className="actions">
        {other && (
          <button className="main" onClick={() => game.act((p) => equip(p, item.id, slot))}>
            {t`Namontovať`}
          </button>
        )}
        <Upgrade game={game} item={item} />
        <Reforge key={item.id} game={game} item={item} />
        <div className="pair">
          {other && (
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
    </div>
  );
  return (
    <section className="panel page gear">
      <div className="slots">
        <ul>
          {SLOTS.map((s) => {
            const one = pilot.gear[s];
            const better = pilot.bag.filter(
              (it) => fits(it, s) && slotFor(pilot, it) === s && mark(pilot, it) === 'better',
            ).length;
            return (
              <li key={s}>
                <Line
                  item={one}
                  name={one ? itemName(one) : t`prázdne`}
                  note={SLOT[s]}
                  on={view === s}
                  onClick={() => open(s)}
                >
                  {better > 0 && <sup aria-label={t`lepšie v sklade: ${better}`}>{better}</sup>}
                </Line>
              </li>
            );
          })}
          <li>
            <Line
              glyph={pilot.relic ? RELIC_GLYPH[pilot.relic] : undefined}
              name={pilot.relic ? RELIC_TEXT[pilot.relic][0] : t`žiadny`}
              note={t`Relikt`}
              on={view === 'relic'}
              onClick={() => open('relic')}
            />
          </li>
          {paints.length > 1 && (
            <li>
              <Line
                glyph="ship"
                name={PAINT[pilot.paint]}
                note={t`Náter lode`}
                on={view === 'paint'}
                onClick={() => open('paint')}
              />
            </li>
          )}
        </ul>
        <Ship pilot={pilot} {...(slot && { slot })} item={other} />
      </div>
      {slot ? (
        <>
          <div className="stock">
            <h3>{SLOT[slot]}</h3>
            <ul>
              {list.map((one) => (
                <li key={one.id}>
                  <Line
                    item={one}
                    name={itemName(one)}
                    note={`${RARITY[one.rarity]} · ${t`úroveň ${one.level}`}`}
                    on={one === item}
                    onClick={() => setId(narrow && one === item ? null : one.id)}
                  >
                    {one === now ? (
                      <em>{t`na lodi`}</em>
                    ) : (
                      <Worth pilot={pilot} item={one} slot={slot} />
                    )}
                  </Line>
                  {narrow && one === item && card}
                </li>
              ))}
            </ul>
            {spare.length === 0 && (
              <p className="quiet">{t`V sklade na toto miesto nič nemáš. Výbava padá z veliteľov a bossov, alebo sa dá kúpiť.`}</p>
            )}
            <div className="bag">
              <span className="quiet">{t`Sklad ${pilot.bag.length}/${BAG}`}</span>
              {junk.length > 0 && (
                <button onClick={() => game.act((p) => junk.forEach((one) => sell(p, one.id)))}>
                  {t`Predať slabšie (${junk.length})`}{' '}
                  <Price value={junk.reduce((sum, one) => sum + sellPrice(one), 0)} />
                </button>
              )}
            </div>
          </div>
          {!narrow && card}
        </>
      ) : (
        <div className="wide">
          <h3>{view === 'relic' ? t`Relikt` : t`Náter lode`}</h3>
          {view === 'relic' ? (
            <Relics game={game} />
          ) : (
            <div className="paints" role="group" aria-label={t`Náter lode`}>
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
        </div>
      )}
    </section>
  );
}

export function Shop({ game }: { game: Game }) {
  const { pilot } = game;
  const narrow = useNarrow();
  const [id, setId] = useState<number | null>(narrow ? null : (pilot.stock[0]?.id ?? null));
  const mounted = SLOTS.map((s) => pilot.gear[s]).find((one) => one?.id === id);
  const bought = mounted ?? pilot.bag.find((one) => one.id === id);
  const item = pilot.stock.find((one) => one.id === id);
  const slot = item && slotFor(pilot, item);
  const full = pilot.bag.length >= BAG;
  useEffect(() => game.tryOn(slot, item), [game, slot, item]);
  useEffect(() => () => game.tryOn(), [game]);
  const card = item && slot && (
    <div className="card">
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
      <Ship pilot={pilot} slot={slot} item={item} />
    </div>
  );
  const receipt = !item && bought && (
    <div className="card">
      <p className="done">{mounted ? t`Kúpené a namontované` : t`Kúpené, je v sklade`}</p>
      <Details gear={pilot.gear} item={bought} />
    </div>
  );
  return (
    <section className="panel page shop">
      <div className="stock">
        {narrow && receipt}
        <ul>
          {pilot.stock.map((one) => (
            <li key={one.id}>
              <Line
                item={one}
                name={itemName(one)}
                note={`${KIND[spec(one.base).kind]} · ${RARITY[one.rarity]} · ${one.level}`}
                on={one === item}
                onClick={() => setId(narrow && one === item ? null : one.id)}
              >
                <span className="deal">
                  <Price value={price(one)} short={pilot.credits < price(one)} />
                  <Worth pilot={pilot} item={one} slot={slotFor(pilot, one)} />
                </span>
              </Line>
              {narrow && one === item && card}
            </li>
          ))}
        </ul>
        {pilot.stock.length === 0 && <p>{t`Všetko si vykúpil.`}</p>}
        <p className="quiet">{t`Po každom lete príde nový tovar. Legendárne kusy sa kúpiť nedajú, padajú len z nepriateľov.`}</p>
      </div>
      {!narrow && (card || receipt)}
    </section>
  );
}
