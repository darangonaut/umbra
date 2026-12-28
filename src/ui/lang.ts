import translations from './translations.json' with { type: 'json' };

export type Language = 'sk' | 'en';
const KEY = 'umbra-language';

function detect(): Language {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'sk' || stored === 'en') return stored;
  } catch {
    // Zakázané úložisko alebo test bez prehliadača.
  }
  if (typeof document === 'undefined') return 'sk';
  // Česky hra nie je a slovenčine Česi rozumejú.
  const own = navigator.languages.map((one) => one.slice(0, 2));
  return own.find((one) => ['sk', 'cs', 'en'].includes(one))?.match(/sk|cs/) ? 'sk' : 'en';
}

export const language = detect();

/** Texty sa skladajú už pri načítaní stránky, preto sa po zmene jazyka načíta znova. */
export function setLanguage(next: Language) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    return;
  }
  location.reload();
}

const ENGLISH: Record<string, string> = translations;

/** Kľúč je slovenský text, hodnoty sú v ňom ako `{0}`, `{1}`. Preklad ich smie prehodiť. */
export function t(parts: TemplateStringsArray, ...values: (string | number)[]): string {
  const key = parts.reduce((text, part, i) => `${text}{${i - 1}}${part}`);
  const text = language === 'sk' ? key : (ENGLISH[key] ?? key);
  return text.replace(/\{(\d+)\}/g, (_, i: string) => String(values[Number(i)]));
}
