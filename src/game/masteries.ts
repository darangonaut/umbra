import type { Bonus, Perk } from './stats';

export const BRANCHES = ['weapons', 'defense', 'tech'] as const;
export type Branch = (typeof BRANCHES)[number];

export interface Mastery {
  id: string;
  branch: Branch;
  /** Rad 0 až 5. */
  row: number;
  bonus?: Bonus;
  perk?: Perk;
}

type Cell = Bonus | Perk;
const TREE: Record<Branch, Cell[][]> = {
  weapons: [
    [{ damage: 0.08 }, { crit: 0.05 }],
    [{ rate: 0.06 }, { critDamage: 0.25 }, { front: 0.1 }],
    ['opener', 'finisher', { rear: 0.25 }],
    [{ boss: 0.15 }, 'piercing', 'heated'],
    ['streak', 'rage', 'shrapnel'],
    ['warlord', 'thunder'],
  ],
  defense: [
    [{ hull: 0.1 }, { shield: 0.12 }],
    [{ armor: 0.05 }, { shieldRegen: 0.2 }, 'bumper'],
    ['salvage', 'quickShield', 'plating'],
    ['dodge', 'burst', 'bulkhead'],
    ['mirror', 'nanites', 'afterglow'],
    ['lastHope', 'bastion'],
  ],
  tech: [
    [{ energy: 0.1 }, { magnet: 0.4 }],
    [{ credits: 0.15 }, { xp: 0.08 }, { module: 0.2 }],
    [{ loot: 0.25 }, 'siphon', { speed: 0.1 }],
    ['spareBomb', 'bigBomb', { energy: 0.15 }],
    ['graze', 'overcharge', 'calm'],
    ['twin', 'timeBubble'],
  ],
};

export const MASTERIES: Mastery[] = BRANCHES.flatMap((branch) =>
  TREE[branch].flatMap((cells, row) =>
    cells.map((cell, i): Mastery => {
      const place = { id: `${branch}-${row}-${i}`, branch, row };
      return typeof cell === 'string' ? { ...place, perk: cell } : { ...place, bonus: cell };
    }),
  ),
);
const BY_ID = new Map(MASTERIES.map((one) => [one.id, one]));
export const mastery = (id: string) => BY_ID.get(id);

/** Od ktorej úrovne pilota je rad otvorený. */
export const ROW_LEVEL = [1, 10, 20, 35, 50, 60] as const;
export const LAST_ROW = ROW_LEVEL.length - 1;
export const MAX_BRANCHES = 2;

/** Prvý bod na úrovni 3, potom na každej piatej. */
export const pointsAt = (level: number) => (level >= 3 ? 1 : 0) + Math.floor(level / 5);

export type MasteryProblem = 'owned' | 'points' | 'level' | 'previous' | 'branches' | 'top';

export function masteryProblem(
  taken: readonly string[],
  level: number,
  id: string,
): MasteryProblem | null {
  const one = mastery(id);
  if (!one || taken.includes(id)) return 'owned';
  const owned = taken.map((t) => mastery(t)!);
  const branches = new Set(owned.map((o) => o.branch));
  if (!branches.has(one.branch) && branches.size >= MAX_BRANCHES) return 'branches';
  if (one.row === LAST_ROW && owned.some((o) => o.row === LAST_ROW)) return 'top';
  if (level < ROW_LEVEL[one.row]!) return 'level';
  if (one.row > 0 && !owned.some((o) => o.branch === one.branch && o.row === one.row - 1))
    return 'previous';
  if (taken.length >= pointsAt(level)) return 'points';
  return null;
}
