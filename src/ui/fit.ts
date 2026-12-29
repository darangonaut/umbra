import { useSyncExternalStore } from 'react';
import {
  SLOTS,
  advice,
  kindOf,
  rating,
  setCount,
  setTier,
  spec,
  type Item,
  type Slot,
} from '@/game/items';
import type { Pilot } from '@/game/pilot';

export const fits = (item: Item, slot: Slot) => kindOf(slot) === spec(item.base).kind;
/** Kam kus patrí: prázdne miesto, inak to so slabším kusom. */
export const slotFor = (pilot: Pilot, item: Item): Slot =>
  SLOTS.filter((slot) => fits(item, slot)).sort(
    (a, b) =>
      (pilot.gear[a] ? rating(pilot.gear[a]) : 0) - (pilot.gear[b] ? rating(pilot.gear[b]) : 0),
  )[0]!;
/** Rada, či sa kus oplatí na dané miesto namontovať. */
export const mark = (pilot: Pilot, item: Item, slot = slotFor(pilot, item)) => {
  const now = pilot.gear[slot];
  const tip = advice(now, item);
  // Výmena, ktorá rozbije bonus sady, nie je jasné zlepšenie.
  const breaks =
    now?.set &&
    now.set !== item.set &&
    setTier(setCount(pilot.gear, now.set)) >
      setTier(setCount({ ...pilot.gear, [slot]: item }, now.set));
  return tip && breaks ? 'other' : tip;
};

const below = (width: number) => {
  const query = matchMedia(`(max-width: ${width}px)`);
  const watch = (changed: () => void) => {
    query.addEventListener('change', changed);
    return () => query.removeEventListener('change', changed);
  };
  return () => useSyncExternalStore(watch, () => query.matches);
};
/** Na telefóne sa karta kusu v obchode otvára priamo v zozname, na počítači stojí vedľa neho. */
export const useNarrow = below(760);
/** Vedľa lode a skladu už nie je miesto na kartu, vysunie sa cez ne. Hranica je aj v `styles.css`. */
export const useSheet = below(1099);
