import { expect, it } from 'vitest';
import characters from '../src/assets/fonts/noto-serif-jp.txt?raw';

// The Japanese fonts hold only the characters that the game used when they were last built. Any
// other would show in some font of the player's own. To add it, run scripts/subset_fonts.py.
const texts: Record<string, string> = {
  ...import.meta.glob<string>('../data/*.json', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob<string>('../src/**/*.{ts,css}', { query: '?raw', import: 'default', eager: true }),
};

it('has every Japanese character of the game in its fonts', () => {
  const held = new Set(characters);
  const used = new Set(Object.values(texts).flatMap(text => [...text]).filter(character => character >= '\u3000'));
  expect(used.size).toBeGreaterThan(300);
  expect([...used].filter(character => !held.has(character))).toEqual([]);
});
