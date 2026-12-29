import { useState } from 'react';
import { MAX_TIER, RELIC_IDS, TROPHY_FROM, relicTier } from '@/game/relics';
import type { Game } from './game';
import { t } from './lang';
import { RelicPicture } from './Picture';
import { BOSS, RELIC_TEXT } from './texts';

/** Výber reliktu vo Výbave; nasadený je vždy len jeden. */
export function Relics({ game }: { game: Game }) {
  const { pilot } = game;
  const [shown, show] = useState(pilot.relic ?? RELIC_IDS[0]);
  const tier = relicTier(pilot, shown);
  const [name, text] = RELIC_TEXT[shown];
  return (
    <div className="relics">
      <div className="row" role="group" aria-label={t`Relikt`}>
        {RELIC_IDS.map((id) => {
          const owned = relicTier(pilot, id) > 0;
          return (
            <button
              key={id}
              className={owned ? '' : 'unknown'}
              aria-label={owned ? RELIC_TEXT[id][0] : t`Relikt bossa: ${BOSS[id]!}`}
              aria-pressed={pilot.relic === id}
              onClick={() => {
                show(id);
                if (owned) game.act((p) => void (p.relic = id));
              }}
            >
              <RelicPicture id={id} size={44} />
              <span>{owned ? RELIC_TEXT[id][0] : t`od bossa: ${BOSS[id]!}`}</span>
            </button>
          );
        })}
      </div>
      <div className="about">
        <RelicPicture id={shown} size={92} />
        <p>
          <b>{name}</b>,{' '}
          {tier > 0
            ? t`stupeň ${tier} z ${MAX_TIER}`
            : t`získaš za porazenie bossa ${BOSS[shown]!}`}
          <br />
          {text(Math.max(1, tier))}
        </p>
      </div>
      {tier > 0 && tier < MAX_TIER && (
        <p className="quiet">
          {pilot.trophies.includes(shown)
            ? t`Zosilnie, keď ${BOSS[shown]!} padne na vyššej obťažnosti.`
            : t`Zosilnie, keď ${BOSS[shown]!} padne na vyššej obťažnosti alebo v nekonečnom lete od ${TROPHY_FROM}. úseku.`}
        </p>
      )}
    </div>
  );
}
