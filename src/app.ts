import type { Database } from './buckets';
import { clampRounds, PRESETS, randomSeed, tutorialCards, type Settings } from './game';
import { generateGameRound } from './round';
import './shared/index.css'; // before the screens, whose own styles come after what they share
import { canAnimate, motionAllowed } from './shared/motion';
import { bindTopBar, syncTopBar, topBar } from './shared/top-bar';
import { credits } from './screens/credits';
import { custom } from './screens/custom';
import { grouping } from './screens/grouping';
import { home } from './screens/home';
import { howto } from './screens/howto';
import { closePopups } from './screens/popup';
import { reading } from './screens/reading';
import { results } from './screens/results';
import type { Moves, Screen } from './screens/screen';
import { start } from './screens/start';
import { summary } from './screens/summary';
import { play, preloadSound, warmUpSound } from './sound';
import { newState, type Menu, type Phase } from './state';
import { stopDoubleTapZoom } from './touch';

// The game: a set of rounds (five by default), played like Genji-kō. This file moves between the
// screens; each screen's content, controls and looks are in screens/, and what they share in shared/.
// Each round's shape comes from the real draw (see genjikou.ts). Players answer by coloring
// five buttons (right to left, like the diagram's lines). Traditional scoring gives a 玉 (gyoku)
// only for the whole pattern; points scoring, from Aaron's workshop, gives a point for each poem
// in exactly the right group. English gloss first, Japanese original beside it.
// Visuals are CSS and code-drawn SVG; sounds are found recordings (ASSETS.md).

const MENUS: Record<Menu, Screen> = { home, howto, credits, start, custom };
const GAME: Record<Exclude<Phase, 'intro'>, Screen> = { reading, grouping, results, summary };
/** What the shared styles call each kind of screen: the menus and the playing screens are exactly one window tall. */
const KIND: Record<Phase, string> = { intro: ' one-window', reading: ' one-window play', grouping: ' one-window play', results: '', summary: '' };

export function mountGame(root: HTMLElement, db: Database) {
  const state = newState(db);
  let leaving = false; // something is still on its way out

  const menuHtml = (enter?: 'forward' | 'back') =>
    `<section class="menu-screen screen-${state.menu}${enter ? ` enter-${enter}` : ''}">${MENUS[state.menu].html(state)}</section>`;
  const topElement = () => root.querySelector<HTMLElement>('.top')!;

  /**
   * Draw the current screen. With fadeOld, the last one fades out where it stood while the new one
   * arrives. A menu slides in from the side it was reached from, `enter`: forward from the right,
   * back from the left.
   */
  function render({ focus = true, fadeOld = false, enter }: { focus?: boolean; fadeOld?: boolean; enter?: 'forward' | 'back' } = {}) {
    closePopups(root); // a full render never keeps a popup; popups open on top without re-rendering
    if (!root.querySelector('.top')) {
      root.innerHTML = `${topBar()}<main></main>`;
      bindTopBar(topElement(), () => { if (state.phase === 'intro') moves.toMenu('home', 'back'); else moves.toIntro('home'); });
    }
    const old = root.querySelector<HTMLElement>('main')!;
    const spot = fadeOld && canAnimate() ? old.getBoundingClientRect() : null;
    if (spot && window.scrollY > 40) topElement().animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); // it was scrolled away
    syncTopBar(topElement(), state);
    const { phase } = state;
    const main = document.createElement('main');
    main.id = 'main';
    main.className = `stage stage-${phase}${KIND[phase]}`;
    main.tabIndex = -1;
    main.innerHTML = phase === 'intro' ? menuHtml(enter) : GAME[phase].html(state);
    old.before(main);
    if (spot) {
      old.removeAttribute('id');
      old.style.cssText = `position: absolute; margin: 0; left: ${spot.left}px; top: ${spot.top}px; width: ${spot.width}px; height: ${spot.height}px;`;
      handOver(old, main.firstElementChild as HTMLElement);
    } else old.remove();
    (phase === 'intro' ? MENUS[state.menu] : GAME[phase]).bind?.(main.firstElementChild as HTMLElement, state, moves);
    if (focus) main.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }

  function show(phase: Phase, options: { fadeOld?: boolean; enter?: 'forward' | 'back' }) {
    state.phase = phase;
    render(options);
    window.scrollTo?.(0, 0);
  }

  // One screen leaves while the next arrives over it.
  function handOver(old: HTMLElement, screen: HTMLElement) {
    old.classList.add('leaving');
    old.setAttribute('inert', '');
    // Until the old screen has gone, a second click must not land on whatever slid in under it.
    leaving = true;
    // 'after-old' carries the slide's delay, so it must stay: taking it off would make the slide jump ahead.
    screen.classList.add('after-old', 'no-clicks');
    window.setTimeout(() => { leaving = false; old.remove(); screen.classList.remove('no-clicks'); }, 220);
  }

  // Carry the title between its large place on home and its small place in the corner: redraw,
  // then animate the new title from where and how large the old one was.
  function moveTitle(redraw: () => void) {
    const title = () => root.querySelector<HTMLElement>('.menu-screen:not(.leaving) .title-ja') ?? root.querySelector<HTMLElement>('.brand-ja');
    const measure = (el: HTMLElement) => {
      const { left, top, height } = el.getBoundingClientRect();
      const { fontSize, letterSpacing } = getComputedStyle(el);
      return { x: left, y: top + height / 2, size: parseFloat(fontSize), spacing: parseFloat(letterSpacing) / parseFloat(fontSize) };
    };
    const old = title();
    const from = old && motionAllowed() ? measure(old) : null;
    if (from) from.y = Math.max(from.y, -from.size); // a page scrolled far down: come in from just above the window
    redraw();
    const now = title();
    if (!from || !now?.animate) return;
    const { size, spacing } = measure(now);
    if (size === from.size) return; // between two menus it does not move
    now.style.letterSpacing = `${from.spacing}em`;
    const start = measure(now);
    now.style.letterSpacing = '';
    now.animate([
      { transformOrigin: '0 50%', transform: `translate(${from.x - start.x}px, ${from.y - start.y}px) scale(${from.size / size})`, letterSpacing: `${from.spacing}em` },
      { transformOrigin: '0 50%', transform: 'none', letterSpacing: `${spacing}em` },
    ], { duration: 520, easing: 'cubic-bezier(.3, .1, .2, 1)' });
  }

  function startRound() {
    state.cards = state.tutorial ? tutorialCards(db) : generateGameRound(db, state.seed, state.round);
    state.colors = Array(5).fill(null);
    state.position = 0;
    play('begin');
    show('reading', { fadeOld: true });
  }

  function startGame() {
    Object.assign(state, { tutorial: false, round: 0, history: [] });
    startRound();
  }

  const moves: Moves = {
    // The top bar stays; the next screen slides in over the last one as it slides out, and the
    // title sets off at once.
    toMenu(next, direction) {
      if (leaving) return;
      play('click');
      moveTitle(() => {
        state.menu = next;
        const old = root.querySelector<HTMLElement>('.menu-screen')!;
        const template = document.createElement('template');
        template.innerHTML = menuHtml(direction);
        const screen = template.content.firstElementChild as HTMLElement;
        syncTopBar(topElement(), state);
        old.before(screen); // first, so that looking up an id finds the new screen
        if (canAnimate()) {
          old.classList.remove('enter-forward', 'enter-back');
          old.classList.add(`exit-${direction}`);
          handOver(old, screen);
        } else old.remove();
        MENUS[next].bind?.(screen, state, moves);
        screen.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
      });
    },

    toIntro(next) {
      if (leaving) return;
      state.tutorial = false;
      state.menu = next;
      moveTitle(() => show('intro', { fadeOld: true, enter: next === 'home' ? 'back' : 'forward' }));
    },

    go: (next, fadeOld = false) => show(next, { fadeOld }),

    begin(rules: Settings, seed = '') {
      if (leaving) return;
      state.settings = { ...rules, rounds: clampRounds(rules.rounds) };
      state.seed = seed.trim() || randomSeed();
      startGame();
    },

    practice() {
      state.settings = { ...PRESETS[state.preset].settings };
      state.tutorial = true;
      startRound();
    },

    startRound,
    replay: startGame,

    leave(elements, then) {
      if (!canAnimate() || elements.length === 0) { then(); return; }
      if (leaving) return;
      leaving = true;
      elements.forEach(el => el.classList.add('leaving'));
      window.setTimeout(() => { leaving = false; then(); }, 220);
    },

    busy: () => leaving,
  };

  preloadSound();
  stopDoubleTapZoom(root);
  root.addEventListener('pointerdown', warmUpSound, { once: true });
  root.addEventListener('keydown', warmUpSound, { once: true });
  render({ focus: false });
}
