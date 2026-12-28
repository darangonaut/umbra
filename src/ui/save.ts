import type { Pilot } from '@/game/pilot';

const KEY = 'umbra';
const SETTINGS = 'umbra-settings';

export interface Settings {
  sound: boolean;
  music: boolean;
}

export function loadPilot(): Pilot | null {
  try {
    const pilot = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Pilot | null;
    return pilot?.version === 1 ? pilot : null;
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
