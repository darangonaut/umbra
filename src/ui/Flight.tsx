import { useState } from 'react';
import { ENEMIES } from '@/game/enemies';
import { progress, relicOf } from '@/game/flight';
import { MAX_LEVEL, xpNeeded } from '@/game/pilot';
import { RELIC } from '@/game/relics';
import { t } from './lang';
import { health } from '@/game/bosses';
import { BOSS, DIFFICULTY, HAZARD, MISSION, RELIC_TEXT, TRAIT, short } from './texts';
import { Mods } from './Endless';
import type { Game } from './game';
import { Icon } from './icons';
import { RelicPicture } from './Picture';
import { Switches } from './Title';

function Bar({
  label,
  value,
  max,
  tone,
}: {
  label: string;
  value: number;
  max: number;
  tone: string;
}) {
  return (
    <div className={`bar ${tone}`}>
      <span>{label}</span>
      <b>{short(Math.max(0, Math.ceil(value)))}</b>
      <i>
        <em style={{ transform: `scaleX(${max ? Math.max(0, Math.min(1, value / max)) : 0})` }} />
      </i>
    </div>
  );
}

export function FlightScreen({ game }: { game: Game }) {
  const f = game.flight!;
  const [name, text] = MISSION[f.mission.id]!;
  const boss = f.enemies.find((e) => e.id === f.boss);
  const parts = boss ? f.enemies.filter((e) => e.parent === boss.id) : [];
  const relic = relicOf(f);
  /** Prečo sa boss práve nedá zraniť. */
  const shut = () => {
    if (boss!.kind === 'gemini')
      return parts[0]?.mode || boss!.mode ? t`Jeden druhého opravuje` : '';
    if (boss!.kind === 'rampart') return boss!.hidden ? t`Ďalšia stena už letí` : '';
    if (boss!.hidden) return t`Je pod zemou`;
    if (!boss!.guarded) return '';
    return parts.length ? t`Chránia ho časti: ${parts.length}` : t`Chráni ho štít`;
  };
  const elite = f.enemies.find((e) => e.traits.length > 0);
  return (
    <div className="flight">
      <aside className="panel left">
        <Bar
          label={t`Trup`}
          value={f.hull}
          max={f.ship.hull}
          tone={f.hull < f.ship.hull * 0.3 ? 'hull low' : 'hull'}
        />
        <Bar
          label={t`Štít`}
          value={f.shield}
          max={f.mission.secret?.rule === 'bare' ? 0 : f.ship.shield}
          tone="shield"
        />
        <Bar label={t`Energia`} value={f.energy} max={f.ship.energy} tone="energy" />
      </aside>
      <aside className="panel right">
        <div className="level">
          <strong>{f.level}</strong>
          <Bar
            label={t`Skúsenosti`}
            value={f.level >= MAX_LEVEL ? 1 : f.levelXp}
            max={f.level >= MAX_LEVEL ? 1 : xpNeeded(f.level)}
            tone="xp"
          />
        </div>
        <p className="money">
          <Icon glyph="coin" size={16} /> +{short(f.credits)}
          <span>
            <Icon glyph="skull" size={16} /> {f.kills}
          </span>
        </p>
        <i className="route">
          <em style={{ transform: `scaleX(${progress(f)})` }} />
        </i>
      </aside>
      <button className="nova" onPointerDown={() => game.bomb(true)} aria-label={t`Nova`}>
        <Icon glyph="burst" size={26} /> <b>{f.bombs}</b>
      </button>
      {relic && (
        <button
          className={`relic ${f.relic >= (relic.id === 'smelter' ? RELIC.smelter.least : 1) ? 'ready' : ''}`}
          onPointerDown={() => game.relic(true)}
          aria-label={RELIC_TEXT[relic.id][0]}
        >
          <RelicPicture id={relic.id} size={44} />
          <i>
            <em style={{ transform: `scaleX(${f.relic})` }} />
          </i>
        </button>
      )}
      <button className="stop" onClick={() => game.pause(true)} aria-label={t`Pauza`}>
        II
      </button>
      {boss && (
        <div className="boss">
          <b>{BOSS[boss.kind]}</b>
          <span>{shut() || (ENEMIES[boss.kind].phases && t`Fáza ${boss.phase + 1} z 3`)}</span>
          <i className={boss.guarded || boss.hidden ? 'guarded' : ''}>
            <em style={{ transform: `scaleX(${health(f, boss)})` }} />
          </i>
        </div>
      )}
      {!boss && elite && (
        <div className="boss small">
          <b>{t`Veliteľ`}</b>
          <span>{elite.traits.map((t) => TRAIT[t]).join(', ')}</span>
        </div>
      )}
      {/* Najprv nech kamera dosadne, inak sa nápis kreslí cez loď. */}
      {f.state === 'flying' && f.time > 1.1 && f.time < 5.2 && !game.paused && (
        <div className="intro">
          <h2>{game.run ? t`Úsek ${game.run.legs + 1}` : name}</h2>
          <p>{game.run ? name : (HAZARD[f.mission.id] ?? text)}</p>
        </div>
      )}
      {f.state === 'won' && (
        <div className="intro">
          <h2>{game.run ? t`Úsek prejdený` : t`Misia splnená`}</h2>
        </div>
      )}
      {f.state === 'lost' && (
        <div className="intro lost">
          <h2>{t`Loď je zničená`}</h2>
        </div>
      )}
      <ul className="notices">
        {game.notices.map((n) => (
          <li key={n.id} className={n.tone}>
            {n.text}
          </li>
        ))}
      </ul>
      {game.wounds > 0 && <i key={game.wounds} className="wound" />}
      {game.paused && <Pause game={game} />}
    </div>
  );
}

function Pause({ game }: { game: Game }) {
  const [sure, setSure] = useState(false);
  return (
    <div className="cover">
      <div className="panel box" role="dialog" aria-label={t`Pauza`}>
        <h2>{t`Pauza`}</h2>
        {game.run ? (
          <>
            <p>{t`Nekonečný let, úsek ${game.run.legs + 1}`}</p>
            <Mods mods={game.run.mods} />
          </>
        ) : (
          <p className="quiet">{t`${DIFFICULTY[game.flight!.difficulty]!} obťažnosť`}</p>
        )}
        <button
          className="main"
          autoFocus
          onClick={() => game.pause(false)}
        >{t`Pokračovať`}</button>
        <Switches game={game} />
        {sure ? (
          <button className="danger" onClick={() => game.leave()}>
            {game.run
              ? t`Naozaj skončiť let? Nálezy ostanú.`
              : t`Naozaj odísť? Misia sa nesplní, nálezy ostanú.`}
          </button>
        ) : (
          <button onClick={() => setSure(true)}>{t`Vrátiť sa do hangára`}</button>
        )}
      </div>
    </div>
  );
}
