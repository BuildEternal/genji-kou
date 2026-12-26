import { describe, expect, it } from 'vitest';

// What Stylelint (stylelint.config.js) cannot see in the stylesheets, because it depends on this
// game's own files: that each screen's styles stay inside that screen, and that none are left over.
// How the screens come out in a browser is the work of scripts/check-layout.mjs.

const texts: Record<string, string> = {
  ...import.meta.glob<string>('../src/screens/*.css', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob<string>('../src/shared/*.css', { query: '?raw', import: 'default', eager: true }),
};
/** The stylesheets of src/screens or src/shared: each one's name and its text, without comments. */
const sheets = (folder: 'screens' | 'shared') => Object.entries(texts).filter(([path]) => path.includes(`/${folder}/`))
  .map(([path, css]) => ({ name: path.slice(path.lastIndexOf('/') + 1, -'.css'.length), css: css.replace(/\/\*[\s\S]*?\*\//g, '') }));

/** The outermost rules of some CSS: what is written before each `{`, and what is inside it. */
function rules(css: string): { selector: string; body: string }[] {
  const found = [];
  let depth = 0, from = 0, open = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{' && depth++ === 0) open = i;
    if (css[i] === '}' && --depth === 0) {
      found.push({ selector: css.slice(from, open).trim(), body: css.slice(open + 1, i) });
      from = i + 1;
    }
  }
  return found;
}

/** Why some CSS could reach beyond the screen called `name`, or nothing if it cannot. */
function escapes(name: string, css: string): string[] {
  const own = name === 'popup' ? ['.popup', '.veil'] : [`.${name}`, `.screen-${name}`];
  return rules(css).flatMap(({ selector, body }) => {
    if (selector.startsWith('@keyframes')) return [];
    if (selector.startsWith('@media')) return escapes(name, body);
    if (!own.includes(selector)) return [`"${selector}" is not inside ${own.join(' or ')}`];
    // Inside, & stands for the screen: it has to come first, and not lead to what is beside the screen.
    return [...body.matchAll(/([^{};]*)&([^{};]*)\{/g)].filter(([, before, after]) => !/^\s*$|,\s*$/.test(before) || /^[^\s>,]*\s*[+~]/.test(after) || after.includes('&'))
      .map(([rule]) => `"${rule.trim()}" reaches outside the screen`);
  });
}

describe('stylesheets', () => {
  it('keeps every screen’s styles inside that screen', () => {
    expect(sheets('screens').length).toBeGreaterThan(0);
    for (const { name, css } of sheets('screens')) {
      expect(rules(css), name).not.toEqual([]);
      expect(escapes(name, css), name).toEqual([]);
    }
  });

  it('notices a rule that reaches another screen', () => {
    expect(escapes('reading', '.reading { gap: 1rem; .slip { flex: 1; } &.leaving { opacity: 0; } }\n@keyframes a { to { opacity: 0; } }')).toEqual([]);
    expect(escapes('reading', '.reading { gap: 1rem; } .slip { flex: 1; }')).toHaveLength(1);
    expect(escapes('reading', '@media (width < 40rem) { .reading, .grouping { gap: 1rem; } }')).toHaveLength(1);
    expect(escapes('reading', '.reading { & + .grouping { gap: 1rem; } }')).toHaveLength(1);
    expect(escapes('reading', '.reading { .stage:has(&) .top { gap: 1rem; } }')).toHaveLength(1);
  });

  it('gives each animation its name in one file only', () => {
    // Names of @keyframes are known everywhere, so a second one of the same name would change the first screen.
    const homes = new Map<string, Set<string>>();
    for (const { name, css } of [...sheets('shared'), ...sheets('screens')]) for (const [, animation] of css.matchAll(/@keyframes ([\w-]+)/g)) {
      homes.set(animation, (homes.get(animation) ?? new Set()).add(name));
    }
    expect(homes.size).toBeGreaterThan(0);
    expect([...homes].filter(([, where]) => where.size > 1)).toEqual([]);
  });

  it('loads every shared stylesheet', () => {
    const index = sheets('shared').find(({ name }) => name === 'index')!.css;
    for (const { name } of sheets('shared')) if (name !== 'index') expect(index).toContain(`'./${name}.css'`);
  });

  it('has no styles for a class that the game does not use', () => {
    const code = Object.values(import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true })).join('\n');
    const word = (text: string) => new RegExp(`(?<![\\w-])${text}(?![\\w-])`).test(code);
    // A class such as dye-ai is put together in the code, from `dye-${...}` and 'ai'.
    const known = (name: string) => word(name) || [...name.matchAll(/-/g)].some(({ index }) => code.includes(`${name.slice(0, index)}-\${`) && word(name.slice(index + 1)));
    const classes = new Set([...sheets('shared'), ...sheets('screens')].flatMap(({ css }) => [...css.matchAll(/\.([a-z][\w-]*)(?=[^{};]*\{)/g)].map(([, name]) => name)));
    expect(classes.size).toBeGreaterThan(0);
    expect([...classes].filter(name => !known(name))).toEqual([]);
  });
});
