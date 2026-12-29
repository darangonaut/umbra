import { LEGEND, MYTHIC_FROM, PAINT_LEGS, SURE, mythicChance, type ModId } from '@/game/endless';
import { pointsAt } from '@/game/masteries';
import { t } from './lang';
import type { Game } from './game';
import { Tile } from './Item';
import { relicTier } from '@/game/relics';
import { MOD_TEXT, PAINT, RELIC_TEXT, count, itemName, percent, short } from './texts';
import { RelicPicture } from './Picture';

const legs = (n: number) => count(n, t`úsek`, t`úseky`, t`úsekov`);

/** Zoznam úprav, ktoré práve platia; rovnaké sa spočítajú. */
export function Mods({ mods }: { mods: ModId[] }) {
  return (
    <p className="quiet">
      {[...new Set(mods)]
        .map((id) => {
          const times = mods.filter((one) => one === id).length;
          return MOD_TEXT[id].name + (times > 1 ? ` ×${times}` : '');
        })
        .join(', ')}
    </p>
  );
}

/** Míľniky, ktoré ešte len prídu. */
export function Milestones({ best }: { best: number }) {
  const ahead: [number, string][] = [
    [LEGEND, t`legendárny kus`],
    [SURE, t`mýtický kus`],
    ...Object.entries(PAINT_LEGS).map(([id, at]): [number, string] => [
      at,
      t`${PAINT[id as keyof typeof PAINT].toLowerCase()} náter`,
    ]),
  ];
  const list = ahead.filter(([at]) => at > best).sort((a, b) => a[0] - b[0]);
  if (!list.length) return null;
  return (
    <p className="boon">
      <span>{t`Odmeny za úseky: ${list.map(([at, what]) => `${at} – ${what}`).join(', ')}.`}</span>
    </p>
  );
}

/** Medzi úsekmi. Žiadne tlačidlo nemá vopred zameranie: medzerník z boja by ho omylom stlačil. */
export function ChoiceScreen({ game }: { game: Game }) {
  const run = game.run!;
  return (
    <div className="cover">
      <div className="panel box choice" role="dialog" aria-label={t`Výber úpravy`}>
        <h2>{t`Úsek ${run.legs} prejdený`}</h2>
        <p className="quiet">
          {t`Trup ${percent(Math.round(run.hull * 100))}, novy ${run.bombs ?? 0}. Úprava platí do konca letu.`}
        </p>
        {run.trophy && (
          <p className="warn newrelic">
            <RelicPicture id={run.trophy} size={56} />
            {t`Relikt ${RELIC_TEXT[run.trophy][0]} zosilnel na stupeň ${relicTier(game.pilot, run.trophy)}.`}
          </p>
        )}
        {run.mythic && (
          <p className="mythic r5">
            <Tile item={run.mythic} /> {t`Mýtický nález: ${itemName(run.mythic)}`}
          </p>
        )}
        <p className="boon">
          <span>
            {run.legs + 1 < MYTHIC_FROM
              ? t`Od ${MYTHIC_FROM}. úseku môžeš získať mýtický kus.`
              : t`Šanca na mýtický kus za ďalší úsek: ${percent(Math.round(mythicChance(run.legs + 1) * 100))}.`}
          </span>
        </p>
        <div className="mods">
          {game.offers.map((id) => (
            <button key={id} onClick={() => game.choose(id)}>
              <b>{MOD_TEXT[id].name}</b>
              <span className="up">{MOD_TEXT[id].good}</span>
              <span className="dn">{MOD_TEXT[id].bad}</span>
            </button>
          ))}
        </div>
        {run.mods.length > 0 && <Mods mods={run.mods} />}
        <div className="actions">
          <button onClick={() => game.land()}>{t`Skončiť let, korisť už máš pripísanú`}</button>
        </div>
      </div>
    </div>
  );
}

export function RunScreen({ game }: { game: Game }) {
  const run = game.run!;
  const { pilot } = game;
  const record = run.legs > run.before;
  const free = pointsAt(pilot.level) - pilot.masteries.length;
  const fresh = Object.entries(PAINT_LEGS).filter(([, at]) => at > run.before && at <= run.legs);
  return (
    <div className="cover">
      <div className="panel box result" role="dialog" aria-label={t`Výsledok nekonečného letu`}>
        <h2>{t`Nekonečný let: ${legs(run.legs)}`}</h2>
        {record ? (
          <p className="warn">{t`Nový rekord!`}</p>
        ) : (
          <p className="quiet">{t`Tvoj rekord: ${legs(run.before)}`}</p>
        )}
        {fresh.map(([id]) => (
          <p key={id} className="warn">
            {t`Nový náter lode: ${PAINT[id as keyof typeof PAINT]}. Zmeníš ho vo Výbave.`}
          </p>
        ))}
        <Milestones best={pilot.endless} />
        {run.mods.length > 0 && <Mods mods={run.mods} />}
        {run.loot.length > 0 && (
          <>
            <h3>{t`Nálezy`}</h3>
            <ul className="found">
              {run.loot.map((item, i) => (
                <li key={i} className={`r${item.rarity}`}>
                  <Tile item={item} />
                  <span>{itemName(item)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <dl>
          <dt>{t`Zničené stroje`}</dt>
          <dd>{run.kills}</dd>
          <dt>{t`Skúsenosti`}</dt>
          <dd>+{short(run.xp)}</dd>
          <dt>{t`Kredity`}</dt>
          <dd>+{short(run.credits)}</dd>
          <dt>{t`Úroveň`}</dt>
          <dd>
            {pilot.level}
            {run.levels > 0 && <b className="up"> +{run.levels}</b>}
          </dd>
        </dl>
        {run.sold.length > 0 && (
          <p className="quiet">
            {t`Sklad bol plný, ${count(run.sold.length, t`kus sa predal`, t`kusy sa predali`, t`kusov sa predalo`)}.`}
          </p>
        )}
        {free > 0 && (
          <p className="up">
            {t`Máš ${count(free, t`voľný bod`, t`voľné body`, t`voľných bodov`)} na schopnosti.`}
          </p>
        )}
        <div className="actions">
          <button
            className="main"
            autoFocus
            onClick={() => game.go('hangar')}
          >{t`Do hangára`}</button>
          <button onClick={() => game.launchRun()}>{t`Letieť znova`}</button>
        </div>
      </div>
    </div>
  );
}
