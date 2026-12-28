import { DIFFICULTIES, MISSIONS } from '@/game/campaign';
import { pointsAt } from '@/game/masteries';
import { reward } from '@/game/pilot';
import type { Game } from './game';
import { Tile } from './Item';
import { DIFFICULTY, MISSION, count, itemName, short } from './texts';

export function ResultScreen({ game }: { game: Game }) {
  const r = game.result!;
  const { pilot } = game;
  const finale = r.first && r.mission === MISSIONS.length - 1;
  const last = r.mission === MISSIONS.length - 1;
  const next = last
    ? { difficulty: r.difficulty + 1, mission: 0 }
    : { difficulty: r.difficulty, mission: r.mission + 1 };
  const free = pointsAt(pilot.level) - pilot.masteries.length;
  return (
    <div className="cover">
      <div className="panel box result" role="dialog" aria-label="Výsledok misie">
        <h2>{r.won ? 'Misia splnená' : 'Misia sa nepodarila'}</h2>
        <p>{MISSION[MISSIONS[r.mission]!.id]![0]}</p>
        {!r.won && (
          <p className="quiet">
            Skúsenosti, kredity aj nálezy ti ostávajú. Skús vylepšiť výbavu alebo zopakovať staršiu
            misiu.
          </p>
        )}
        {finale && r.difficulty < 3 && (
          <p>
            Matka je zničená, no signál sa ozval znova a silnejšie. Otvorila sa obťažnosť{' '}
            {DIFFICULTY[r.difficulty + 1]}.
          </p>
        )}
        {finale && r.difficulty === 3 && (
          <p>
            Signál stíchol nadobro. V Tise sa prvý raz po rokoch rozsvietili okná, za ktorými sú
            ľudia.
          </p>
        )}
        <dl>
          <dt>Zničené stroje</dt>
          <dd>{r.kills}</dd>
          <dt>Skúsenosti</dt>
          <dd>+{short(r.xp)}</dd>
          <dt>Kredity</dt>
          <dd>+{short(r.credits + (r.won ? reward(r.difficulty, r.mission) : 0))}</dd>
          <dt>Úroveň</dt>
          <dd>
            {pilot.level}
            {r.levels > 0 && <b className="up"> +{r.levels}</b>}
          </dd>
        </dl>
        {r.loot.length > 0 && (
          <>
            <h3>Nálezy</h3>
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
        {r.sold.length > 0 && (
          <p className="quiet">
            Sklad bol plný,{' '}
            {count(r.sold.length, 'kus sa predal', 'kusy sa predali', 'kusov sa predalo')}.
          </p>
        )}
        {free > 0 && (
          <p className="up">
            Máš {count(free, 'voľný bod', 'voľné body', 'voľných bodov')} na schopnosti.
          </p>
        )}
        <div className="actions">
          <button className="main" autoFocus onClick={() => game.go('hangar')}>
            Do hangára
          </button>
          {r.won ? (
            next.difficulty < DIFFICULTIES && (
              <button onClick={() => game.launch(next.difficulty, next.mission)}>
                Rovno ďalšia misia
              </button>
            )
          ) : (
            <button onClick={() => game.launch(r.difficulty, r.mission)}>Skúsiť znova</button>
          )}
        </div>
      </div>
    </div>
  );
}
