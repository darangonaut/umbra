import { enlightened, type Pilot } from '@/game/pilot';
import { relicTier } from '@/game/relics';

const KEY = 'umbra';
const SETTINGS = 'umbra-settings';

export interface Settings {
  sound: boolean;
  music: boolean;
  /** Pomoc po opakovaných prehrách v tej istej misii. */
  help: boolean;
}

/** Prevedie starší postup na dnešný tvar. Verzia 1 ešte nepoznala tajné misie, verzia 2 nekonečný let a nátery, verzia 3 relikty, verzia 4 prehry po sebe. */
export function migrate(saved: unknown): Pilot | null {
  let pilot = saved as { version?: number } | null;
  if (pilot?.version === 1) pilot = { ...pilot, version: 2, secrets: {} } as { version: number };
  if (pilot?.version === 2) {
    const paint = enlightened(pilot as unknown as Pilot) ? 'violet' : 'plain';
    pilot = { ...pilot, version: 3, endless: 0, paint } as { version: number };
  }
  if (pilot?.version === 3) {
    const old = { ...pilot, version: 4, relic: null, trophies: [] } as unknown as Pilot;
    old.relic = relicTier(old, 'talon') ? 'talon' : null;
    pilot = old as { version: number };
  }
  if (pilot?.version === 4) pilot = { ...pilot, version: 5, losses: {} } as { version: number };
  return pilot?.version === 5 ? (pilot as Pilot) : null;
}
export function loadPilot(): Pilot | null {
  try {
    return migrate(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return null;
  }
}
/** Plné alebo zakázané úložisko nesmie hru zastaviť. */
function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Hrá sa ďalej bez uloženia.
  }
}
export const savePilot = (pilot: Pilot) => store(KEY, pilot);

export function loadSettings(): Settings {
  try {
    return {
      sound: true,
      music: true,
      help: true,
      ...(JSON.parse(localStorage.getItem(SETTINGS) ?? '{}') as object),
    };
  } catch {
    return { sound: true, music: true, help: true };
  }
}
export const saveSettings = (settings: Settings) => store(SETTINGS, settings);
