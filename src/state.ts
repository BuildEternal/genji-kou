import type { Database } from './buckets';
import { PRESETS, presetOf, type Preset, type Settings } from './game';
import type { Card } from './round';

// Everything that changes while the game runs, in one object. app.ts makes it; the screens read it,
// and change it when the player does something.

/** The screens before a game: home and its menus. Each has a file of its name in screens/. */
export type Menu = 'home' | 'howto' | 'credits' | 'start' | 'custom';
/** The menus together, or one of the game's screens, which also have files of their names in screens/. */
export type Phase = 'intro' | 'reading' | 'grouping' | 'results' | 'summary';
export type RoundRecord = { cards: Card[]; assignments: string[]; exact: boolean; right: number };

export type State = {
  readonly db: Database;
  phase: Phase;
  menu: Menu;
  /** Chosen on Start Game. */
  preset: Preset;
  /** The Customize screen's values. */
  draft: Settings;
  draftPreset: Preset;
  draftSeed: string;
  /** The game being played. */
  settings: Settings;
  seed: string;
  tutorial: boolean;
  round: number;
  cards: Card[];
  position: number;
  /** The color of each poem, as an index into DYES. */
  colors: (number | null)[];
  history: RoundRecord[];
};

export const newState = (db: Database): State => ({
  db,
  phase: 'intro',
  menu: 'home',
  preset: 'normal',
  draft: { ...PRESETS.normal.settings },
  draftPreset: 'normal',
  draftSeed: '',
  settings: { ...PRESETS.normal.settings },
  seed: '',
  tutorial: false,
  round: 0,
  cards: [],
  position: 0,
  colors: Array(5).fill(null),
  history: [],
});

export const assignments = ({ colors }: State) => colors.map(c => (c === null ? '' : String.fromCharCode(65 + c)));
export const complete = ({ colors }: State) => colors.every(c => c !== null);
export const gyoku = ({ history }: State) => history.filter(record => record.exact).length;
export const points = ({ history }: State) => history.reduce((sum, record) => sum + record.right, 0);
export const pointWord = (n: number) => `${n} Point${n === 1 ? '' : 's'}`;
export const scoreLabel = (state: State) => state.settings.scoring === 'points' ? pointWord(points(state)) : `${gyoku(state)} <span lang="ja">玉</span>`;
export const gameName = ({ settings }: State) => { const p = presetOf(settings); return p ? PRESETS[p].name : 'Custom'; };
export const roundLabel = ({ tutorial, phase, round, settings }: State) => tutorial ? 'Practice' : phase === 'summary' ? 'Evening Complete' : `Round ${round + 1} of ${settings.rounds}`;
