import type { WorldId } from '@/game/campaign';
import type { EnemyKind, Trait } from '@/game/enemies';
import {
  kindOf,
  spec,
  type BaseId,
  type Item,
  type Kind,
  type Rarity,
  type Slot,
} from '@/game/items';
import type { Branch, Mastery, MasteryProblem } from '@/game/masteries';
import { drawScale, flowScale, itemScale } from '@/game/items';
import { PERK, type Perk, type Special, type Stat } from '@/game/stats';

const pc = (value: number) => `${Math.round(value * 1000) / 10}`.replace('.', ',') + ' %';
export const plus = (value: number) => `+${pc(value)}`;
/** Veľké čísla skracuje: 12,4 tis. */
export function short(value: number): string {
  if (value < 10000) return Math.round(value).toLocaleString('sk-SK');
  const [n, unit] = value < 1e6 ? [value / 1e3, 'tis.'] : [value / 1e6, 'mil.'];
  return `${n.toFixed(n < 100 ? 1 : 0).replace('.', ',')} ${unit}`;
}
/** 1 bod, 2 body, 5 bodov */
export const count = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

export const DIFFICULTY = ['Normálna', 'Ťažká', 'Peklo', 'Priepasť'];
export const WORLD: Record<WorldId, string> = {
  ice: 'Ľadový mesiac Selna',
  lava: 'Lávové polia Pyry',
  colony: 'Mŕtva kolónia Tisa',
};
export const MISSION: Record<string, [name: string, text: string]> = {
  'ice-1': [
    'Ticho v éteri',
    'Základňa na Selne sa tri dni neozvala. Preleť údolím a zisti, čo tam zostalo.',
  ],
  'ice-2': [
    'Pole mín',
    'Stroje, ktoré mali ťažiť ľad, teraz rozoberajú základňu. Údolie za sebou zamínovali.',
  ],
  'ice-3': [
    'Ľadoborec',
    'Ťažný stroj veľký ako dom si razí cestu k poslednému obývanému krytu. Zastav ho.',
  ],
  'lava-1': [
    'Horúca stopa',
    'Signál, ktorý strojom velí, ide z Pyry. Drž sa nad lávou a sleduj ho.',
  ],
  'lava-2': ['Zásobovacia trasa', 'Materiál z kolónií tu tavia na nové stroje. Preruš im prísun.'],
  'lava-3': [
    'Taviareň',
    'Všetko z rozobratých kolónií končí v jednej peci. Najprv zlikviduj bočné výpuste.',
  ],
  'colony-1': [
    'Svetlá v oknách',
    'Tisa je dvadsať rokov prázdna, no v oknách sa svieti. Niekto tam stroje znovu zapol.',
  ],
  'colony-2': [
    'Hlboký prelet',
    'Obrana hustne, si blízko. Lietadlové lode vypúšťajú stíhačky bez prestávky.',
  ],
  'colony-3': [
    'Matka',
    'Riadiaci stroj, ktorý kedysi stavali na pomoc osadníkom. Odvtedy stavia už len sám seba.',
  ],
};
export const HAZARD: Record<string, string> = {
  'ice-2': 'Snehová búrka: vietor znáša loď aj strely.',
  'ice-3': 'Ľad praská. Z kruhov uhni, kým sa zaplnia.',
  'lava-1': 'Zem vybuchuje. Kruhy ublížia aj nepriateľom.',
  'lava-2': 'Letia tadiaľto nákladné lode plné kreditov. Nestrieľajú, ale ujdú.',
  'lava-3': 'Lávové jazero vybuchuje často, stále sa hýb.',
  'colony-1': 'Výpadok prúdu: vidíš len to, čo svieti.',
  'colony-2': 'Mestom prechádzajú laserové brány, preleť medzerou.',
  'colony-3': 'Úľ ťa skúša zastaviť laserovými bránami.',
};
export const BOSS: Partial<Record<EnemyKind, string>> = {
  icebreaker: 'Ľadoborec',
  smelter: 'Taviareň',
  mother: 'Matka',
};
export const TRAIT: Record<Trait, string> = {
  fast: 'rýchly',
  tough: 'odolný',
  furious: 'zúrivý',
  volatile: 'výbušný',
};

export const RARITY: Record<Rarity, string> = {
  0: 'Bežné',
  1: 'Kvalitné',
  2: 'Vzácne',
  3: 'Epické',
  4: 'Legendárne',
};
export const SLOT: Record<Slot, string> = {
  front: 'Predná zbraň',
  rear: 'Zadná zbraň',
  left: 'Ľavý modul',
  right: 'Pravý modul',
  shield: 'Štít',
  generator: 'Generátor',
  hull: 'Trup',
};
export const KIND: Record<Kind, string> = {
  front: 'Predná zbraň',
  rear: 'Zadná zbraň',
  module: 'Bočný modul',
  shield: 'Štít',
  generator: 'Generátor',
  hull: 'Trup',
};
export const BASE: Record<BaseId, [name: string, text: string]> = {
  pulse: ['Impulzné delo', 'Rovné presné strely. S vylepšením ich pribúda.'],
  fan: ['Vejár', 'Strieľa do šírky. Zblízka najviac poškodenia.'],
  lance: ['Rezač', 'Prestrelí všetko, čo stojí v rade.'],
  plasma: ['Plazma', 'Pomalé gule, ktoré vybuchnú a zasiahnu aj okolie.'],
  arc: ['Oblúk', 'Blesk si cieľ nájde sám a preskočí na ďalších.'],
  flank: ['Bočné delá', 'Kryjú boky, kam predná zbraň nedočiahne.'],
  tail: ['Chvostovka', 'Strieľa dozadu po tom, čo ťa obletelo.'],
  seeker: ['Navádzané rakety', 'Samy hľadajú najbližší cieľ.'],
  wave: ['Vlnomet', 'Dve strely sa vlnia pred loďou a preletia jedným cieľom.'],
  drone: ['Dron', 'Letí vedľa teba a strieľa dopredu.'],
  turret: ['Vežička', 'Sama mieri na najbližšieho nepriateľa.'],
  pod: ['Raketnica', 'Každé dve sekundy vypustí tri výbušné rakety.'],
  guard: ['Strážca', 'Krúži okolo lode a chytá strely.'],
  veil: ['Závoj', 'Menší štít, ktorý sa rýchlo obnoví.'],
  wall: ['Hradba', 'Veľký štít, obnovuje sa pomaly.'],
  reactor: ['Reaktor', 'Silný stály prúd, malá zásoba.'],
  capacitor: ['Kondenzátor', 'Slabší prúd, ale veľká zásoba na dlhú paľbu.'],
  swift: ['Lastovička', 'Rýchly a ľahký trup.'],
  falcon: ['Sokol', 'Vyvážený trup.'],
  anvil: ['Nákova', 'Ťažký trup, veľa znesie, ale je pomalší.'],
};
export const STAT: Record<Stat, string> = {
  damage: 'poškodenie',
  rate: 'rýchlosť streľby',
  crit: 'šanca na kritický zásah',
  critDamage: 'sila kritických zásahov',
  front: 'poškodenie prednej zbrane',
  rear: 'poškodenie zadnej zbrane',
  module: 'poškodenie modulov',
  boss: 'poškodenie bossov',
  hull: 'trup',
  armor: 'pancier',
  shield: 'štít',
  shieldRegen: 'obnova štítu',
  energy: 'energia',
  speed: 'rýchlosť lode',
  magnet: 'dosah zberu',
  xp: 'skúsenosti',
  credits: 'kredity',
  loot: 'šanca na nález a jeho vzácnosť',
};
export const SPECIAL: Record<Special, [name: string, text: string]> = {
  fork: ['Rozsievač', 'Zničený nepriateľ vypustí dve navádzané iskry.'],
  leech: ['Pijavica', `Každý zničený nepriateľ opraví ${pc(PERK.leech)} trupu.`],
  recharge: ['Kovadlina', `Každých ${PERK.recharge} sekúnd pribudne jedna nova.`],
  frost: ['Námraza', `Zasiahnutí nepriatelia sú o ${pc(PERK.frost)} pomalší.`],
  greed: ['Chamtivosť', `Každý zobratý kredit obnoví ${pc(PERK.greed)} štítu.`],
  halo: ['Svätožiara', `Každých ${PERK.haloEvery} sekúnd zmaže strely okolo lode.`],
};

const PERK_TEXT: Record<Exclude<Perk, Special>, [name: string, text: string]> = {
  opener: ['Prvý úder', `${plus(PERK.opener)} poškodenie nepriateľom, ktorí ešte nie sú zranení.`],
  finisher: [
    'Dorážka',
    `${plus(PERK.finisher)} poškodenie nepriateľom pod ${pc(PERK.finisherBelow)} života.`,
  ],
  piercing: [
    'Prierazné strely',
    `Každá ${PERK.piercingEvery}. salva prednej zbrane prestrelí ďalšie dva ciele. Oblúk vtedy preskočí o dva ciele ďalej, Rezač dá o polovicu väčšie poškodenie.`,
  ],
  heated: [
    'Rozohriate hlavne',
    `Po ${PERK.heatedAfter} sekundách súvislej paľby ${plus(PERK.heated)} rýchlosť streľby.`,
  ],
  streak: [
    'Séria',
    `Každý zničený nepriateľ pridá ${pc(PERK.streak)} poškodenia na ${PERK.streakTime} sekundy, najviac ${PERK.streakMax}-krát.`,
  ],
  rage: ['Zúrivosť', `${plus(PERK.rage)} poškodenie, kým máš menej než polovicu trupu.`],
  shrapnel: [
    'Črepiny',
    `Kritický zásah vybuchne a zasiahne okolie za ${pc(PERK.shrapnel)} poškodenia.`,
  ],
  warlord: ['Vojvodca', `Raz za sekundu spôsobí jeden zásah ${PERK.warlord}-násobné poškodenie.`],
  thunder: ['Hromobitie', `Každých 1,5 sekundy udrie blesk do ${PERK.thunderTargets} nepriateľov.`],
  bumper: ['Nárazník', `Zrážky bolia o ${pc(PERK.bumper)} menej.`],
  salvage: ['Zber šrotu', `Každý zničený nepriateľ opraví ${pc(PERK.salvage)} trupu.`],
  quickShield: [
    'Rýchly reštart',
    `Štít sa po zásahu začne obnovovať o ${pc(PERK.quickShield)} skôr.`,
  ],
  plating: ['Vrstvený pancier', `Strely spôsobia o ${pc(PERK.plating)} menej poškodenia.`],
  dodge: ['Šťastný manéver', `${pc(PERK.dodge)} šanca, že ti strela neublíži.`],
  burst: [
    'Posledný záchvev',
    `Keď sa štít zrúti, zmaže strely naokolo. Najviac raz za ${PERK.burstEvery} sekúnd.`,
  ],
  bulkhead: ['Prepážky', `Pod ${pc(PERK.bulkheadBelow)} trupu máš ${plus(PERK.bulkhead)} pancier.`],
  mirror: ['Zrkadlo', `Štít vráti ${pc(PERK.mirror)} striel späť.`],
  nanites: ['Nanoboti', `Trup sa opravuje o ${pc(PERK.nanites)} za sekundu.`],
  afterglow: [
    'Dozvuk',
    `Po zásahu trupu si o ${`${PERK.afterglow}`.replace('.', ',')} sekundy dlhšie nezraniteľný.`,
  ],
  lastHope: ['Posledná nádej', `Raz za misiu prežiješ zničenie s ${pc(PERK.lastHope)} trupu.`],
  bastion: ['Bašta', `${plus(PERK.bastion)} štít a jeho obnovu nepreruší ani zásah.`],
  siphon: ['Odsávanie', `Každý zničený nepriateľ vráti ${PERK.siphon} jednotky energie.`],
  spareBomb: ['Nova navyše', 'Do každej misie letíš o jednu novu viac.'],
  bigBomb: ['Ťažká nova', `Nova spôsobí ${plus(PERK.bigBomb)} poškodenie.`],
  graze: ['Tesný prelet', 'Strela, ktorá ťa tesne minie, ti doplní energiu.'],
  overcharge: ['Preťaženie', `S takmer plnou energiou ${plus(PERK.overcharge)} poškodenie.`],
  calm: ['Pokojná hlava', `Nepriateľské strely letia o ${pc(PERK.calm)} pomalšie.`],
  twin: [
    'Dvojča',
    `Vedľa teba letí prízrak a opakuje prednú zbraň za ${pc(PERK.twin)} poškodenia.`,
  ],
  timeBubble: [
    'Časová bublina',
    `Zásah trupu na ${`${PERK.timeBubble}`.replace('.', ',')} sekundy spomalí všetko okolo. Najviac raz za ${PERK.timeBubbleEvery} sekúnd.`,
  ],
};
const BONUS_NAME: Partial<Record<Stat, string>> = {
  damage: 'Hrubá sila',
  crit: 'Presná muška',
  rate: 'Ľahká spúšť',
  critDamage: 'Slabé miesto',
  front: 'Hlavný kaliber',
  rear: 'Krytý chrbát',
  boss: 'Lovec obrov',
  hull: 'Pevný rám',
  shield: 'Hustejšie pole',
  armor: 'Kalená oceľ',
  shieldRegen: 'Studené cievky',
  energy: 'Čisté palivo',
  magnet: 'Magnet',
  credits: 'Obchodník',
  xp: 'Zápisník pilota',
  module: 'Zohraná letka',
  loot: 'Dobrý nos',
  speed: 'Vyladený motor',
};
export function masteryText(one: Mastery): [name: string, text: string] {
  if (one.perk) return PERK_TEXT[one.perk as Exclude<Perk, Special>];
  const [stat, value] = Object.entries(one.bonus!)[0] as [Stat, number];
  const name = one.branch === 'tech' && one.row === 3 ? 'Druhé jadro' : BONUS_NAME[stat]!;
  return [name, `${plus(value)} ${STAT[stat]}.`];
}
export const BRANCH: Record<Branch, string> = {
  weapons: 'Zbrane',
  defense: 'Obrana',
  tech: 'Technika',
};
export const PROBLEM: Record<MasteryProblem, string> = {
  owned: 'Už ju máš.',
  points: 'Nemáš voľný bod.',
  level: 'Tento rad sa otvorí neskôr.',
  previous: 'Najprv vezmi niečo z radu nad ňou.',
  branches: 'Môžeš mať najviac dve vetvy.',
  top: 'Z posledného radu si môžeš vybrať len jednu.',
};

/** Hlavné čísla kusu výbavy. */
export function numbers(item: Item): [label: string, value: number][] {
  const s = spec(item.base);
  const scale = itemScale(item);
  if (s.gun)
    return [
      ['Poškodenie za sekundu', s.gun.dps * scale],
      ['Odber energie', s.gun.draw * drawScale(item)],
    ];
  if (s.shield)
    return [
      ['Štít', s.shield.size * scale],
      ['Obnova za sekundu', s.shield.regen * scale],
    ];
  if (s.generator) {
    const flow = flowScale(item);
    return [
      ['Prúd za sekundu', s.generator.regen * flow],
      ['Zásoba', s.generator.pool * flow],
    ];
  }
  return [
    ['Trup', s.hull!.size * scale],
    ['Rýchlosť', s.hull!.speed * 100],
  ];
}
export const itemName = (item: Item) =>
  BASE[item.base][0] + (item.special ? ` „${SPECIAL[item.special][0]}“` : '');
export const slotKind = (slot: Slot) => KIND[kindOf(slot)];
