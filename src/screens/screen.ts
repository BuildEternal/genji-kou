import type { Settings } from '../game';
import type { Menu, Phase, State } from '../state';

/** What a screen can ask the game to do. app.ts does it. */
export interface Moves {
  /** Move between home and its menus. */
  toMenu(next: Menu, direction: 'forward' | 'back'): void;
  /** Leave a game for one of the menus. */
  toIntro(next: Menu): void;
  /** Draw a game screen. With fadeOld, the last one fades out where it stood while this one arrives. */
  go(next: Exclude<Phase, 'intro'>, fadeOld?: boolean): void;
  /** Begin a game with these rules; a blank seed makes a new random game. */
  begin(rules: Settings, seed?: string): void;
  practice(): void;
  startRound(): void;
  replay(): void;
  /** Play a short exit animation on these elements, then continue. */
  leave(elements: readonly HTMLElement[], then: () => void): void;
  /** Whether something is still leaving, so that a press should not count. */
  busy(): boolean;
}

/**
 * One screen. Its file holds its content and what its controls do, and the stylesheet of the same
 * name holds its looks: every rule there sits inside the screen's own class, so it cannot reach
 * another screen. What several screens share is in shared/.
 */
export interface Screen {
  html(state: State): string;
  bind?(screen: HTMLElement, state: State, moves: Moves): void;
}
