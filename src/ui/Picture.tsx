import type { Item } from '@/game/items';
import type { RelicId } from '@/game/relics';
import { portrait, relicPortrait } from '@/world/portrait';
import { Icon, RELIC_GLYPH, baseGlyph, type Glyph } from './icons';

const show = (source: string | null, glyph: Glyph, size: number) =>
  source ? (
    <img className="picture" src={source} width={size} height={size} alt="" draggable={false} />
  ) : (
    <Icon glyph={glyph} size={size * 0.7} />
  );

/** Kus výbavy ako malý model; meno je vždy vedľa neho alebo v popise tlačidla. */
export const Picture = ({ item, size }: { item: Item; size: number }) =>
  show(portrait(item.base, item.rarity), baseGlyph(item.base), size);
export const RelicPicture = ({ id, size }: { id: RelicId; size: number }) =>
  show(relicPortrait(id), RELIC_GLYPH[id], size);
