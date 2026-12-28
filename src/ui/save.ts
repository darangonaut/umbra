import type { Pilot } from '@/game/pilot';

const KEY = 'umbra';
const SETTINGS = 'umbra-settings';

export interface Settings {
  sound: boolean;
  music: boolean;
}

/** Prevedie starší postup na dnešný tvar. Verzia 1 ešte nepoznala tajné misie. */
export function migrate(saved: unknown): Pilot | null {
  const pilot = saved as { version?: number } | null;
  if (pilot?.version === 1) return { ...pilot, version: 2, secrets: {} } as unknown as Pilot;
  return pilot?.version === 2 ? (pilot as Pilot) : null;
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
