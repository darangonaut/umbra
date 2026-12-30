import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BASES, spec, type BaseId } from '@/game/items';
import { HANDLING } from '@/ui/texts';
import translations from '@/ui/translations.json';

const ENGLISH: Record<string, string> = translations;
const SLOVAK = /[áäčďéíĺľňóôŕšťúýž]/i;
/** Texty, ktoré sú v oboch jazykoch rovnaké. */
const SAME = ['Umbra', 'II', 'Esc'];

/** Kľúče všetkých t`…` a texty, ktoré ostali mimo nich. */
function scan() {
  const keys = new Set<string>();
  const bare: string[] = [];
  const files = readdirSync('src/ui').filter((one) => /\.tsx?$/.test(one) && one !== 'lang.ts');
  for (const file of [...files.map((one) => `src/ui/${one}`), 'src/main.tsx']) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    const visit = (node: ts.Node) => {
      if (ts.isTaggedTemplateExpression(node) && node.tag.getText() === 't') {
        const { template } = node;
        if (ts.isTemplateExpression(template)) {
          keys.add(
            template.templateSpans.reduce(
              (text, span, i) => `${text}{${i}}${span.literal.text}`,
              template.head.text,
            ),
          );
          template.templateSpans.forEach((span) => visit(span.expression));
        } else keys.add(template.text);
        return;
      }
      if (ts.isJsxText(node)) {
        const text = node.text.trim();
        if (/\p{L}{2}/u.test(text) && !SAME.includes(text)) bare.push(`${file}: ${text}`);
      } else if (
        (ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node)) &&
        SLOVAK.test(node.text)
      )
        bare.push(`${file}: ${node.text}`);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { keys, bare };
}
const holes = (text: string) => (text.match(/\{\d+\}/g) ?? []).sort().join();

describe('jazyky', () => {
  const { keys, bare } = scan();
  it('každý text má anglický preklad a žiadny preklad nie je navyše', () => {
    expect(keys.size).toBeGreaterThan(200);
    expect([...keys].filter((key) => !ENGLISH[key])).toEqual([]);
    expect(Object.keys(ENGLISH).filter((key) => !keys.has(key))).toEqual([]);
    expect(bare).toEqual([]);
  });
  it('preklad použije všetky hodnoty a neostala v ňom slovenčina', () => {
    const wrong = Object.entries(ENGLISH).filter(
      ([key, one]) => holes(one) !== holes(key) || SLOVAK.test(one),
    );
    expect(wrong).toEqual([]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  it('uložená angličtina platí pre texty aj čísla', async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'en' });
    vi.resetModules();
    const { WORLD, plus, short } = await import('@/ui/texts');
    expect(WORLD.ice).toBe('Ice moon Selna');
    expect([plus(0.085), short(1234), short(12400)]).toEqual(['+8.5%', '1,234', '12.4k']);
  });
});

it('každá zbraň má na karte napísané, ako mieri a čo zasiahne', () => {
  const guns = (Object.keys(BASES) as BaseId[]).filter((id) => spec(id).gun);
  expect(Object.keys(HANDLING).sort()).toEqual(guns.sort());
});
