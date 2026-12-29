import { ALL, DIFFICULTIES, MISSIONS } from '@/game/campaign';
import { pointsAt } from '@/game/masteries';
import { enlightened, tier } from '@/game/pilot';
import { relicTier, type RelicId } from '@/game/relics';
import { t } from './lang';
import type { Game } from './game';
import { Help } from './Hangar';
import { Tile } from './Item';
import {
  AFTER,
  percent,
  DIFFICULTY,
  MISSION,
  RELIC_TEXT,
  TRUTH,
  boon,
  count,
  itemName,
  short,
} from './texts';
import { RelicPicture } from './Picture';

export function ResultScreen({ game }: { game: Game }) {
  const r = game.result!;
  const { pilot } = game;
  const finale = r.first && r.mission === MISSIONS.length - 1;
  const last = r.mission === MISSIONS.length - 1;
  const next = last
    ? { difficulty: r.difficulty + 1, mission: 0 }
    : { difficulty: r.difficulty, mission: r.mission + 1 };
  const { secret } = ALL[r.mission]!;
  const earned = secret && r.first;
  const relic = r.first && (ALL[r.mission]!.boss as RelicId | undefined);
  /** Práve pribudla posledná chýbajúca tajná misia. */
  const last3 = earned && enlightened(pilot) && tier(pilot, ALL[r.mission]!.id) === 1;
  const over = pilot.done[0]! >= MISSIONS.length;
  const free = pointsAt(pilot.level) - pilot.masteries.length;
  return (
    <div className="cover">
      <div className="panel box result" role="dialog" aria-label={t`Výsledok misie`}>
        <h2 className={r.won ? '' : 'dn'}>{r.won ? t`Misia splnená` : t`Misia sa nepodarila`}</h2>
        <p>{MISSION[ALL[r.mission]!.id]![0]}</p>
        {r.won && r.first && <p className="quiet">{AFTER[ALL[r.mission]!.id]}</p>}
        {!r.won && (
          <p className="quiet">{t`Skúsenosti, kredity aj nálezy ti ostávajú. Skús vylepšiť výbavu alebo zopakovať staršiu misiu.`}</p>
        )}
        {!r.won && <Help game={game} difficulty={r.difficulty} mission={r.mission} />}
        {finale && r.difficulty < 3 && (
          <p>
            {t`Matka je zničená, no signál sa ozval znova a silnejšie. Otvorila sa obťažnosť ${DIFFICULTY[r.difficulty + 1]!}.`}
          </p>
        )}
        {finale && r.difficulty === 3 && (
          <p>{t`Signál stíchol nadobro. V Tise sa prvý raz po rokoch rozsvietili okná, za ktorými sú ľudia.`}</p>
        )}
        {finale && r.difficulty === 3 && r.first && !pilot.endless && (
          <p className="warn">{t`Otvoril sa nekonečný let, nájdeš ho v hangári.`}</p>
        )}
        {relic && (
          <p className="warn newrelic">
            <RelicPicture id={relic} size={56} />
            {relicTier(pilot, relic) === 1
              ? t`Nový relikt: ${RELIC_TEXT[relic][0]}. Vyberieš si ho vo Výbave.`
              : t`Relikt ${RELIC_TEXT[relic][0]} zosilnel na stupeň ${relicTier(pilot, relic)}.`}
          </p>
        )}
        {earned && secret && (
          <p className="warn">{t`Natrvalo: ${boon(secret.rule, tier(pilot, ALL[r.mission]!.id))}.`}</p>
        )}
        {last3 && (
          <p>
            {t`Všetky tri tajné misie sú splnené, loď má nový fialový náter.`}{' '}
            {!over && t`Kto stroje zapol, sa dozvieš po porazení Matky.`}
          </p>
        )}
        {((finale && enlightened(pilot)) || (last3 && over)) &&
          TRUTH.map((line) => (
            <p key={line} className="truth">
              {line}
            </p>
          ))}
        {r.found && (
          <p className="warn">{t`Pod poklopom bola stopa: ${MISSION[r.found]![0]}. Tajnú misiu nájdeš v hangári.`}</p>
        )}
        {r.loot.length > 0 && (
          <>
            <h3>{t`Nálezy`}</h3>
            <ul className="found">
              {r.loot.map((item, i) => (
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
          <dd>
            {t`${r.kills} z ${r.total}`} ({percent(Math.round((100 * r.kills) / (r.total || 1)))})
          </dd>
          {r.targets > 0 && (
            <>
              <dt>{t`Ciele na zemi`}</dt>
              <dd>
                {r.razed} / {r.targets}
              </dd>
            </>
          )}
          {r.won && secret?.rule !== 'silent' && (
            <>
              <dt>{t`Odmena za zostrely`}</dt>
              <dd className={r.bonus ? 'up' : 'quiet'}>
                {r.bonus ? `+${short(r.bonus)}` : t`treba zničiť 60 %`}
              </dd>
            </>
          )}
          <dt>{t`Skúsenosti`}</dt>
          <dd>+{short(r.xp)}</dd>
          <dt>{t`Kredity`}</dt>
          <dd>+{short(r.credits + r.prize)}</dd>
          <dt>{t`Úroveň`}</dt>
          <dd>
            {pilot.level}
            {r.levels > 0 && <b className="up"> +{r.levels}</b>}
          </dd>
        </dl>
        {r.sold.length > 0 && (
          <p className="quiet">
            {t`Sklad bol plný, ${count(r.sold.length, t`kus sa predal`, t`kusy sa predali`, t`kusov sa predalo`)}.`}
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
          {r.won ? (
            !secret &&
            next.difficulty < DIFFICULTIES && (
              <button
                onClick={() => game.launch(next.difficulty, next.mission)}
              >{t`Rovno ďalšia misia`}</button>
            )
          ) : (
            <button onClick={() => game.launch(r.difficulty, r.mission)}>{t`Skúsiť znova`}</button>
          )}
        </div>
      </div>
    </div>
  );
}
