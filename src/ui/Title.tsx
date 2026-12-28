import { useState } from 'react';
import type { Game } from './game';
import { language, setLanguage, t } from './lang';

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
          {key === 'music' ? t`Hudba` : t`Zvuky`}: {settings[key] ? t`zapnuté` : t`vypnuté`}
        </button>
      ))}
    </div>
  );
}

export function Title({ game }: { game: Game }) {
  const [sure, setSure] = useState(false);
  const touch = matchMedia('(pointer: coarse)').matches;
  return (
    <div className="title">
      <h1>Umbra</h1>
      <p>{t`Tri kolónie stíchli v jednom týždni. Stroje, ktoré mali ľuďom stavať domy, ich začali rozoberať.`}</p>
      <button className="main" onClick={() => game.go('hangar')}>
        {game.fresh ? t`Začať hrať` : t`Pokračovať, úroveň ${game.pilot.level}`}
      </button>
      {!game.fresh &&
        (sure ? (
          <button
            className="danger"
            onClick={() => game.restart()}
          >{t`Zmazať postup a začať odznova`}</button>
        ) : (
          <button onClick={() => setSure(true)}>{t`Nová hra`}</button>
        ))}
      <Switches game={game} />
      <button className="lang" onClick={() => setLanguage(language === 'sk' ? 'en' : 'sk')}>
        {language === 'sk' ? 'English' : 'Slovensky'}
      </button>
      <dl className="keys">
        <dt>{t`Let`}</dt>
        <dd>{touch ? t`ťahaj prstom po obrazovke` : t`šípky alebo WASD`}</dd>
        <dt>{t`Streľba`}</dt>
        <dd>{t`automatická`}</dd>
        <dt>{t`Nova`}</dt>
        <dd>{touch ? t`tlačidlo vľavo dole` : t`medzerník`}</dd>
        <dt>{t`Relikt`}</dt>
        <dd>{touch ? t`tlačidlo nad novou` : t`Shift alebo E`}</dd>
        <dt>{t`Ciele na zemi`}</dt>
        <dd>{t`stavby so svetlými rohmi sa dajú zničiť`}</dd>
        <dt>{t`Pauza`}</dt>
        <dd>{touch ? t`tlačidlo vpravo dole` : 'Esc'}</dd>
      </dl>
    </div>
  );
}
