import { useSyncExternalStore } from 'react';

const query = matchMedia('(max-width: 1099px)');
const watch = (changed: () => void) => {
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};
/** Vedľa lode a skladu už nie je miesto na kartu, vysunie sa cez ne. Hranica je aj v `styles.css`. */
export const useSheet = () => useSyncExternalStore(watch, () => query.matches);
