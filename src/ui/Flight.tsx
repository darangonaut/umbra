import { useState } from 'react';
import { MISSIONS } from '@/game/campaign';
import { ENEMIES } from '@/game/enemies';
import { progress } from '@/game/flight';
import { MAX_LEVEL, xpNeeded } from '@/game/pilot';
import { BOSS, DIFFICULTY, HAZARD, MISSION, TRAIT, short } from './texts';
import type { Game } from './game';
import { Icon } from './icons';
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
  const [name, text] = MISSION[MISSIONS[f.missionIndex]!.id]!;
  const boss = f.enemies.find((e) => e.id === f.boss);
  const parts = boss ? f.enemies.filter((e) => e.parent === boss.id) : [];
  const elite = f.enemies.find((e) => e.traits.length > 0);
  return (
    <div className="flight">
      <aside className="panel left">
        <Bar
          label="Trup"
          value={f.hull}
          max={f.ship.hull}
          tone={f.hull < f.ship.hull * 0.3 ? 'hull low' : 'hull'}
        />
        <Bar label="Štít" value={f.shield} max={f.ship.shield} tone="shield" />
        <Bar label="Energia" value={f.energy} max={f.ship.energy} tone="energy" />
      </aside>
      <aside className="panel right">
        <div className="level">
          <strong>{f.level}</strong>
          <Bar
            label="Skúsenosti"
            value={f.level >= MAX_LEVEL ? 1 : f.levelXp}
            max={f.level >= MAX_LEVEL ? 1 : xpNeeded(f.level)}
            tone="xp"
          />
        </div>
        <p className="money">
          <Icon glyph="coin" size={16} /> {short(f.credits)}
        </p>
        <i className="route">
          <em style={{ transform: `scaleX(${progress(f)})` }} />
        </i>
      </aside>
      <button className="nova" onPointerDown={() => game.bomb(true)} aria-label="Nova">
        <Icon glyph="burst" size={26} /> <b>{f.bombs}</b>
      </button>
      <button className="stop" onClick={() => game.pause(true)} aria-label="Pauza">
        II
      </button>
      {boss && (
        <div className="boss">
          <b>{BOSS[boss.kind]}</b>
          <span>
            {boss.guarded
              ? `Chránia ho časti: ${parts.length}`
              : ENEMIES[boss.kind].phases && `Fáza ${boss.phase + 1} z 3`}
          </span>
          <i className={boss.guarded ? 'guarded' : ''}>
            <em style={{ transform: `scaleX(${boss.hp / boss.max})` }} />
          </i>
        </div>
      )}
      {!boss && elite && (
        <div className="boss small">
          <b>Veliteľ</b>
          <span>{elite.traits.map((t) => TRAIT[t]).join(', ')}</span>
        </div>
      )}
      {f.time < 4.5 && !game.paused && (
        <div className="intro">
          <h2>{name}</h2>
          <p>{HAZARD[f.mission.id] ?? text}</p>
        </div>
      )}
      {f.state === 'won' && (
        <div className="intro">
          <h2>Misia splnená</h2>
        </div>
      )}
      {f.state === 'lost' && (
        <div className="intro lost">
          <h2>Loď je zničená</h2>
        </div>
      )}
      <ul className="notices">
        {game.notices.map((n) => (
          <li key={n.id} className={n.tone}>
            {n.text}
          </li>
        ))}
      </ul>
      {game.paused && <Pause game={game} />}
    </div>
  );
}

function Pause({ game }: { game: Game }) {
  const [sure, setSure] = useState(false);
  return (
    <div className="cover">
      <div className="panel box" role="dialog" aria-label="Pauza">
        <h2>Pauza</h2>
        <p className="quiet">{DIFFICULTY[game.flight!.difficulty]} obťažnosť</p>
        <button className="main" autoFocus onClick={() => game.pause(false)}>
          Pokračovať
        </button>
        <Switches game={game} />
        {sure ? (
          <button className="danger" onClick={() => game.leave()}>
            Naozaj odísť? Misia sa nesplní, nálezy ostanú.
          </button>
        ) : (
          <button onClick={() => setSure(true)}>Vrátiť sa do hangára</button>
        )}
      </div>
    </div>
  );
}
