import { ENEMIES } from '@/game/enemies';
import { FIELD, type Flight } from '@/game/flight';

const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];

/**
 * Skladba je zapísaná v stupňoch stupnice, nie v poltónoch, preto spolu všetky hlasy ladia.
 * Takt má toľko šestnástin, aký dlhý je `kick`; akord drží dva takty.
 */
export interface Song {
  tempo: number;
  /** Základný tón v poltónoch od A1. */
  key: number;
  mode: number[];
  /** Základy akordov ako stupne; 0 je prvý. */
  chords: number[];
  /** Rozklad nad akordom, jeden tón na šestnástinu, dookola. */
  arp: number[];
  /** Melódia nad akordom po osminách na dva takty; druhá odpovedá prvej. Bodka je ticho. */
  lead: [string, string];
  /** `x` je úder, `X` dôraz; pri base `o` znie o oktávu vyššie. */
  bass: string;
  kick: string;
  snare: string;
  hat: string;
  arpVoice: Voice;
  leadVoice: Voice;
}
interface Voice {
  wave: OscillatorType;
  /** Odkiaľ filter uberá výšky. */
  cut: number;
  /** Dĺžka tónu v šestnástinách. */
  length: number;
  volume: number;
}

/** Svety majú spoločné nástroje, misie vlastnú melódiu, akordy a rytmus. */
const GLASS: Voice = { wave: 'triangle', cut: 3200, length: 2.6, volume: 0.075 };
const BELL: Voice = { wave: 'sine', cut: 5000, length: 5, volume: 0.12 };
const GRIND: Voice = { wave: 'sawtooth', cut: 1100, length: 1.2, volume: 0.06 };
const HORN: Voice = { wave: 'sawtooth', cut: 1500, length: 3.4, volume: 0.085 };
const CHIP: Voice = { wave: 'square', cut: 1500, length: 1.5, volume: 0.05 };
const REED: Voice = { wave: 'square', cut: 1900, length: 2.8, volume: 0.06 };

const NONE = '................';

export const SONGS = {
  hangar: {
    tempo: 76,
    key: 0,
    mode: AEOLIAN,
    chords: [0, -2, -4, -3],
    arp: [0, 0, 4, 4, 7, 7, 9, 9, 11, 11, 9, 9, 7, 7, 4, 4],
    lead: [NONE, NONE],
    bass: 'x...............',
    kick: NONE,
    snare: NONE,
    hat: NONE,
    arpVoice: { ...CHIP, length: 3, volume: 0.05 },
    leadVoice: BELL,
  },

  // Ľad: sklenené tóny a zvony.
  'ice-1': {
    tempo: 118,
    key: 0,
    mode: AEOLIAN,
    chords: [0, 0, -2, -1],
    arp: [0, 7, 4, 9, 7, 11, 9, 4],
    lead: ['7...9...11..9...', '7...4...6.7.....'],
    bass: '..x...x...x...x.',
    kick: 'X...x...X...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    arpVoice: GLASS,
    leadVoice: BELL,
  },
  'ice-2': {
    tempo: 128,
    key: -2,
    mode: DORIAN,
    chords: [0, 3, 0, -1],
    arp: [7, 4, 2, 4, 9, 4, 2, 4, 7, 4, 11, 4],
    lead: ['4.7.8.7.4...2...', '4.7.9.8.7.......'],
    bass: 'x..x..x.x..x..o.',
    kick: 'X..x..x.X..x..x.',
    snare: '....x.......x..x',
    hat: 'x.x.x.x.x.x.x.x.',
    arpVoice: { ...GLASS, cut: 4200, length: 1.6 },
    leadVoice: BELL,
  },
  'ice-3': {
    tempo: 108,
    key: -4,
    mode: HARMONIC,
    chords: [0, -2, 3, -3],
    arp: [0, 4, 7, 9, 7, 4],
    lead: ['7.....9...8.', '7...6...7...'],
    bass: 'X.....x..x..',
    kick: 'X.....x.....',
    snare: '......x...x.',
    hat: 'x..x..x..x..',
    arpVoice: { ...GLASS, length: 3 },
    leadVoice: { ...BELL, length: 7 },
  },

  // Láva: pílové basy a lesné rohy.
  'lava-1': {
    tempo: 130,
    key: -2,
    mode: PHRYGIAN,
    chords: [0, 0, 1, -2],
    arp: [0, 0, 7, 0, 4, 0, 8, 7],
    lead: ['0...1.0.....4...', '7...5...4.......'],
    bass: 'x.xxx.x.x.xxx.x.',
    kick: 'X...x...X...x...',
    snare: '....x.......x...',
    hat: '..x...x...x...xx',
    arpVoice: GRIND,
    leadVoice: HORN,
  },
  'lava-2': {
    tempo: 140,
    key: 0,
    mode: AEOLIAN,
    chords: [0, -1, -2, -1],
    arp: [0, 4, 0, 7, 0, 4, 0, 9],
    lead: ['7.7.9...7.4.....', '7.7.9...11......'],
    bass: 'xxoxxxoxxxoxxxox',
    kick: 'X...x...X...x.x.',
    snare: '....x.......x...',
    hat: 'x.xxx.xxx.xxx.xx',
    arpVoice: { ...GRIND, cut: 1500, length: 0.9 },
    leadVoice: { ...HORN, length: 2.4 },
  },
  'lava-3': {
    tempo: 112,
    key: -5,
    mode: PHRYGIAN,
    chords: [0, 1, 0, 2],
    arp: [0, 0, 0, 7, 0, 0, 8, 0, 0, 7, 4, 0],
    lead: ['0.......1...0...', '4.......5...4.1.'],
    bass: 'X..x..x...x..x..',
    kick: 'X.....x...X.....',
    snare: '........X.......',
    hat: 'x...x...x...x.x.',
    arpVoice: { ...GRIND, cut: 800, length: 1.8 },
    leadVoice: { ...HORN, cut: 1100, length: 6 },
  },

  // Kolónia: ostré hranaté tóny ako zo starého stroja.
  'colony-1': {
    tempo: 124,
    key: -5,
    mode: AEOLIAN,
    chords: [0, 2, -1, -2],
    arp: [0, 4, 2, 7, 4, 9, 6, 2],
    lead: ['4...4.2.0...2...', '4...7.6.4.......'],
    bass: 'x...x.x...x.x.x.',
    kick: 'X...x...X...x...',
    snare: '....x..x....x...',
    hat: '..x...x...x...x.',
    arpVoice: CHIP,
    leadVoice: REED,
  },
  'colony-2': {
    tempo: 116,
    key: -3,
    mode: HARMONIC,
    chords: [0, 3, 4, 0],
    // Orloj: tikanie na jednom tóne, ku ktorému sa vracia všetko ostatné.
    arp: [7, 0, 7, 2, 7, 4, 7, 2],
    lead: ['0.2.4.7.4.2.', '0.2.4.9.7...'],
    bass: 'x...x...x...',
    kick: 'X.......x...',
    snare: '....x...x...',
    hat: 'x.x.x.x.x.x.',
    arpVoice: { ...CHIP, cut: 2400, length: 0.8 },
    leadVoice: REED,
  },
  'colony-3': {
    tempo: 136,
    key: -7,
    mode: PHRYGIAN,
    chords: [0, -2, 1, 0],
    arp: [0, 7, 1, 8, 4, 11, 7, 4],
    lead: ['7...8.7.4...7...', '11..9.8.7.......'],
    bass: 'x.x.o.x.x.x.o.xx',
    kick: 'X..xx...X..xx...',
    snare: '....x.......x.x.',
    hat: 'x.x.x.x.x.x.x.xx',
    arpVoice: { ...CHIP, cut: 1900 },
    leadVoice: { ...REED, wave: 'sawtooth', cut: 1700 },
  },

  // Tajné misie: každá úplne inak než jej svet.
  'ice-x': {
    tempo: 84,
    key: 3,
    mode: DORIAN,
    chords: [0, 2, 3, 0],
    arp: [0, 4, 8, 11],
    lead: ['11......9.......', '8.......7.......'],
    bass: 'x...............',
    kick: 'X.........x.....',
    snare: NONE,
    hat: '....x.......x...',
    arpVoice: { ...GLASS, length: 6 },
    leadVoice: { ...BELL, length: 10 },
  },
  'lava-x': {
    tempo: 150,
    key: -4,
    mode: HARMONIC,
    chords: [0, 0, 3, 4],
    arp: [0, 2, 4, 7, 4, 2],
    lead: ['7.9.8.7.6.7.', '4.7.9.8.7...'],
    bass: 'x.xx.xx.xx.x',
    kick: 'X.....x.....',
    snare: '...x.....x..',
    hat: 'x.xx.xx.xx.x',
    arpVoice: { ...GRIND, cut: 1700 },
    leadVoice: { ...HORN, length: 1.8 },
  },
  'colony-x': {
    tempo: 104,
    key: 2,
    mode: DORIAN,
    chords: [0, -1, 3, 2],
    arp: [0, 4, 7, 4, 9, 7, 4, 7, 2, 7],
    lead: ['4..7..6.4...2...', '4..7..8.9.......'],
    bass: 'x..x....x..x..o.',
    kick: 'X.....x.X.......',
    snare: '....X.......X...',
    hat: 'x.xxx.xxx.xxx.xx',
    arpVoice: { ...CHIP, wave: 'triangle', cut: 2600, volume: 0.09 },
    leadVoice: REED,
  },
} satisfies Record<string, Song>;
export type SongId = keyof typeof SONGS;

/** Stupeň stupnice na poltóny od A1. */
export function pitch({ key, mode }: Song, degree: number): number {
  const octave = Math.floor(degree / 7);
  return key + mode[degree - octave * 7]! + octave * 12;
}
/** Melódia je zapísaná po osminách: číslo je tón, za ním bodky ako ticho. Dvojciferné číslo zaberá dve miesta. */
export function phrase(lead: string): (number | null)[] {
  return lead.split('').map((char, i) => {
    if (char === '.' || (/\d/.test(lead[i - 1] ?? '.') && char !== '.')) return null;
    return parseInt(lead.slice(i), 10);
  });
}

/** Koľko je toho na obrazovke; slabý stroj má okolo 2, delová loď 5, boss je nekonečno. */
export function crowd(f: Flight): number {
  if (f.state !== 'flying') return 0;
  let load = 0;
  for (const e of f.enemies) {
    if (ENEMIES[e.kind].phases) return Infinity;
    if (Math.abs(e.y) < FIELD.y) load += Math.sqrt(ENEMIES[e.kind].xp);
  }
  return load;
}

/** Tempo pri bossovi ako násobok tempa skladby. Vlny menia len nástroje: keď menili aj tempo, hudba bola miestami prirýchla. */
export const BOSS_PACE = 1.06;
/** Nástroje pribúdajú hneď, ubúdajú až po chvíli, inak by medzi vlnami kolísala. Rýchlosti sú za sekundu. */
export const MOOD = { rise: 0.7, hold: 1.2, fall: 0.35 } as const;
/**
 * Pokoj a boj sa merajú oproti tomu, čo je v tomto lete bežné (`memory` sekúnd dozadu). Pevná hranica nestačila:
 * slabej lodi sa stroje hromadia a hudba išla stále naplno, silná loď ju zas nikdy nerozbehla.
 */
const USUAL = { start: 9, least: 7, most: 32, memory: 20, calm: 0.45, full: 1.5 } as const;

export interface Mood {
  /** 0 je pokoj, 1 plný boj. Podľa toho hudba pridá nástroje. */
  heat: number;
  /** Ako dlho je na obrazovke menej, než hudba práve hrá. */
  quiet: number;
  usual: number;
}
export const newMood = (): Mood => ({ heat: 0, quiet: 0, usual: USUAL.start });

export function settleMood(mood: Mood, load: number, dt: number) {
  const usual = Math.max(USUAL.least, Math.min(USUAL.most, mood.usual));
  const goal =
    load === Infinity
      ? 1
      : Math.max(0, Math.min(1, (load / usual - USUAL.calm) / (USUAL.full - USUAL.calm)));
  if (load < Infinity) mood.usual += (load - mood.usual) * Math.min(1, dt / USUAL.memory);
  if (goal >= mood.heat) {
    mood.quiet = 0;
    mood.heat = Math.min(goal, mood.heat + MOOD.rise * dt);
    return;
  }
  mood.quiet += dt;
  if (mood.quiet > MOOD.hold) mood.heat = Math.max(goal, mood.heat - MOOD.fall * dt);
}
