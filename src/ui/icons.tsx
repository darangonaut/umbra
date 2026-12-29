import type { BaseId } from '@/game/items';
import type { Mastery } from '@/game/masteries';
import type { RelicId } from '@/game/relics';
import type { Perk, Stat } from '@/game/stats';

/** Jednoduché hranaté značky v mriežke 24 × 24, aby sadli k low-poly svetu. */
const PATH = {
  bolt: 'M13 2 5 13h5l-1 9 8-12h-5z',
  twinShot: 'M7 3l2 4v13H5V7zM17 3l2 4v13h-4V7z',
  fan: 'M12 21 4 6l3-2 5 14zM12 21 20 6l-3-2-5 14zM11 3h2v13h-2z',
  lance: 'M12 1l2.5 5-1 16h-3l-1-16z',
  orb: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6.500a5.500 5.500 0 0 1 5.500 5.500h-3a2.500 2.500 0 0 0-2.500-2.500z',
  arc: 'M3 4l8 4-3 3 6 2-3 3 10 5-8-1 1-3-7-2 3-3-7-3z',
  sides: 'M2 12l6-4v3h8V8l6 4-6 4v-3H8v3z',
  down: 'M12 22l-6-8h4V3h4v11h4z',
  rocket: 'M12 2l4 6v7l3 4H5l3-4V8zM10 20h4v3h-4z',
  wave: 'M2 14l5-8 5 8 5-8 5 8-2 3-3-5-5 8-5-8-3 5z',
  drone: 'M12 3l4 9 6 3v3l-7-2-3 5-3-5-7 2v-3l6-3z',
  turret: 'M10 2h4v8h4l2 6v5H4v-5l2-6h4z',
  pod: 'M4 8h16v11H4zM6 3h3v4H6zM10.500 3h3v4h-3zM15 3h3v4h-3z',
  ring: 'M12 2l9 5v10l-9 5-9-5V7zM12 6 6.500 9v6l5.500 3 5.500-3V9z',
  shield: 'M12 2l9 3v7c0 5-4 8-9 10-5-2-9-5-9-10V5z',
  shieldPlus:
    'M12 2l9 3v7c0 5-4 8-9 10-5-2-9-5-9-10V5zM10.500 7v3.500H7v3h3.500V17h3v-3.500H17v-3h-3.500V7z',
  core: 'M9 2h6v3h3v4h3v6h-3v4h-3v3H9v-3H6v-4H3V9h3V5h3zM9 9v6h6V9z',
  battery: 'M4 7h14v3h3v4h-3v3H4zM6 9v6h3V9zM11 9v6h3V9z',
  ship: 'M12 1l3 9 8 7v3l-8-2-3 5-3-5-8 2v-3l8-7z',
  cross:
    'M10.500 1h3v5.200a6 6 0 0 1 4.300 4.300H23v3h-5.200a6 6 0 0 1-4.300 4.300V23h-3v-5.200a6 6 0 0 1-4.300-4.300H1v-3h5.200a6 6 0 0 1 4.300-4.300zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  skull:
    'M12 2c6 0 9 4 9 8 0 3-1 5-3 6v4H6v-4c-2-1-3-3-3-6 0-4 3-8 9-8zM8 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM16 9a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  flame: 'M13 1c1 5 6 7 6 13a7 7 0 0 1-14 0c0-3 1-5 3-6 0 2 1 3 2 3 1-3 0-6 3-10z',
  burst: 'M12 1l2.500 6L20 3l-2 6 5 3-5 3 2 6-5.500-4L12 23l-2.500-6L4 21l2-6-5-3 5-3-2-6 5.500 4z',
  chevrons: 'M12 2l8 7v4l-8-7-8 7V9zM12 10l8 7v4l-8-7-8 7v-4z',
  plate: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
  heart: 'M12 21 3 12V6l4-3 5 3 5-3 4 3v6z',
  wrench: 'M15 2l-1 4 4 4 4-1c0 4-3 7-7 6l-8 8-4-4 8-8c-1-4 0-8 4-9z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM10.500 6h3v5.500l4 3-1.800 2.400-5.200-3.900z',
  coin: 'M12 2l7 4v12l-7 4-7-4V6zM12 7l-3 5 3 5 3-5z',
  book: 'M3 4l9 2 9-2v15l-9 2-9-2zM11 8v10h2V8z',
  crate: 'M3 7l9-5 9 5v10l-9 5-9-5zM12 5 7 8l5 3 5-3z',
  magnet: 'M4 3h5v9a3 3 0 0 0 6 0V3h5v9a8 8 0 0 1-16 0zM4 5v3h5V5zM15 5v3h5V5z',
  dash: 'M2 6h9l5 6-5 6H2l5-6zM14 6h3l5 6-5 6h-3l5-6z',
  star: 'M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z',
  steps: 'M3 16h4v6H3zM10 10h4v12h-4zM17 3h4v19h-4z',
  blade: 'M10 2l2-1 2 1v12h4v3h-4v5h-4v-5H6v-3h4z',
  crown: 'M2 6l5 5 5-8 5 8 5-5-2 13H4z',
  moon: 'M15 2a10 10 0 1 0 7 14 8.500 8.500 0 0 1-7-14z',
  layers:
    'M12 2l10 5-10 5L2 7zM4.500 10.500 12 14l7.500-3.500L22 12l-10 5-10-5zM4.500 15.500 12 19l7.500-3.500L22 17l-10 5-10-5z',
  helmet: 'M4 3h16v10l-4 8H8l-4-8zM7.500 8v3.500h9V8z',
  frame: 'M2 2h7v3H5v4H2zM15 2h7v7h-3V5h-4zM2 15h3v4h4v3H2zM19 15h3v7h-7v-3h4zM12 7l5 5-5 5-5-5z',
  funnel: 'M2 3h20l-8 10v7l-4 2v-9z',
  hourglass: 'M5 2h14v3l-5 7 5 7v3H5v-3l5-7-5-7z',
  ram: 'M12 2l9 9v11l-9-6-9 6V11z',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zM9.500 10h5V7a2.500 2.500 0 0 0-5 0z',
  mirror: 'M11 2h2v20h-2zM9 6v12l-7-6zM15 6v12l7-6z',
} as const;
export type Glyph = keyof typeof PATH;

const BASE: Record<BaseId, Glyph> = {
  pulse: 'twinShot',
  fan: 'fan',
  lance: 'lance',
  plasma: 'orb',
  arc: 'arc',
  flank: 'sides',
  tail: 'down',
  seeker: 'rocket',
  wave: 'wave',
  drone: 'drone',
  turret: 'turret',
  pod: 'pod',
  guard: 'ring',
  veil: 'shield',
  wall: 'shieldPlus',
  reactor: 'core',
  capacitor: 'battery',
  swift: 'dash',
  falcon: 'ship',
  anvil: 'plate',
};
const STAT: Record<Stat, Glyph> = {
  damage: 'burst',
  rate: 'chevrons',
  crit: 'cross',
  critDamage: 'frame',
  front: 'twinShot',
  rear: 'down',
  module: 'drone',
  boss: 'skull',
  hull: 'plate',
  armor: 'helmet',
  shield: 'shield',
  shieldRegen: 'shieldPlus',
  energy: 'battery',
  speed: 'dash',
  magnet: 'magnet',
  xp: 'book',
  credits: 'coin',
  loot: 'crate',
};
const PERKS: Partial<Record<Perk, Glyph>> = {
  opener: 'star',
  finisher: 'blade',
  piercing: 'lance',
  heated: 'flame',
  streak: 'steps',
  rage: 'flame',
  shrapnel: 'burst',
  warlord: 'crown',
  thunder: 'bolt',
  bumper: 'ram',
  salvage: 'wrench',
  quickShield: 'clock',
  plating: 'layers',
  dodge: 'dash',
  burst: 'ring',
  bulkhead: 'crate',
  mirror: 'mirror',
  nanites: 'heart',
  afterglow: 'ring',
  lastHope: 'heart',
  bastion: 'shieldPlus',
  siphon: 'funnel',
  spareBomb: 'orb',
  bigBomb: 'burst',
  graze: 'wave',
  overcharge: 'core',
  calm: 'moon',
  twin: 'ship',
  timeBubble: 'hourglass',
};
export const RELIC_GLYPH: Record<RelicId, Glyph> = {
  talon: 'dash',
  icebreaker: 'mirror',
  convoy: 'layers',
  smelter: 'flame',
  orloj: 'hourglass',
  mother: 'crown',
};
export const masteryGlyph = (one: Mastery): Glyph =>
  one.perk ? (PERKS[one.perk] ?? 'burst') : STAT[Object.keys(one.bonus!)[0] as Stat];
export const baseGlyph = (base: BaseId): Glyph => BASE[base];

export function Icon({ glyph, size = 24 }: { glyph: Glyph; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden
    >
      <path d={PATH[glyph]} />
    </svg>
  );
}
