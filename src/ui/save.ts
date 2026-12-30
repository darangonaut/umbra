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

/** Prevedie starší postup na dnešný tvar. Verzia 1 ešte nepoznala tajné misie, verzia 2 nekonečný let a nátery, verzia 3 relikty, verzia 4 prehry po sebe, verzia 5 číslo hry. */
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
  if (pilot?.version === 5) pilot = { ...pilot, version: 6, career: 0 } as { version: number };
  return pilot?.version === 6 ? (pilot as Pilot) : null;
}
/** Uložený text, ktorý táto karta naposledy čítala alebo zapísala. Iný text v úložisku zapísala iná karta. */
let seen: string | null = null;
/** Postup uložila novšia verzia hry, než beží v tejto karte; prepísať ho nesmie. */
let outdated = false;

function read(raw: string | null): Pilot | null {
  seen = raw;
  outdated = false;
  try {
    const saved = JSON.parse(raw ?? 'null') as { version?: number } | null;
    const pilot = migrate(saved);
    outdated = !pilot && (saved?.version ?? 0) > 6;
    return pilot;
  } catch {
    return null;
  }
}
function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export const loadPilot = () => read(stored());

/** Postup, ktorý medzitým uložila iná karta; `null`, ak je ten v pamäti stále posledný. */
export function newerPilot(): Pilot | 'outdated' | null {
  if (outdated) return 'outdated';
  const raw = stored();
  if (raw === null || raw === seen) return null;
  const pilot = read(raw);
  return outdated ? 'outdated' : pilot;
}

/** Plné alebo zakázané úložisko nesmie hru zastaviť. */
function store(key: string, text: string): boolean {
  try {
    localStorage.setItem(key, text);
    return true;
  } catch {
    // Hrá sa ďalej bez uloženia.
    return false;
  }
}
/** Zapíše celý postup, preto treba tesne pred zmenou prevziať `newerPilot`. */
export function savePilot(pilot: Pilot) {
  const text = JSON.stringify(pilot);
  if (!outdated && store(KEY, text)) seen = text;
}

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
export const saveSettings = (settings: Settings) => void store(SETTINGS, JSON.stringify(settings));
