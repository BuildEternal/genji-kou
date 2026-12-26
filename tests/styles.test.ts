import { describe, expect, it } from 'vitest';

// Mistakes that can be seen in the stylesheets themselves, in every rule of every file. How the
// screens then come out in a browser is the work of scripts/check-layout.mjs.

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

/** One setting: `property: value`, with the selectors around it and the @ rules around those. */
interface Setting { file: string; at: string; selector: string; property: string; value: string; rule: number }

let count = 0;
/** Every setting in some CSS, nested ones too. */
function settings(file: string, css: string, at = '', selector = ''): Setting[] {
  const rule = count++;
  const inner = rules(css);
  const found = inner.flatMap(({ selector: raw, body }) => {
    const head = raw.slice(raw.lastIndexOf(';') + 1).trim().replace(/\s+/g, ' ');
    return head.startsWith('@') ? settings(file, body, `${at} ${head}`.trim(), selector) : settings(file, body, at, `${selector} ${head}`.trim());
  });
  let own = css;
  for (let before = ''; before !== own;) [before, own] = [own, own.replace(/[^;{}]*\{[^{}]*\}/g, '')]; // without the rules inside
  for (const part of own.split(';')) {
    const [, property, value] = /^\s*([\w-]+):\s*([\s\S]+?)\s*$/.exec(part) ?? [];
    if (property) found.push({ file, at, selector, property, value: value.replace(/\s+/g, ' '), rule });
  }
  return found;
}
const everything = [...sheets('shared'), ...sheets('screens')];
const all = everything.flatMap(({ name, css }) => settings(name, css));
const where = ({ file, at, selector, property, value }: Setting) => `${file}: ${at} ${selector} { ${property}: ${value} }`.replace(/ +/g, ' ');

/** The @media rules that choose a layout. Everything that is not a phone is the last one. */
const LAYOUTS = ['(width < 40rem)', '(width >= 40rem) and (height < 38rem)', '(width >= 40rem)'];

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

  it('has one setting on each line', () => {
    for (const { name, css } of everything) expect(css.split('\n').filter(line => /;\s*\S|\{\s*[^\s{}]/.test(line)), name).toEqual([]);
  });

  it('changes with the window only where a layout begins', () => {
    const sized = all.filter(({ at }) => /width|height|aspect/.test(at));
    expect(sized.length).toBeGreaterThan(0);
    // Only the paper of a poem has a size that its own contents follow.
    expect(sized.filter(({ file, at }) => !LAYOUTS.some(layout => at === `@media ${layout}`) && !(at.startsWith('@container') && ['paper', 'popup'].includes(file))).map(where)).toEqual([]);
    // Shares of the window are for how tall a screen or a popup is, not for text, gaps or margins.
    expect(all.filter(({ property, value }) => /\d(d|s|l)?v(w|h|i|b|min|max)\b/.test(value) && !/height$/.test(property)).map(where)).toEqual([]);
  });

  it('uses only the named text sizes', () => {
    const texts = all.filter(({ property }) => /^font(-size)?$/.test(property));
    expect(texts.length).toBeGreaterThan(0);
    const named = /^((italic |[\d ]+ )?var\(--size-\w+\)(\/[\d.]+)?( var\(--(serif|mincho)\))?|inherit|[\d.]+em)$/;
    // Two of a kind: a poem's type follows its paper, and the name of the game on the home screen.
    const special = ({ file, selector }: Setting) => (file === 'paper' && selector === '.sized-poem .slip-body') || (file === 'home' && selector.endsWith('.title-ja'));
    expect(texts.filter(setting => !named.test(setting.value) && !special(setting)).map(where)).toEqual([]);
  });

  it('uses only the named colors', () => {
    const inRoot = ({ file, selector }: Setting) => file === 'base' && selector === ':root';
    expect(all.filter(setting => /#[\da-f]{3,8}\b|\b(rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(/i.test(setting.value) && !inRoot(setting)).map(where)).toEqual([]);
  });

  it('spells every name the same where it is set and where it is used', () => {
    const set = new Set(all.map(({ property }) => property).filter(property => property.startsWith('--')));
    const used = new Set(all.flatMap(({ value }) => [...value.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name)));
    expect([...used].filter(name => !set.has(name))).toEqual([]);
    expect([...set].filter(name => !used.has(name))).toEqual([]);
  });

  it('has no styles for a class that the game does not use', () => {
    const code = Object.values(import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true })).join('\n');
    const word = (text: string) => new RegExp(`(?<![\\w-])${text}(?![\\w-])`).test(code);
    // A class such as dye-ai is put together in the code, from `dye-${...}` and 'ai'.
    const known = (name: string) => word(name) || [...name.matchAll(/-/g)].some(({ index }) => code.includes(`${name.slice(0, index)}-\${`) && word(name.slice(index + 1)));
    const classes = new Set(all.flatMap(({ selector }) => [...selector.matchAll(/\.([a-z][\w-]*)/g)].map(([, name]) => name)));
    expect(classes.size).toBeGreaterThan(0);
    expect([...classes].filter(name => !known(name))).toEqual([]);
  });

  it('never sets the same thing twice for the same selector', () => {
    const first = new Map<string, Setting>();
    const twice = all.filter(setting => {
      const key = [setting.at, setting.selector, setting.property].join('|');
      const before = first.get(key);
      first.set(key, before ?? setting);
      return before && before.rule !== setting.rule;
    });
    expect(twice.filter(({ at }) => !/@(keyframes|font-face)/.test(at)).map(where)).toEqual([]);
  });
});
