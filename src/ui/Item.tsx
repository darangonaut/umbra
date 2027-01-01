import type { MouseEvent } from 'react';
import {
  MYTHIC,
  type advice,
  outgrow,
  bareRating,
  rating,
  setCount,
  type Item,
  type Slot,
} from '@/game/items';
import type { SetId } from '@/game/stats';
import { t } from './lang';
import { Icon } from './icons';
import { Picture } from './Picture';
import {
  BASE,
  HANDLING,
  KIND,
  RARITY,
  SET,
  SPECIAL,
  STAT,
  itemName,
  numbers,
  percent,
  plus,
  setTwo,
  short,
} from './texts';
import { spec } from '@/game/items';

export function Tile({
  item,
  on,
  picked,
  onClick,
  mark,
  label,
}: {
  item: Item | undefined;
  on?: boolean;
  /** Označený na predaj; mimo označovania chýba. */
  picked?: boolean | undefined;
  onClick?: (event: MouseEvent) => void;
  mark?: ReturnType<typeof advice>;
  label?: string;
}) {
  return (
    <button
      className={`tile ${item ? `r${item.rarity}${item.set ? ' set' : ''}` : 'empty'} ${on ? 'on' : ''} ${picked ? 'picked' : ''}`}
      aria-pressed={picked}
      onClick={onClick}
      disabled={!onClick}
      aria-label={
        item
          ? `${itemName(item)}, ${RARITY[item.rarity]}, ${t`úroveň ${item.level}`}${item.locked ? `, ${t`zamknuté`}` : ''}`
          : label
      }
    >
      {item ? (
        <>
          <Picture item={item} size={50} />
          <small>{item.level}</small>
          {item.power > 0 && <sup>+{item.power}</sup>}
          {item.locked && (
            <i>
              <Icon glyph="lock" size={13} />
            </i>
          )}
          {mark === 'better' && <mark aria-label={t`lepšie než namontované`}>▲</mark>}
          {mark === 'other' && (
            <mark className="other" aria-label={t`silné, ale iné než namontované`}>
              ◆
            </mark>
          )}
          {mark === 'grows' && (
            <mark className="grows" aria-label={t`po vylepšení prekoná namontované`}>
              ∞
            </mark>
          )}
          {mark === 'base' && <mark aria-label={t`bez vylepšení lepšie než namontované`}>△</mark>}
        </>
      ) : (
        <span>+</span>
      )}
    </button>
  );
}

/** Rozpis kusu; `against` je namontovaný kus na porovnanie. */
export function Details({
  item,
  against,
  gear,
}: {
  item: Item;
  against?: Item | undefined;
  gear: Partial<Record<Slot, Item>>;
}) {
  const compare =
    against && against.id !== item.id && spec(against.base).kind === spec(item.base).kind
      ? against
      : null;
  const handling = HANDLING[item.base];
  const ahead = compare && outgrow(compare, item);
  const others = compare && new Map(numbers(compare));
  /** Vlastnosti, o ktoré hráč výmenou príde. */
  const lost = compare?.affixes.filter((a) => !item.affixes.some((b) => b.stat === a.stat)) ?? [];
  return (
    <div className={`details r${item.rarity}`}>
      <header>
        <Picture item={item} size={76} />
        <div>
          <h3>
            {itemName(item)}
            {item.power > 0 && ` +${item.power}`}
          </h3>
          <p className="kind">
            {RARITY[item.rarity]} · {KIND[spec(item.base).kind].toLowerCase()} ·{' '}
            {t`úroveň ${item.level}`}
          </p>
        </div>
      </header>
      <p>{BASE[item.base][1]}</p>
      {compare && <p className="quiet">{t`Porovnanie s: ${itemName(compare)}`}</p>}
      <table>
        <tbody>
          <tr>
            <th>{t`Skóre kusu`}</th>
            <td>{short(rating(item))}</td>
            <Change now={rating(item)} old={compare && rating(compare)} />
          </tr>
          {compare && (item.power > 0 || compare.power > 0) && (
            <tr>
              <th>{t`Skóre bez vylepšení`}</th>
              <td>{short(bareRating(item))}</td>
              <Change now={bareRating(item)} old={bareRating(compare)} />
            </tr>
          )}
          {numbers(item).map(([label, value]) => (
            <tr key={label}>
              <th>{label}</th>
              <td>{short(value)}</td>
              <Change
                now={value}
                old={others?.get(label) ?? null}
                less={label === t`Odber energie`}
              />
            </tr>
          ))}
          {handling && (
            <>
              <tr>
                <th>{t`Mieri`}</th>
                <td colSpan={2}>{handling[0]}</td>
              </tr>
              <tr>
                <th>{t`Zásah`}</th>
                <td colSpan={2}>{handling[1]}</td>
              </tr>
            </>
          )}
        </tbody>
      </table>
      {item.affixes.length > 0 && (
        <ul>
          {item.affixes.map((a) => (
            <li key={a.stat}>
              {plus(a.value)} {STAT[a.stat]}
            </li>
          ))}
        </ul>
      )}
      {compare && (lost.length > 0 || (compare.special && compare.special !== item.special)) && (
        <p className="lost">
          {t`Prídeš o:`}{' '}
          {[
            ...lost.map((a) => `${plus(a.value)} ${STAT[a.stat]}`),
            ...(compare.special && compare.special !== item.special
              ? [SPECIAL[compare.special][0]]
              : []),
          ].join(', ')}
        </p>
      )}
      {item.set && <SetLines set={item.set} count={setCount(gear, item.set)} />}
      {item.rarity === MYTHIC && (
        <p className="grows">
          {t`Mýtický kus sa dá vylepšovať bez konca.`}{' '}
          {ahead &&
            t`Od +${ahead.power} je lepší než namontovaný, vylepšenia vyjdú na ${short(ahead.cost)} kreditov.`}
        </p>
      )}
      {item.special && <p className="special">{SPECIAL[item.special][1]}</p>}
    </div>
  );
}
/** Bonusy sady; čo práve platí, je zelené. */
function SetLines({ set, count }: { set: SetId; count: number }) {
  return (
    <p className="set">
      <b>{t`Sada ${SET[set][0]}, namontované ${count}`}</b>
      <span className={count >= 2 ? 'up' : ''}>{t`2 kusy: ${setTwo(set)}`}</span>
      <span className={count >= 4 ? 'up' : ''}>{t`4 kusy: ${SET[set][1]}`}</span>
    </p>
  );
}
function Change({ now, old, less }: { now: number; old: number | null; less?: boolean }) {
  const diff = old ? Math.round((now / old - 1) * 100) : 0;
  if (!diff) return <td />;
  return (
    <td className={diff > 0 !== Boolean(less) ? 'up' : 'dn'}>
      {diff > 0 ? '+' : '−'}
      {percent(Math.abs(diff))}
    </td>
  );
}
