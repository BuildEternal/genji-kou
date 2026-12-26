import { PATTERNS, patternKey, patternSvg, type GenjiPattern } from '../genjikou';
import type { State } from '../state';
import { escape, keepText } from './text';

// Pieces of a page that more than one screen shows.

/** A tip, only in the practice round. */
export const tip = ({ tutorial }: State, text: string) => tutorial ? `<aside class="tip"><span class="tip-mark">Practice</span> ${text}</aside>` : '';

/** A pattern's names in Japanese, romaji and English. */
export const patternName = (p: GenjiPattern) => `<span class="pname"><span class="keep" lang="ja">${p.ja}</span> <span class="romaji keep">${escape(p.romaji)}</span></span><span class="pgloss">${keepText(`${p.english} · Chapter ${p.chapter}`)}</span>`;

/** The foldout chart of all 52 patterns. `mark` gives the class names that single some of them out. */
export const chart = (note: string, mark: (key: string) => string) =>
  `<details class="chart"><summary>All 52 Patterns</summary><p class="fine">${note}</p><div class="chart-grid">${PATTERNS.map(p =>
    `<div class="chart-cell${mark(patternKey(p))}">${patternSvg(p.groups)}<span lang="ja">${p.ja}</span><span class="romaji">${escape(p.romaji)}</span><span class="chart-en">${escape(p.english)}</span></div>`).join('')}</div></details>`;

/** The game seed with a Copy button, shown the same way after each round and on the final record. */
export const seedLine = ({ seed }: State) =>
  `<p class="fine seed-line">Game Seed <code>${escape(seed)}</code> <button type="button" class="link-button" id="copy-seed">Copy</button></p>`;

export function bindSeedLine(screen: HTMLElement, { seed }: State) {
  const copy = screen.querySelector<HTMLButtonElement>('#copy-seed');
  copy?.addEventListener('click', () => {
    void navigator.clipboard?.writeText(seed).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Copy Failed'; });
  });
}
