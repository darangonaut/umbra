import type { Rule, WorldId } from '@/game/campaign';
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
import { MOD, type ModId } from '@/game/endless';
import { BOON, type Paint } from '@/game/pilot';
import { RELIC, type RelicId } from '@/game/relics';
import {
  PERK,
  SETS,
  type SetId,
  type SetPerk,
  type Perk,
  type Special,
  type Stat,
} from '@/game/stats';
import { language, t } from './lang';

const slovak = language === 'sk';
const decimal = (value: number | string) => (slovak ? `${value}`.replace('.', ',') : `${value}`);
export const percent = (value: number | string) => decimal(value) + (slovak ? '\u00a0%' : '%');
const pc = (value: number) => percent(Math.round(value * 1000) / 10);
export const plus = (value: number) => `+${pc(value)}`;
/** Veľké čísla skracuje: 12,4 tis. */
export function short(value: number): string {
  if (value < 10000) return Math.round(value).toLocaleString(slovak ? 'sk-SK' : 'en-US');
  const [n, unit] =
    value < 1e6 ? [value / 1e3, slovak ? ' tis.' : 'k'] : [value / 1e6, slovak ? ' mil.' : 'M'];
  return decimal(n.toFixed(n < 100 ? 1 : 0)) + unit;
}
/** 1 bod, 2 body, 5 bodov */
export const count = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

export const DIFFICULTY = [t`Normálna`, t`Ťažká`, t`Peklo`, t`Priepasť`];
/** Čím sa obťažnosť líši okrem čísel. */
export const MORE = [
  '',
  t`Pribudli vlny a boss má nový útok hneď od začiatku.`,
  t`Vĺn je ešte viac, velitelia majú dve vlastnosti a boss pritvrdí v druhej fáze.`,
  t`Najviac vĺn a boss má nový útok v každej fáze.`,
];
/** Čo pilot zistil; ukáže sa po prvom splnení. */
export const AFTER: Record<string, string> = {
  'ice-1': t`Základňa je prázdna a rozobratá na kusy. Neurobili to ľudia.`,
  'ice-2': t`Za mínami vedú stopy k poslednému krytu. Niečo veľké k nemu práve kope.`,
  'ice-3': t`V kryte prežilo dvadsaťsedem ľudí. Stroj dostával príkazy z Pyry.`,
  'lava-1': t`Signál strojom neradí, čo stavať. Pýta si od nich materiál.`,
  'lava-2': t`Na nákladných lodiach boli steny domov aj s obrazmi.`,
  'lava-3': t`Pec zhasla. Nové stroje však mali na trupe značku Tisy.`,
  'colony-1': t`V oknách nikto nebol. Svetlá zapínali stroje, aby niekoho prilákali.`,
  'colony-2': t`Pod mestom počuť jeden motor, ktorý nikdy neutíchne.`,
  'ice-x': t`V trhline stáli stovky strojov s rovnakou značkou. Niekto ich sem uložil dávno pred poplachom.`,
  'lava-x': t`Pod Pyrou beží zdroj, ktorý ľudia nikdy nezapli. Signál sa napája z neho.`,
  'colony-x': t`V skladoch boli hračky, fotky a zošity, všetko úhľadne očíslované.`,
};
export const WORLD: Record<WorldId, string> = {
  ice: t`Ľadový mesiac Selna`,
  lava: t`Lávové polia Pyry`,
  colony: t`Mŕtva kolónia Tisa`,
};
export const MISSION: Record<string, [name: string, text: string]> = {
  'ice-1': [
    t`Ticho v éteri`,
    t`Základňa na Selne sa tri dni neozvala. Preleť údolím a zisti, čo tam zostalo.`,
  ],
  'ice-2': [
    t`Pole mín`,
    t`Stroje, ktoré mali ťažiť ľad, teraz rozoberajú základňu. Údolie za sebou zamínovali.`,
  ],
  'ice-3': [
    t`Ľadoborec`,
    t`Ťažný stroj veľký ako dom si razí cestu k poslednému obývanému krytu. Zastav ho.`,
  ],
  'lava-1': [
    t`Horúca stopa`,
    t`Signál, ktorý strojom velí, ide z Pyry. Drž sa nad lávou a sleduj ho.`,
  ],
  'lava-2': [
    t`Zásobovacia trasa`,
    t`Materiál z kolónií tu tavia na nové stroje. Preruš im prísun.`,
  ],
  'lava-3': [
    t`Taviareň`,
    t`Všetko z rozobratých kolónií končí v jednej peci. Najprv zlikviduj bočné výpuste.`,
  ],
  'colony-1': [
    t`Svetlá v oknách`,
    t`Tisa je dvadsať rokov prázdna, no v oknách sa svieti. Niekto tam stroje znovu zapol.`,
  ],
  'colony-2': [
    t`Hlboký prelet`,
    t`Obrana hustne, si blízko. Lietadlové lode vypúšťajú stíhačky bez prestávky.`,
  ],
  'ice-x': [
    t`Spiaca trhlina`,
    t`Pod ľadom vedie trhlina plná strojov, ktoré reagujú na výstrely. Preleť ju potichu.`,
  ],
  'lava-x': [
    t`Srdce Pyry`,
    t`Magnetické pole pod Pyrou napája Taviareň. Leť dolu a pozri sa, odkiaľ ide.`,
  ],
  'colony-x': [
    t`Zabudnuté sklady`,
    t`Sem stroje zvážali, čo v Tise pobrali. Rozstrieľaj sklady skôr, než ich odvezú.`,
  ],
  'colony-3': [
    t`Matka`,
    t`Riadiaci stroj, ktorý kedysi stavali na pomoc osadníkom. Odvtedy stavia už len sám seba.`,
  ],
};
export const HAZARD: Record<string, string> = {
  'ice-1': t`Keď je striel priveľa, nova ich zmaže a zraní všetko naokolo: medzerník alebo ikona vľavo dole. Do červeného kruhu dopadne granát. Delá na zemi pália, kým ich nezničíš.`,
  'ice-2': t`Míny vybuchnú, keď sa k nim priblížiš, a zostrelená mína vystrelí do kruhu. Vietor znáša loď aj strely.`,
  'ice-3': t`Ľad praská. Z kruhov uhni, kým sa zaplnia.`,
  'lava-1': t`Zem vybuchuje. Kruhy ublížia aj nepriateľom.`,
  'lava-2': t`Trasu strážia delá na zemi, znič ich skôr, než ťa zamerajú. Nákladné lode sú plné kreditov, ale ujdú.`,
  'lava-3': t`Lávové jazero vybuchuje často, stále sa hýb. Laserové ploty zhasnú, keď zničíš elektráreň pred nimi.`,
  'colony-1': t`Prúd ide len do laserových plotov. Znič elektráreň pred plotom a zhasne, inak preleť úzkou medzerou.`,
  'colony-2': t`Mestom prechádzajú laserové brány, preleť medzerou. V strede čaká mínové pole.`,
  'ice-x': t`Zbrane sú vypnuté. Uhýbaj a prežij, máš len novu.`,
  'lava-x': t`Štít tu nefunguje, zbrane však majú dvojnásobnú silu.`,
  'colony-x': t`Ciele na zemi dajú trojnásobok kreditov. Nádrž zničí aj sklady vedľa seba.`,
  'colony-3': t`Úľ strážia laserové ploty a delá. Každý plot má svoju elektráreň, bez nej zhasne.`,
};
/** Trvalá odmena za tajnú misiu pri danom počte splnených obťažností. */
export const boon = (rule: Rule, tier: number): string => {
  switch (rule) {
    case 'silent':
      return tier > 1
        ? t`o jednu novu viac v každom lete a nova silnejšia o ${pc(BOON.silent.power(tier))}`
        : t`o jednu novu viac v každom lete`;
    case 'bare':
      return t`keď sa štít zrúti, zbrane sú na ${BOON.bare.time(tier)} s silnejšie o ${pc(BOON.bare.boost)}`;
    case 'plunder':
      return t`ciele na zemi dajú o ${pc(BOON.plunder.credits(tier))} viac kreditov a sklady častejšie nález`;
  }
};
/** Čo za tajnými misiami bolo; vidno po porazení Matky, keď sú splnené všetky tri. */
export const TRUTH = [
  t`Stopy z tajných misií do seba zapadli. Matku nezapol človek.`,
  t`Keď pred dvadsiatimi rokmi odišli z Tisy poslední ľudia, dostala príkaz postarať sa o ich veci, kým sa vrátia. Čakala, počítala hračky a zošity a nikto neprišiel. Nakoniec začala zvážať domov všetko, čo patrilo ľuďom, z každej kolónie, na ktorú dosiahla.`,
  t`Svetlá v oknách nemali nikoho nalákať. Mali ukázať, že je doma.`,
];
export const PAINT: Record<Paint, string> = {
  plain: t`Biely`,
  violet: t`Fialový`,
  frost: t`Ľadový`,
  moss: t`Machový`,
  gold: t`Zlatý`,
};
/** Úpravy v nekonečnom lete: čo dajú a čo vezmú. */
export const MOD_TEXT: Record<ModId, { name: string; good: string; bad: string }> = {
  ricochet: {
    name: t`Odrazy`,
    good: t`strely sa raz odrazia od okraja`,
    bad: t`štít slabší o ${pc(MOD.ricochet.shield)}`,
  },
  finder: {
    name: t`Hľadač`,
    good: t`šanca na nález ${plus(MOD.finder.loot)}`,
    bad: t`nepriatelia sú rýchlejší o ${pc(MOD.finder.foeSpeed)}`,
  },
  glass: {
    name: t`Sklenené delo`,
    good: t`zbrane silnejšie o ${pc(MOD.glass.power)}`,
    bad: t`trup slabší o ${pc(MOD.glass.hull)}`,
  },
  fortress: {
    name: t`Pevnosť`,
    good: t`štít silnejší o ${pc(MOD.fortress.shield)}`,
    bad: t`loď pomalšia o ${pc(MOD.fortress.speed)}`,
  },
  rapid: {
    name: t`Rýchla paľba`,
    good: t`rýchlosť streľby ${plus(MOD.rapid.rate)}`,
    bad: t`energia sa obnovuje o ${pc(MOD.rapid.energy)} pomalšie`,
  },
  sharp: {
    name: t`Ostré oko`,
    good: t`šanca na kritický zásah ${plus(MOD.sharp.crit)}`,
    bad: t`nepriateľské strely rýchlejšie o ${pc(MOD.sharp.foeShots)}`,
  },
  novas: {
    name: t`Zásoba nov`,
    good: t`po každom úseku ${MOD.novas.bombs} novy navyše`,
    bad: t`štít sa obnovuje o ${pc(MOD.novas.regen)} pomalšie`,
  },
  brittle: {
    name: t`Krehký roj`,
    good: t`nepriatelia vydržia o ${pc(MOD.brittle.foeHp)} menej`,
    bad: t`nepriatelia strieľajú o ${pc(MOD.brittle.foeFire)} častejšie`,
  },
  medic: {
    name: t`Poľná oprava`,
    good: t`trup sa po každom úseku opraví celý`,
    bad: t`trup slabší o ${pc(MOD.medic.hull)}`,
  },
  hunter: {
    name: t`Lovec bossov`,
    good: t`poškodenie bossov ${plus(MOD.hunter.boss)}`,
    bad: t`nepriatelia vydržia o ${pc(MOD.hunter.foeHp)} viac`,
  },
  thick: {
    name: t`Hustý vzduch`,
    good: t`nepriateľské strely pomalšie o ${pc(MOD.thick.foeShots)}`,
    bad: t`loď pomalšia o ${pc(MOD.thick.speed)}`,
  },
  twin: {
    name: t`Dvojník`,
    good: t`vedľa teba letí druhá loď a strieľa prednou zbraňou`,
    bad: t`nepriatelia strieľajú o ${pc(MOD.twin.foeFire)} častejšie`,
  },
};
export const BOSS: Partial<Record<EnemyKind, string>> = {
  talon: t`Dravec`,
  convoy: t`Konvoj`,
  orloj: t`Orloj`,
  icebreaker: t`Ľadoborec`,
  smelter: t`Taviareň`,
  mother: t`Matka`,
  collector: t`Zberač`,
  rampart: t`Hradba`,
  echo: t`Dvojník`,
  borer: t`Hlbinár`,
  conductor: t`Dirigent`,
  gemini: t`Blíženci`,
  weaver: t`Tkáč`,
  magnet: t`Magnet`,
  swarm: t`Roj`,
  timeless: t`Bezčas`,
};
const times = (value: number) => short(Math.round(value * 10) / 10);
/** Názov reliktu a čo robí na danom stupni; sila je násobok poškodenia prednej zbrane za sekundu. */
export const RELIC_TEXT: Record<RelicId, [name: string, text: (tier: number) => string]> = {
  talon: [
    t`Pazúr`,
    (tier) =>
      t`Prudký úskok v smere letu. Nič ťa pri ňom nezraní a všetko v ceste zasiahne silou ${times(RELIC.talon.power(tier))} sekundy paľby.`,
  ],
  icebreaker: [
    t`Ľadové jadro`,
    (tier) =>
      t`Zmrazí strely do vzdialenosti ${RELIC.icebreaker.radius(tier)} a pošle ich späť. Stroje nablízku spomalí.`,
  ],
  convoy: [
    t`Spriahlo`,
    (tier) =>
      t`Na ${RELIC.convoy.time(tier)} sekúnd za tebou letia tri vagóny a strieľajú silou ${pc(RELIC.convoy.power(tier))} prednej zbrane.`,
  ],
  smelter: [
    t`Žeravá pec`,
    (tier) =>
      t`Kým držíš tlačidlo, páli široký lúč silou ${pc(RELIC.smelter.power(tier))} prednej zbrane, najviac ${times(RELIC.smelter.time)} sekundy.`,
  ],
  orloj: [
    t`Kyvadlo`,
    (tier) => t`Spomalí nepriateľov aj ich strely, trvá ${times(RELIC.orloj.time(tier))} s.`,
  ],
  mother: [
    t`Materské znamenie`,
    (tier) =>
      t`Najviac ${RELIC.mother.count(tier)} slabších strojov prejde na ${RELIC.mother.time} sekúnd k tebe. Ak žiadne nie sú, dva priletia.`,
  ],
};
/** Rada pri príchode bossa, ktorý sa správa inak než ostatní. */
export const BOSS_HINT: Partial<Record<EnemyKind, string>> = {
  talon: t`Keď sa rozsvieti dráha, uhni do strany`,
  convoy: t`Najprv odstreľ vagóny`,
  orloj: t`Triafaj medzi pláty`,
  collector: t`Odstreľ mu zbrane a páľ, kým siaha po nových`,
  rampart: t`Prestrieľaj hrdzavý diel a preleť dierou`,
  echo: t`Letí zrkadlovo, naveď ho do výbuchov zo zeme`,
  borer: t`Uteč z kruhu a triafaj ho, kým je hore`,
  conductor: t`Drony strieľajú do rytmu, bez nich je sám`,
  gemini: t`Znič oboch krátko po sebe, inak sa opravia`,
  weaver: t`Zostreľ uzol a vlákna z neho zhasnú`,
  magnet: t`Odolaj ťahu a zostreľuj šrot, kým ho nevymrští`,
  swarm: t`Fialové jadro je jeho slabina`,
  timeless: t`Zastavené strely zostreľuj, potom poletia na teba`,
};
export const TRAIT: Record<Trait, string> = {
  fast: t`rýchly`,
  tough: t`odolný`,
  furious: t`zúrivý`,
  volatile: t`výbušný`,
};

export const RARITY: Record<Rarity, string> = {
  0: t`Bežné`,
  1: t`Kvalitné`,
  2: t`Vzácne`,
  3: t`Epické`,
  4: t`Legendárne`,
  5: t`Mýtické`,
};
export const SLOT: Record<Slot, string> = {
  front: t`Predná zbraň`,
  rear: t`Zadná zbraň`,
  left: t`Ľavý modul`,
  right: t`Pravý modul`,
  shield: t`Štít`,
  generator: t`Generátor`,
  hull: t`Trup`,
};
export const KIND: Record<Kind, string> = {
  front: t`Predná zbraň`,
  rear: t`Zadná zbraň`,
  module: t`Bočný modul`,
  shield: t`Štít`,
  generator: t`Generátor`,
  hull: t`Trup`,
};
export const BASE: Record<BaseId, [name: string, text: string]> = {
  pulse: [t`Impulzné delo`, t`Rovné presné strely. S vylepšením ich pribúda.`],
  fan: [t`Vejár`, t`Strieľa do šírky. Zblízka najviac poškodenia.`],
  lance: [t`Rezač`, t`Prestrelí všetko, čo stojí v rade.`],
  plasma: [t`Plazma`, t`Pomalé gule, ktoré vybuchnú a zasiahnu aj okolie.`],
  arc: [t`Oblúk`, t`Blesk si cieľ nájde sám a preskočí na ďalších.`],
  flank: [t`Bočné delá`, t`Jeden pár striel ide dopredu, druhý šikmo do strán.`],
  tail: [
    t`Chvostovka`,
    t`Strieľa po tom, čo ťa obletelo. Keď za tebou nikto nie je, páli slabšie dopredu.`,
  ],
  seeker: [t`Navádzané rakety`, t`Samy hľadajú najbližší cieľ.`],
  wave: [t`Vlnomet`, t`Dve strely sa vlnia pred loďou a preletia jedným cieľom.`],
  drone: [t`Dron`, t`Letí vedľa teba a strieľa dopredu.`],
  turret: [t`Vežička`, t`Sama mieri na najbližšieho nepriateľa.`],
  pod: [t`Raketnica`, t`Každé dve sekundy vypustí tri výbušné rakety.`],
  guard: [t`Strážca`, t`Krúži okolo lode a chytá strely.`],
  veil: [t`Závoj`, t`Menší štít, ktorý sa rýchlo obnoví.`],
  wall: [t`Hradba`, t`Veľký štít, obnovuje sa pomaly.`],
  reactor: [t`Reaktor`, t`Silný stály prúd, malá zásoba.`],
  capacitor: [t`Kondenzátor`, t`Slabší prúd, ale veľká zásoba na dlhú paľbu.`],
  swift: [t`Lastovička`, t`Rýchly a ľahký trup.`],
  falcon: [t`Sokol`, t`Vyvážený trup.`],
  anvil: [t`Nákova`, t`Ťažký trup, veľa znesie, ale je pomalší.`],
};
const AIM = { self: t`sama`, hand: t`ručne`, orbit: t`krúži okolo lode` };
const HITS = { one: t`jeden cieľ`, more: t`viac cieľov`, wide: t`široký záber` };
/** Ako zbraň mieri a čo zasiahne; samotné poškodenie podceňuje tie, ktoré mieria samy alebo zasiahnu viac cieľov. */
export const HANDLING: Partial<Record<BaseId, [aim: string, hits: string]>> = {
  pulse: [AIM.hand, HITS.one],
  fan: [AIM.hand, HITS.wide],
  lance: [AIM.hand, HITS.more],
  plasma: [AIM.hand, HITS.more],
  arc: [AIM.self, HITS.more],
  flank: [AIM.hand, HITS.wide],
  tail: [AIM.hand, HITS.one],
  seeker: [AIM.self, HITS.one],
  wave: [AIM.hand, HITS.more],
  drone: [AIM.hand, HITS.one],
  turret: [AIM.self, HITS.one],
  pod: [AIM.self, HITS.more],
  guard: [AIM.orbit, HITS.more],
};
export const STAT: Record<Stat, string> = {
  damage: t`poškodenie`,
  rate: t`rýchlosť streľby`,
  crit: t`šanca na kritický zásah`,
  critDamage: t`sila kritických zásahov`,
  front: t`poškodenie prednej zbrane`,
  rear: t`poškodenie zadnej zbrane`,
  module: t`poškodenie modulov`,
  boss: t`poškodenie bossov`,
  hull: t`trup`,
  armor: t`pancier`,
  shield: t`štít`,
  shieldRegen: t`obnova štítu`,
  energy: t`energia`,
  speed: t`rýchlosť lode`,
  magnet: t`dosah zberu`,
  xp: t`skúsenosti`,
  credits: t`kredity`,
  loot: t`šanca na nález a jeho vzácnosť`,
};
/** Názov sady a čo dajú štyri kusy; bonus za dva sa číta zo `SETS`. */
export const SET: Record<SetId, [name: string, four: string]> = {
  furnace: [
    t`Srdce pece`,
    t`zničený stroj vybuchne a zraní okolie za ${pc(PERK.chain)} sekundovej sily prednej zbrane`,
  ],
  night: [t`Nočná zmena`, t`každých ${PERK.reloadKills} zničených strojov pridá novu`],
  hive: [t`Roj z Tisy`, t`moduly strieľajú o ${pc(PERK.salvo)} rýchlejšie za rovnakú energiu`],
  ice: [
    t`Ľadová kôra`,
    t`raz za ${PERK.crustEvery} sekúnd úder, ktorý zlomí štít, trup nezraní a na sekundu si nezraniteľný`,
  ],
};
export const setTwo = (id: SetId) => {
  const [stat, value] = Object.entries(SETS[id].two)[0] as [Stat, number];
  return `${plus(value)} ${STAT[stat]}`;
};
export const SPECIAL: Record<Special, [name: string, text: string]> = {
  fork: [t`Rozsievač`, t`Zničený nepriateľ vypustí dve navádzané iskry.`],
  leech: [t`Pijavica`, t`Každý zničený nepriateľ opraví ${pc(PERK.leech)} trupu.`],
  recharge: [t`Kovadlina`, t`Každých ${PERK.recharge} sekúnd pribudne jedna nova.`],
  frost: [t`Námraza`, t`Zasiahnutí nepriatelia sú o ${pc(PERK.frost)} pomalší.`],
  greed: [t`Chamtivosť`, t`Každý zobratý kredit obnoví ${pc(PERK.greed)} štítu.`],
  halo: [t`Svätožiara`, t`Každých ${PERK.haloEvery} sekúnd zmaže strely okolo lode.`],
};

const PERK_TEXT: Record<Exclude<Perk, Special | SetPerk>, [name: string, text: string]> = {
  opener: [
    t`Prvý úder`,
    t`${plus(PERK.opener)} poškodenie nepriateľom, ktorí ešte nie sú zranení.`,
  ],
  finisher: [
    t`Dorážka`,
    t`${plus(PERK.finisher)} poškodenie nepriateľom pod ${pc(PERK.finisherBelow)} života.`,
  ],
  piercing: [
    t`Prierazné strely`,
    t`Každá ${PERK.piercingEvery}. salva prednej zbrane prestrelí ďalšie dva ciele. Oblúk vtedy preskočí o dva ciele ďalej, Rezač dá o polovicu väčšie poškodenie.`,
  ],
  heated: [
    t`Rozohriate hlavne`,
    t`Po ${PERK.heatedAfter} sekundách súvislej paľby ${plus(PERK.heated)} rýchlosť streľby.`,
  ],
  streak: [
    t`Séria`,
    t`Každý zničený nepriateľ pridá ${pc(PERK.streak)} poškodenia na ${PERK.streakTime} sekundy, najviac ${PERK.streakMax}-krát.`,
  ],
  rage: [t`Zúrivosť`, t`${plus(PERK.rage)} poškodenie, kým máš menej než polovicu trupu.`],
  shrapnel: [
    t`Črepiny`,
    t`Kritický zásah vybuchne a zasiahne okolie za ${pc(PERK.shrapnel)} poškodenia.`,
  ],
  warlord: [t`Vojvodca`, t`Raz za sekundu spôsobí jeden zásah ${PERK.warlord}-násobné poškodenie.`],
  thunder: [
    t`Hromobitie`,
    t`Každých 1,5 sekundy udrie blesk do ${PERK.thunderTargets} nepriateľov.`,
  ],
  bumper: [t`Nárazník`, t`Zrážky bolia o ${pc(PERK.bumper)} menej.`],
  salvage: [t`Zber šrotu`, t`Každý zničený nepriateľ opraví ${pc(PERK.salvage)} trupu.`],
  quickShield: [
    t`Rýchly reštart`,
    t`Štít sa po zásahu začne obnovovať o ${pc(PERK.quickShield)} skôr.`,
  ],
  plating: [t`Vrstvený pancier`, t`Strely spôsobia o ${pc(PERK.plating)} menej poškodenia.`],
  dodge: [t`Šťastný manéver`, t`${pc(PERK.dodge)} šanca, že ti strela neublíži.`],
  burst: [
    t`Posledný záchvev`,
    t`Keď sa štít zrúti, zmaže strely naokolo. Najviac raz za ${PERK.burstEvery} sekúnd.`,
  ],
  bulkhead: [
    t`Prepážky`,
    t`Pod ${pc(PERK.bulkheadBelow)} trupu máš ${plus(PERK.bulkhead)} pancier.`,
  ],
  mirror: [t`Zrkadlo`, t`Štít vráti ${pc(PERK.mirror)} striel späť.`],
  nanites: [t`Nanoboti`, t`Trup sa opravuje o ${pc(PERK.nanites)} za sekundu.`],
  afterglow: [
    t`Dozvuk`,
    t`Po zásahu trupu si o ${decimal(PERK.afterglow)} sekundy dlhšie nezraniteľný.`,
  ],
  lastHope: [t`Posledná nádej`, t`Raz za misiu prežiješ zničenie s ${pc(PERK.lastHope)} trupu.`],
  bastion: [t`Bašta`, t`${plus(PERK.bastion)} štít a jeho obnovu nepreruší ani zásah.`],
  siphon: [t`Odsávanie`, t`Každý zničený nepriateľ vráti ${PERK.siphon} jednotky energie.`],
  spareBomb: [t`Nova navyše`, t`Do každej misie letíš o jednu novu viac.`],
  bigBomb: [t`Ťažká nova`, t`Nova spôsobí ${plus(PERK.bigBomb)} poškodenie.`],
  graze: [t`Tesný prelet`, t`Strela, ktorá ťa tesne minie, ti doplní energiu.`],
  overcharge: [t`Preťaženie`, t`S takmer plnou energiou ${plus(PERK.overcharge)} poškodenie.`],
  calm: [t`Pokojná hlava`, t`Nepriateľské strely letia o ${pc(PERK.calm)} pomalšie.`],
  twin: [
    t`Dvojča`,
    t`Vedľa teba letí prízrak a opakuje prednú zbraň za ${pc(PERK.twin)} poškodenia.`,
  ],
  timeBubble: [
    t`Časová bublina`,
    t`Zásah trupu na ${decimal(PERK.timeBubble)} sekundy spomalí všetko okolo. Najviac raz za ${PERK.timeBubbleEvery} sekúnd.`,
  ],
};
const BONUS_NAME: Partial<Record<Stat, string>> = {
  damage: t`Hrubá sila`,
  crit: t`Presná muška`,
  rate: t`Ľahká spúšť`,
  critDamage: t`Slabé miesto`,
  front: t`Hlavný kaliber`,
  rear: t`Krytý chrbát`,
  boss: t`Lovec obrov`,
  hull: t`Pevný rám`,
  shield: t`Hustejšie pole`,
  armor: t`Kalená oceľ`,
  shieldRegen: t`Studené cievky`,
  energy: t`Čisté palivo`,
  magnet: t`Magnet`,
  credits: t`Obchodník`,
  xp: t`Zápisník pilota`,
  module: t`Zohraná letka`,
  loot: t`Dobrý nos`,
  speed: t`Vyladený motor`,
};
export function masteryText(one: Mastery): [name: string, text: string] {
  if (one.perk) return PERK_TEXT[one.perk as Exclude<Perk, Special | SetPerk>];
  const [stat, value] = Object.entries(one.bonus!)[0] as [Stat, number];
  const name = one.branch === 'tech' && one.row === 3 ? t`Druhé jadro` : BONUS_NAME[stat]!;
  return [name, `${plus(value)} ${STAT[stat]}.`];
}
export const BRANCH: Record<Branch, string> = {
  weapons: t`Zbrane`,
  defense: t`Obrana`,
  tech: t`Technika`,
};
export const PROBLEM: Record<MasteryProblem, string> = {
  owned: t`Už ju máš.`,
  points: t`Nemáš voľný bod.`,
  level: t`Tento rad sa otvorí neskôr.`,
  previous: t`Najprv vezmi niečo z radu nad ňou.`,
  branches: t`Môžeš mať najviac dve vetvy.`,
  top: t`Z posledného radu si môžeš vybrať len jednu.`,
};

/** Hlavné čísla kusu výbavy. */
export function numbers(item: Item): [label: string, value: number][] {
  const s = spec(item.base);
  const scale = itemScale(item);
  if (s.gun)
    return [
      [t`Poškodenie za sekundu`, s.gun.dps * scale],
      [t`Odber energie`, s.gun.draw * drawScale(item)],
    ];
  if (s.shield)
    return [
      [t`Štít`, s.shield.size * scale],
      [t`Obnova za sekundu`, s.shield.regen * scale],
    ];
  if (s.generator) {
    const flow = flowScale(item);
    return [
      [t`Prúd za sekundu`, s.generator.regen * flow],
      [t`Zásoba`, s.generator.pool * flow],
    ];
  }
  return [
    [t`Trup`, s.hull!.size * scale],
    [t`Rýchlosť`, s.hull!.speed * 100],
  ];
}
export const itemName = (item: Item) =>
  BASE[item.base][0] + (item.special ? t` „${SPECIAL[item.special][0]}“` : '');
export const slotKind = (slot: Slot) => KIND[kindOf(slot)];
