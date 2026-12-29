import type { Item } from '@/game/items';
import { portrait } from '@/world/portrait';
import { Icon, baseGlyph } from './icons';

/** Kus výbavy ako malý model; meno je vždy vedľa neho alebo v popise tlačidla. */
export function Picture({ item, size }: { item: Item; size: number }) {
  const source = portrait(item.base, item.rarity);
  if (!source) return <Icon glyph={baseGlyph(item.base)} size={size * 0.7} />;
  return (
    <img className="picture" src={source} width={size} height={size} alt="" draggable={false} />
  );
}
