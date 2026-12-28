import { rating, type Item } from '@/game/items';
import { t } from './lang';
import { Icon, baseGlyph } from './icons';
import {
  BASE,
  KIND,
  RARITY,
  SPECIAL,
  STAT,
  itemName,
  numbers,
  percent,
  plus,
  short,
} from './texts';
import { spec } from '@/game/items';

export function Tile({
  item,
  on,
  onClick,
  mark,
  label,
}: {
  item: Item | undefined;
  on?: boolean;
  onClick?: () => void;
  mark?: 'better' | 'other' | null;
  label?: string;
}) {
  return (
    <button
      className={`tile ${item ? `r${item.rarity}` : 'empty'} ${on ? 'on' : ''}`}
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
          <Icon glyph={baseGlyph(item.base)} size={28} />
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
        </>
      ) : (
        <span>+</span>
      )}
    </button>
  );
}

/** Rozpis kusu; `against` je namontovaný kus na porovnanie. */
export function Details({ item, against }: { item: Item; against?: Item | undefined }) {
  const compare =
    against && against.id !== item.id && spec(against.base).kind === spec(item.base).kind
      ? against
      : null;
  const others = compare && new Map(numbers(compare));
  return (
    <div className={`details r${item.rarity}`}>
      <h3>
        {itemName(item)}
        {item.power > 0 && ` +${item.power}`}
      </h3>
      <p className="kind">
        {RARITY[item.rarity]} · {KIND[spec(item.base).kind].toLowerCase()} ·{' '}
        {t`úroveň ${item.level}`}
      </p>
      <p>{BASE[item.base][1]}</p>
      <table>
        <tbody>
          <tr>
            <th>{t`Celková sila`}</th>
            <td>{short(rating(item))}</td>
            <Change now={rating(item)} old={compare && rating(compare)} />
          </tr>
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
      {item.special && <p className="special">{SPECIAL[item.special][1]}</p>}
    </div>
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
