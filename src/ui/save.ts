import { enlightened, type Pilot } from '@/game/pilot';

const KEY = 'umbra';
const SETTINGS = 'umbra-settings';

export interface Settings {
  sound: boolean;
  music: boolean;
}

/** Prevedie starší postup na dnešný tvar. Verzia 1 ešte nepoznala tajné misie, verzia 2 nekonečný let a nátery. */
export function migrate(saved: unknown): Pilot | null {
  let pilot = saved as { version?: number } | null;
  if (pilot?.version === 1) pilot = { ...pilot, version: 2, secrets: {} } as { version: number };
  if (pilot?.version === 2) {
    const paint = enlightened(pilot as unknown as Pilot) ? 'violet' : 'plain';
    pilot = { ...pilot, version: 3, endless: 0, paint } as { version: number };
  }
  return pilot?.version === 3 ? (pilot as Pilot) : null;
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
      ...(JSON.parse(localStorage.getItem(SETTINGS) ?? '{}') as object),
    };
  } catch {
    return { sound: true, music: true };
  }
}
export const saveSettings = (settings: Settings) => store(SETTINGS, settings);
