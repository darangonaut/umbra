import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { SLOTS, kindOf, price, rating, sellPrice, type Item, type Slot } from '@/game/items';
import { BAG, buy, enlightened, equip, fits, junk, lock, mark, sell, slotFor } from '@/game/pilot';
import { PAINTS, PAINT_LEGS } from '@/game/endless';
import { shipPortrait } from '@/world/portrait';
import { useSheet } from './fit';
import type { Game } from './game';
import { Price, Reforge, Ship, Upgrade } from './Gear';
import { Icon } from './icons';
import { Details, Tile } from './Item';
import { t } from './lang';
import { Picture, RelicPicture } from './Picture';
import { Relics } from './Relics';
import { PAINT, RELIC_TEXT, SLOT, itemName, short } from './texts';

type View = Slot | 'relic';

/** Miesto na lodi. `area` je poloha v mriežke okolo nej. */
function Socket({
  area,
  item,
  picture,
  name,
  note,
  on,
  better = 0,
  onClick,
}: {
  area: View;
  item?: Item | undefined;
  picture?: ReactNode;
  name: string;
  note: string;
  on: boolean;
  better?: number;
  onClick: () => void;
}) {
  return (
    <button
      className={`socket ${item ? `r${item.rarity}` : ''} ${item?.set ? 'set' : ''}`}
      style={{ gridArea: area }}
      data-slot={area}
      aria-pressed={on}
      aria-label={`${name}${better ? `, ${t`lepšie v sklade: ${better}`}` : ''}, ${note}`}
      onClick={onClick}
    >
      <i>{item ? <Picture item={item} size={60} /> : (picture ?? '+')}</i>
      <small>{note}</small>
      <b>{name}</b>
      {better > 0 && <sup>{better}</sup>}
    </button>
  );
}

/** Loď s miestami okolo, celý sklad a karta vybraného kusu; v obchode je nad skladom tovar. */
export function Loadout({ game, shop = false }: { game: Game; shop?: boolean }) {
  const { pilot } = game;
  const sheet = useSheet();
  const [view, setView] = useState<View>(() =>
    shop && pilot.stock[0] ? slotFor(pilot, pilot.stock[0]) : 'front',
  );
  const [id, setId] = useState<number | null>(shop ? (pilot.stock[0]?.id ?? null) : null);
  /** Kus kúpený naposledy, kým ho má hráč vybraný. */
  const [bought, setBought] = useState<number | null>(null);
  /** Po kliknutí na miesto stlmí v sklade kusy, ktoré doň nepatria. */
  const [only, setOnly] = useState(false);
  const [open, setOpen] = useState(false);
  /** Kusy označené na hromadný predaj; `null`, kým sa neoznačuje. */
  const [picked, setPicked] = useState<number[] | null>(null);
  /** Od tohto kusu označí Shift celý rad. */
  const [anchor, setAnchor] = useState<number | null>(null);
  /** Druhé potvrdenie, keď sú medzi označenými legendárne alebo mýtické. */
  const [sure, setSure] = useState(false);
  useEffect(() => {
    game.park(true);
    return () => game.park(false);
  }, [game]);

  const order = (one: Item) => SLOTS.findIndex((slot) => fits(one, slot));
  const bag = [...pilot.bag].sort((a, b) => order(a) - order(b) || rating(b) - rating(a));
  const slot = view === 'relic' ? undefined : view;
  const now = slot && pilot.gear[slot];
  const goods = shop ? pilot.stock : [];
  const spare = slot ? [...goods, ...bag].filter((one) => fits(one, slot)) : [];
  const item = spare.find((one) => one.id === id) ?? now ?? spare[0];
  const other = item !== now ? item : undefined;
  const offer = item && goods.includes(item) ? item : undefined;
  const full = pilot.bag.length >= BAG;
  const shown = slot && other ? { ...pilot.gear, [slot]: other } : pilot.gear;
  const ship = shipPortrait(shown, pilot.paint);

  const weaker = junk(pilot);
  const chosen = bag.filter((one) => picked?.includes(one.id) && !one.locked);
  const precious = chosen.filter((one) => one.rarity >= 4).length;
  const collect = (ids: number[] | null) => {
    setPicked(ids);
    setSure(false);
  };
  const paints = PAINTS.filter(
    (one) =>
      one === 'plain' || (one === 'violet' ? enlightened(pilot) : pilot.endless >= PAINT_LEGS[one]),
  );
  const choose = (next: View) => {
    setView(next);
    setId(null);
    setOnly(true);
    setOpen(true);
    game.sound.click();
  };
  const pick = (one: Item) => {
    // Pri module ostáva strana, ktorú si hráč vybral.
    if (!slot || !fits(one, slot)) {
      setView(slotFor(pilot, one));
      setOnly(false);
    }
    setId(one.id);
    setOpen(true);
    game.sound.click();
  };
  /** Klik na kus v sklade: so Shiftom pridá celý rad, s Ctrl alebo ⌘ a počas označovania jeden kus. */
  const press = (one: Item, event: MouseEvent) => {
    setAnchor(one.id);
    const range = event.shiftKey;
    if (!picked && !range && !event.ctrlKey && !event.metaKey) return pick(one);
    const now = picked ?? [];
    if (range) {
      const to = bag.indexOf(one);
      const from = bag.findIndex((it) => it.id === anchor);
      const [a, b] = from < 0 ? [to, to] : [Math.min(from, to), Math.max(from, to)];
      collect([
        ...new Set([
          ...now,
          ...bag
            .slice(a, b + 1)
            .filter((it) => !it.locked)
            .map((it) => it.id),
        ]),
      ]);
    } else if (one.locked) collect(now);
    else collect(now.includes(one.id) ? now.filter((it) => it !== one.id) : [...now, one.id]);
    game.sound.click();
  };
  /** Dvojklik sa nepočíta, inak by rovno potvrdil aj druhú otázku. */
  const sellChosen = () => {
    if (precious && !sure) return setSure(true);
    if (game.act((p) => chosen.forEach((one) => sell(p, one.id)))) collect(null);
  };
  const socket = (s: Slot) => {
    const one = pilot.gear[s];
    return (
      <Socket
        key={s}
        area={s}
        item={one}
        name={one ? `${itemName(one)}${one.power > 0 ? ` +${one.power}` : ''}` : t`prázdne`}
        note={SLOT[s]}
        on={view === s}
        better={
          pilot.bag.filter(
            (it) => fits(it, s) && slotFor(pilot, it) === s && mark(pilot, it) === 'better',
          ).length
        }
        onClick={() => choose(s)}
      />
    );
  };

  const card = (
    <div className="card">
      {sheet && (
        <button className="close" aria-label={t`Zavrieť`} onClick={() => setOpen(false)}>
          ×
        </button>
      )}
      {slot && item && (
        <>
          {item.id === bought && (
            <p className="done">{other ? t`Kúpené, je v sklade` : t`Kúpené a namontované`}</p>
          )}
          <Details gear={pilot.gear} item={item} against={other && now} />
          <div className="actions">
            {other && kindOf(slot) === 'module' && (
              <div className="pair sides" role="group" aria-label={t`Kam namontovať`}>
                {(['left', 'right'] as const).map((side) => (
                  <button
                    key={side}
                    aria-pressed={slot === side}
                    onClick={() => {
                      setView(side);
                      setId(item.id);
                    }}
                  >
                    {SLOT[side]}
                  </button>
                ))}
              </div>
            )}
            {other && !offer && (
              <button className="main" onClick={() => game.act((p) => equip(p, item.id, slot))}>
                {t`Namontovať`}
              </button>
            )}
            {offer && slot ? (
              <>
                <button
                  className="main"
                  disabled={pilot.credits < price(offer) || full}
                  onClick={() => {
                    setBought(offer.id);
                    game.act((p) => buy(p, offer.id) && equip(p, offer.id, slot));
                  }}
                >
                  {t`Kúpiť a namontovať`} <Price value={price(offer)} />
                </button>
                <button
                  disabled={pilot.credits < price(offer) || full}
                  onClick={() => {
                    setBought(offer.id);
                    game.act((p) => buy(p, offer.id));
                  }}
                >{t`Kúpiť do skladu`}</button>
                {pilot.credits < price(offer) && (
                  <p className="quiet">{t`Chýba ti ${short(price(offer) - pilot.credits)} kreditov.`}</p>
                )}
                {full && <p className="quiet">{t`Sklad je plný.`}</p>}
              </>
            ) : (
              <>
                <Upgrade game={game} item={item} />
                <Reforge key={item.id} game={game} item={item} />
                <div className="pair">
                  {other && (
                    <button
                      disabled={item.locked}
                      onClick={() => game.act((p) => sell(p, item.id))}
                    >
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
              </>
            )}
          </div>
        </>
      )}
      {slot && !item && (
        <>
          <h3>{SLOT[slot]}</h3>
          <p className="quiet">{t`V sklade na toto miesto nič nemáš. Výbava padá z veliteľov a bossov, alebo sa dá kúpiť.`}</p>
        </>
      )}
      {view === 'relic' && (
        <>
          <h3>{t`Relikt`}</h3>
          <Relics game={game} />
        </>
      )}
      {view === 'hull' && paints.length > 1 && (
        <>
          <h3>{t`Náter lode`}</h3>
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
        </>
      )}
      {sheet && <Ship pilot={pilot} {...(slot && { slot })} item={other} />}
    </div>
  );
  return (
    <section className={`panel page gear ${shop ? 'trade' : ''}`}>
      <div className="doll">
        <div className="mount">
          {ship && <img className="hull" src={ship} alt="" draggable={false} />}
          {SLOTS.map(socket)}
          <Socket
            area="relic"
            picture={pilot.relic && <RelicPicture id={pilot.relic} size={60} />}
            name={pilot.relic ? RELIC_TEXT[pilot.relic][0] : t`žiadny`}
            note={t`Relikt`}
            on={view === 'relic'}
            onClick={() => choose('relic')}
          />
        </div>
        <Ship pilot={pilot} {...(slot && { slot })} item={other} />
      </div>
      <div className="stock">
        {shop && (
          <>
            <h3>{t`Tovar`}</h3>
            {goods.length === 0 && <p>{t`Všetko si vykúpil.`}</p>}
            <ul className="goods">
              {goods.map((one) => (
                <li key={one.id} className={only && slot && !fits(one, slot) ? 'dim' : ''}>
                  <Tile
                    item={one}
                    on={one === item}
                    mark={mark(pilot, one)}
                    onClick={() => pick(one)}
                  />
                  <Price value={price(one)} short={pilot.credits < price(one)} />
                </li>
              ))}
            </ul>
            <p className="quiet hint">{t`Po každom lete príde nový tovar. Legendárne kusy sa kúpiť nedajú, padajú len z nepriateľov.`}</p>
          </>
        )}
        <div className="bag">
          {!picked && <h3>{t`Sklad ${pilot.bag.length}/${BAG}`}</h3>}
          {!picked && weaker.length > 0 && (
            <button onClick={() => game.act((p) => weaker.forEach((one) => sell(p, one.id)))}>
              {t`Predať slabšie (${weaker.length})`}{' '}
              <Price value={weaker.reduce((sum, one) => sum + sellPrice(one), 0)} />
            </button>
          )}
          {/* Na mieste Zrušiť smie byť len Označiť, dvojité ťuknutie by inak predávalo. */}
          {picked ? (
            <>
              {chosen.length > 0 ? (
                <button className="main" onClick={(event) => event.detail < 2 && sellChosen()}>
                  {sure ? t`Naozaj? Vzácnych: ${precious}` : t`Predať (${chosen.length})`}{' '}
                  <Price value={chosen.reduce((sum, one) => sum + sellPrice(one), 0)} />
                </button>
              ) : (
                <span className="quiet">
                  {sheet ? t`Ťukni na kusy` : t`Klikni na kusy, Shift označí celý rad`}
                </span>
              )}
              <button onClick={() => collect(null)}>{t`Zrušiť`}</button>
            </>
          ) : (
            bag.length > 0 && (
              <button
                onClick={() => {
                  collect([]);
                  setAnchor(null);
                  setOpen(false);
                }}
              >{t`Označiť`}</button>
            )
          )}
        </div>
        <ul className="hold">
          {bag.map((one) => (
            <li
              key={one.id}
              className={only && slot && !fits(one, slot) ? 'dim' : ''}
              onDoubleClick={(event) => {
                if (picked || event.shiftKey || event.ctrlKey || event.metaKey) return;
                const to = slot && fits(one, slot) ? slot : slotFor(pilot, one);
                game.act((p) => equip(p, one.id, to));
              }}
            >
              <Tile
                item={one}
                on={!picked && one === item}
                picked={picked ? chosen.includes(one) : undefined}
                mark={mark(pilot, one)}
                onClick={(event) => press(one, event)}
              />
            </li>
          ))}
          {Array.from({ length: Math.max(0, BAG - bag.length) }, (_, i) => (
            <li key={`e${i}`} className="free" />
          ))}
        </ul>
      </div>
      {(!sheet || open) && card}
    </section>
  );
}
