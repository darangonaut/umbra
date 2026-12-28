import { useState } from 'react';
import type { Game } from './game';

export function Switches({ game }: { game: Game }) {
  const { settings } = game;
  return (
    <div className="switches">
      {(['music', 'sound'] as const).map((key) => (
        <button
          key={key}
          aria-pressed={settings[key]}
          onClick={() => game.configure({ ...settings, [key]: !settings[key] })}
        >
          {key === 'music' ? 'Hudba' : 'Zvuky'}: {settings[key] ? 'zapnuté' : 'vypnuté'}
        </button>
      ))}
    </div>
  );
}

export function Title({ game }: { game: Game }) {
  const [sure, setSure] = useState(false);
  return (
    <div className="title">
      <h1>Umbra</h1>
      <p>
        Tri kolónie stíchli v jednom týždni. Stroje, ktoré mali ľuďom stavať domy, ich začali
        rozoberať.
      </p>
      <button className="main" onClick={() => game.go('hangar')}>
        {game.fresh ? 'Začať hrať' : `Pokračovať, úroveň ${game.pilot.level}`}
      </button>
      {!game.fresh &&
        (sure ? (
          <button className="danger" onClick={() => game.restart()}>
            Zmazať postup a začať odznova
          </button>
        ) : (
          <button onClick={() => setSure(true)}>Nová hra</button>
        ))}
      <Switches game={game} />
      <dl className="keys">
        <dt>Let</dt>
        <dd>myš, šípky alebo WASD</dd>
        <dt>Streľba</dt>
        <dd>automatická</dd>
        <dt>Nova</dt>
        <dd>medzerník alebo pravé tlačidlo</dd>
        <dt>Pauza</dt>
        <dd>Esc</dd>
      </dl>
    </div>
  );
}
