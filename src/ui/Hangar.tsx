import { Fragment, useState } from 'react';
import { ALL, DIFFICULTIES, MISSIONS, SECRETS, WORLDS, hostOf, threat } from '@/game/campaign';
import {
  BRANCHES,
  MASTERIES,
  ROW_LEVEL,
  mastery,
  masteryProblem,
  pointsAt,
} from '@/game/masteries';
import {
  REPLAY,
  MAX_LEVEL,
  difficultyOpen,
  enlightened,
  forget,
  frontier,
  help,
  learn,
  missionDone,
  missionOpen,
  reward,
  tier,
  xpNeeded,
} from '@/game/pilot';
import { MYTHIC_FROM, endlessOpen } from '@/game/endless';
import { t } from './lang';
import { Milestones } from './Endless';
import type { Game } from './game';
import { Icon, masteryGlyph } from './icons';
import { mark } from '@/game/pilot';
import { Loadout } from './Loadout';
import {
  BRANCH,
  DIFFICULTY,
  HAZARD,
  MORE,
  MISSION,
  percent,
  PROBLEM,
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
      {tab === 'gear' && <Loadout key="gear" game={game} />}
      {tab === 'shop' && <Loadout key="shop" game={game} shop />}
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

/** Na telefóne by tlačidlo na vzlietnutie ostalo pod okrajom. */
const reveal = (one: HTMLElement | null) => one?.scrollIntoView({ block: 'nearest' });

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
