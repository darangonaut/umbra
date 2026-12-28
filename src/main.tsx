import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/saira-semi-condensed/500.css';
import '@fontsource/saira-semi-condensed/700.css';
import { App } from './ui/App';
import { Game } from './ui/game';
import { language, t } from './ui/lang';
import { itemName } from './ui/texts';
import './ui/styles.css';

document.documentElement.lang = language;
const root = createRoot(document.getElementById('root')!);
try {
  const game = new Game(document.getElementById('world') as HTMLCanvasElement);
  game.itemName = itemName;
  // Prístup z konzoly a zo snímkových testov.
  Object.assign(window, { umbra: game });
  root.render(
    <StrictMode>
      <App game={game} />
    </StrictMode>,
  );
} catch (error) {
  console.error(error);
  root.render(
    <div className="cover">
      <div className="panel box">
        <h2>{t`Hra sa nespustila`}</h2>
        <p>{t`Prehliadač nemá zapnuté 3D (WebGL). Skús zapnúť hardvérovú akceleráciu alebo iný prehliadač.`}</p>
      </div>
    </div>,
  );
}
