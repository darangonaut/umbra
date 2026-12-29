import {
  BEYOND,
  SETTABLE,
  mainValue,
  maxPower,
  reforgePrice,
  resetPrice,
  setCount,
  setTier,
  upgradePrice,
  type Item,
  type Slot,
} from '@/game/items';
import { demand, loadout, reforge, reset, upgrade, type Pilot } from '@/game/pilot';
import { PERK, SET_IDS } from '@/game/stats';
import type { Game } from './game';
import { Icon } from './icons';
import { t } from './lang';
import { SET, STAT, plus, short } from './texts';

export const Price = ({ value, short: missing }: { value: number; short?: boolean }) => (
  <span className={`price ${missing ? 'dn' : ''}`}>
    <Icon glyph="coin" size={14} /> {short(value)}
  </span>
);

/** Zmena kusu za kredity: vlastnosť naslepo, sada podľa výberu. */
export function Reforge({ game, item }: { game: Game; item: Item }) {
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

export function Upgrade({ game, item }: { game: Game; item: Item }) {
  const cost = upgradePrice(item);
  if (item.power >= maxPower(item))
    return <p className="quiet">{t`Lepšie sa už vylepšiť nedá.`}</p>;
  return (
    <>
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
      {item.power >= BEYOND.from && (
        <p className="quiet">{t`Od +${BEYOND.from} pridá každý stupeň menej a zdražie. Končiť nemusíš.`}</p>
      )}
    </>
  );
}

/** Celá loď; s vybraným kusom ukáže, čo by sa po namontovaní zmenilo. */
export function Ship({
  pilot,
  slot,
  item,
}: {
  pilot: Pilot;
  slot?: Slot;
  item?: Item | undefined;
}) {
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
