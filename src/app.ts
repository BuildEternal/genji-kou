import { pieces, type Bucket, type Database, type Edge, type Piece } from './buckets';
import { chapterEnglish, PATTERNS, patternFor, patternKey, patternSvg, type GenjiPattern } from './genjikou';
import { correctLabels, edgesAmong, generateGameRound, scoreRound, type Card } from './round';
import { play, preloadSound, setSoundEnabled, soundEnabled, warmUpSound } from './sound';
import { onTouch, stopDoubleTapZoom } from './touch';
import './style.css';

// The game: a set of rounds (five by default), played like Genji-kō.
// Each round's shape comes from the real draw (see genjikou.ts). Players answer by coloring
// five buttons (right to left, like the diagram's lines). Traditional scoring gives a 玉 (gyoku)
// only for the whole pattern; points scoring, from Aaron's workshop, gives a point for each poem
// in exactly the right group. English gloss first, Japanese original beside it.
// Visuals are CSS and code-drawn SVG; sounds are found recordings (ASSETS.md).

/** How a round is scored: one 玉 for an exact pattern, or a point for each poem in exactly the right group. */
export type Scoring = 'gyoku' | 'points';
/** The rules of one game. Easy and Normal are presets of these; Customize changes them. */
export type Settings = { rounds: number; reread: boolean; scoring: Scoring };
export type Preset = 'easy' | 'normal';
export const ROUNDS_PER_GAME = 5;
export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 10;
export const PRESETS: Record<Preset, { name: string; text: string[]; settings: Settings }> = {
  easy: { name: 'Easy', text: ['Reopen any poem while you group them.', 'Each correctly grouped poem earns a point.'], settings: { rounds: ROUNDS_PER_GAME, reread: true, scoring: 'points' } },
  normal: { name: 'Normal', text: ['Each poem is gone once you move on.', 'Only an exact pattern earns a <span lang="ja">玉</span>.'], settings: { rounds: ROUNDS_PER_GAME, reread: false, scoring: 'gyoku' } },
};
const SETTING_KEYS = ['rounds', 'reread', 'scoring'] as const;
/** The preset these settings match exactly, or null for a custom game. */
export const presetOf = (settings: Settings) =>
  (Object.keys(PRESETS) as Preset[]).find(key => SETTING_KEYS.every(k => PRESETS[key].settings[k] === settings[k])) ?? null;
/**
 * Switching presets in Customize: a value still at the old preset's default follows the new
 * preset; a value the player changed stays as they set it.
 */
export function switchPreset(settings: Settings, from: Preset, to: Preset): Settings {
  const next = { ...settings };
  for (const k of SETTING_KEYS) if (settings[k] === PRESETS[from].settings[k]) (next as Record<string, unknown>)[k] = PRESETS[to].settings[k];
  return next;
}
const clampRounds = (n: number) => Math.min(MAX_ROUNDS, Math.max(MIN_ROUNDS, Math.round(n)));
// Code-drawn circular arrow for the reset buttons in Customize.
const RESET_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>`;
// Small icons for the Customize controls, drawn so that they sit exactly in the middle of their buttons.
const icon = (paths: string, size = 16) => `<svg viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const MINUS_ICON = icon('<path d="M3.5 8h9"/>');
const PLUS_ICON = icon('<path d="M3.5 8h9M8 3.5v9"/>');
const CHEVRON_ICON = icon('<path d="M4 6.25 8 10l4-3.75"/>');
const HELP_ICON = icon('<path d="M5.8 6.1a2.2 2.2 0 1 1 3.3 1.9c-.75.43-1.1.8-1.1 1.55"/><path d="M8 11.9v.01" stroke-width="1.9"/>');
// Code-drawn speaker; the waves hide and a cross shows when sound is off (CSS, by aria-pressed).
const SOUND_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke-width="1.2"/><path class="wave" d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path class="wave" d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/><path class="mute" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`;

const CREDITS = `<p class="credits-lead">A research prototype, made for a class project.</p>
<h2>Poems</h2>
<p>The 795 waka of the <i>Tale of Genji</i>, with chapter texts and notes, from <a href="https://genji-monogatari.net/html/" target="_blank" rel="noopener noreferrer">Genji Monogatari no Sekai</a>.</p>
<h2>English</h2>
<p>The English glosses of the poems and of their shared wording were drafted for this project with AI assistance and are not a published translation. No specialist has reviewed them, so the glosses, the groupings and the links between poems are all provisional.</p>
<h2>Sounds</h2>
<ul class="credit-list">
<li><span class="credit-what">Wood Block</span><span><a href="https://freesound.org/s/205999/" target="_blank" rel="noopener noreferrer">Fischtrommel_<wbr>Muyu.mp3</a> by the_very_Real_Horst, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, trimmed and level-adjusted</span></li>
<li><span class="credit-what">Paper</span><span><a href="https://freesound.org/s/181774/" target="_blank" rel="noopener noreferrer">rustling paper.wav</a> by keweldog, CC0</span></li>
<li><span class="credit-what">Singing Bowls</span><span><a href="https://freesound.org/s/116315/" target="_blank" rel="noopener noreferrer">Big Singing Bowl</a> by Garuda1982 and <a href="https://freesound.org/s/365416/" target="_blank" rel="noopener noreferrer">Tibetan_<wbr>Singing_<wbr>Bowls_<wbr>Improv.wav</a> by RutgerMuller, CC0</span></li>
<li><span class="credit-what">Koto</span><span><a href="https://freesound.org/s/365215/" target="_blank" rel="noopener noreferrer">Japan_<wbr>Koto_<wbr>My_<wbr>Amateur_<wbr>Improv_<wbr>Session_<wbr>2.wav</a> by RutgerMuller, CC0</span></li>
</ul>
<p class="fine">All from Freesound.</p>
<h2>Fonts</h2>
<ul class="credit-list">
<li><span class="credit-what">English</span><span><a href="https://github.com/productiontype/Newsreader" target="_blank" rel="noopener noreferrer">Newsreader</a> by Production Type, SIL Open Font License 1.1</span></li>
<li><span class="credit-what">Japanese</span><span><a href="https://github.com/notofonts/noto-cjk" target="_blank" rel="noopener noreferrer">Noto Serif JP</a> by Google, SIL Open Font License 1.1</span></li>
</ul>
<h2>Artwork</h2>
<p>The Genji-kō patterns, smoke and seals are drawn in code.</p>`;

/** The five dye colors of the answer buttons, with a numeral mark so color is never the only cue. */
export const DYES = [
  { id: 'ai', name: 'Indigo', mark: '一' },
  { id: 'beni', name: 'Safflower', mark: '二' },
  { id: 'kuchinashi', name: 'Gardenia', mark: '三' },
  { id: 'matsuba', name: 'Pine', mark: '四' },
  { id: 'fuji', name: 'Wisteria', mark: '五' },
] as const;
// Tutorial: a fixed round with a known answer (A B C B A, the pattern 真木柱). It began as the
// project's fixture [26, 206, 638, 207, 27]. 483 replaced 638, whose "evening" echoes the
// evening-face pair, and 644 and 645 replaced 206 and 207, whose shared 心 echoes 26's 心あてに.
const TUTORIAL_IDS = [26, 644, 483, 645, 27];

const escape = (value: string | number) => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const kindLabel = { single: 'A single poem', exchange: 'A poetic exchange', chorus: 'Poems from one gathering', solo: 'Private poems' } as const;
/** "1", "1 & 2", "1, 2 & 4". */
export const listed = (items: readonly (string | number)[]) => items.length < 3 ? items.join(' & ') : `${items.slice(0, -1).join(', ')} & ${items.at(-1)}`;
/**
 * Pieces of HTML joined with a separator, each in a .keep span: a line may break between pieces
 * but never inside one, so a title or "Chapter 14" is never split across lines.
 */
const keep = (pieces: readonly string[], separator = ' ·') =>
  pieces.map((piece, i) => `<span class="keep">${piece}${i < pieces.length - 1 ? separator : ''}</span>`).join(separator.startsWith(' ') ? ' ' : '');
/** Plain text with " · " between its parts (or "・" in Japanese), kept whole part by part. */
const keepText = (text: string, separator = ' · ') => keep(text.split(separator).map(escape), separator.trimEnd());
/** A group's shared words for the reveal's line: every word on an edge among its poems, in the bucket's order. */
export const sharedWords = (bucket: Bucket, edges: readonly Edge[]) => {
  const on = new Set(edges.flatMap(edge => edge.words));
  return bucket.words.filter(word => on.has(word.ja));
};
/** The shared words to mark in one poem of a group: those it shares with another poem of the group. */
export const shownWords = (edges: readonly Edge[], poemId: number) =>
  new Set(edges.filter(edge => edge.from === poemId || edge.to === poemId).flatMap(edge => edge.words));
/** An escaped piece of highlight markup, in a <mark> when it carries one of the shown words. */
const markPiece = ({ text, words }: Piece, shown: ReadonlySet<string>) =>
  words.some(word => shown.has(word)) ? `<mark>${escape(text)}</mark>` : escape(text);
const withMarks = (marked: string, shown: ReadonlySet<string>) => pieces(marked).map(piece => markPiece(piece, shown)).join('');
const RIGHT_TO_LEFT = [4, 3, 2, 1, 0]; // display order: poem 1 on the right

/**
 * Poems placed in exactly the right group: a poem counts only if the player's group for it holds
 * the same poems as the true group (so a wrongly added poem spoils the whole group, singletons included).
 */
export function poemsInRightGroup(correct: readonly string[], submitted: readonly string[]): number {
  const members = (labels: readonly string[], i: number) => labels.flatMap((label, j) => (label === labels[i] ? [j] : [])).join();
  return correct.filter((_, i) => members(correct, i) === members(submitted, i)).length;
}

/** e.g. "2 of 5 poems are in exactly the right group." */
export function groupFeedback(right: number): string {
  return right === 5 ? 'All 5 poems are in exactly the right group.' : `${right} of 5 poems ${right === 1 ? 'is' : 'are'} in exactly the right group.`;
}

type RoundRecord = { cards: Card[]; assignments: string[]; exact: boolean; right: number };
/** The screens before a game: home and its menus. */
type Menu = 'home' | 'howto' | 'credits' | 'start' | 'custom';

export function tutorialCards(db: Database): Card[] {
  const groupOf = new Map<number, number>();
  return TUTORIAL_IDS.map(id => {
    const bucket = db.bucketOf.get(id)!;
    const shown = TUTORIAL_IDS.filter(other => db.bucketOf.get(other) === bucket);
    if (!groupOf.has(bucket.poem_ids[0])) groupOf.set(bucket.poem_ids[0], groupOf.size);
    return { poem: db.poems.get(id)!, bucket, groupIndex: groupOf.get(bucket.poem_ids[0])!, edges: edgesAmong(bucket, shown) };
  });
}

/** Groups of positions (1–5) from color indexes; uncolored positions stand alone. */
function groupsFrom(colors: readonly (number | null)[]): number[][] {
  const groups = new Map<string, number[]>();
  colors.forEach((color, i) => {
    const key = color === null ? `empty-${i}` : `c${color}`;
    groups.set(key, [...(groups.get(key) ?? []), i + 1]);
  });
  return [...groups.values()];
}

/** A short, shareable seed such as "4f7k2q": six characters from an alphabet without look-alikes (no i, l, o, 0, 1). */
export function randomSeed(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
}

export function mountGame(root: HTMLElement, db: Database) {
  let phase: 'intro' | 'reading' | 'grouping' | 'results' | 'summary' = 'intro';
  let menu: Menu = 'home';
  let enter: 'forward' | 'back' | null = null; // the direction the next menu screen slides in from, once
  let preset: Preset = 'normal'; // chosen on Start Game
  let draft: Settings = { ...PRESETS.normal.settings }; // the Customize screen's values
  let draftPreset: Preset = 'normal';
  let draftSeed = '';
  let settings: Settings = { ...PRESETS.normal.settings }; // the game being played
  let seed = '';
  let tutorial = false;
  let round = 0;
  let cards: Card[] = [];
  let position = 0;
  let colors: (number | null)[] = Array(5).fill(null);
  let history: RoundRecord[] = [];
  let readingHeight = 0; // reserved height of the reading slip for this round (0 = not measured yet)
  let popup: number | null = null; // the poem open in the reread popup

  const assignments = () => colors.map(c => (c === null ? '' : String.fromCharCode(65 + c)));
  const complete = () => colors.every(c => c !== null);
  const gyoku = () => history.filter(record => record.exact).length;
  const points = () => history.reduce((sum, record) => sum + record.right, 0);
  const pointWord = (n: number) => `${n} Point${n === 1 ? '' : 's'}`;
  const scoreLabel = () => settings.scoring === 'points' ? pointWord(points()) : `${gyoku()} <span lang="ja">玉</span>`;
  const gameName = () => { const p = presetOf(settings); return p ? PRESETS[p].name : 'Custom'; };
  const roundLabel = () => tutorial ? 'Practice' : phase === 'summary' ? 'Evening Complete' : `Round ${round + 1} of ${settings.rounds}`;
  const tip = (text: string) => tutorial ? `<aside class="tip"><span class="tip-mark">Practice</span> ${text}</aside>` : '';

  // Japanese in its five verse units. Split after parsing the markup: a label such as
  // なでしこ/とこなつ has a slash too, but a marked span never crosses a verse break.
  const japanese = (marked: string, shown: ReadonlySet<string>) => {
    const units = [''];
    for (const piece of pieces(marked)) {
      if (piece.words.length) units[units.length - 1] += markPiece(piece, shown);
      else piece.text.split('/').forEach((part, i) => { if (i) units.push(''); units[units.length - 1] += escape(part); });
    }
    return `<p class="ja" lang="ja">${units.map(unit => `<span>${unit}</span>`).join('')}</p>`;
  };
  // A poem's English gloss and Japanese. At the reveal, `card` marks its shared words in both languages.
  const slip = (poem: Card['poem'], extra = '', card?: Card) => {
    const gloss = db.glosses.get(poem.poem_id);
    const shown = card ? shownWords(card.edges, poem.poem_id) : new Set<string>();
    const marked = shown.size ? card!.bucket.highlights[poem.poem_id] : { ja: poem.japanese, en: gloss?.english ?? '' };
    return `<div class="slip-body">${gloss ? `<div class="en"><blockquote>${withMarks(marked.en, shown)}</blockquote></div>` : ''}${japanese(marked.ja, shown)}</div>${extra}`;
  };
  const noteFor = (poem: Card['poem']) => {
    const note = db.glosses.get(poem.poem_id)?.note;
    return note ? `<p class="gloss-note"><strong>Note:</strong> ${escape(note)}</p>` : '';
  };
  // A group's shared words on one line, each in Japanese with its provisional English beside it.
  const sharedWording = (bucket: Bucket, edges: readonly Edge[]) =>
    `<div class="hook-line"><p class="hook-label">Shared wording</p><p class="hooks">${sharedWords(bucket, edges).map((word, i, all) =>
      `<span class="keep word"><span class="hook" lang="ja">${escape(word.ja)}</span> <span class="hook-en">${escape(word.en)}</span>${i < all.length - 1 ? '<span class="sep"> ·</span>' : ''}</span>`).join(' ')}</p></div>`;
  const patternName = (p: GenjiPattern) => `<span class="pname"><span class="keep" lang="ja">${p.ja}</span> <span class="romaji keep">${escape(p.romaji)}</span></span><span class="pgloss">${keepText(`${p.english} · Chapter ${p.chapter}`)}</span>`;

  const soundButton = () => `<button id="sound-toggle" class="icon-button sound" type="button" aria-pressed="${soundEnabled()}" aria-label="Sound" title="${soundEnabled() ? 'Sound On' : 'Sound Off'}">${SOUND_ICON}</button>`;

  // The top bar is made once and stays through the menus and the game, so that whatever changes in
  // it can fade: on home it holds only the sound button, on the other menus also the small title,
  // and in a game the round and score as well.
  function syncTop() {
    const top = root.querySelector<HTMLElement>('.top')!;
    const inGame = phase !== 'intro';
    const atHome = !inGame && menu === 'home';
    const wasInGame = top.classList.contains('in-game');
    top.classList.toggle('in-game', inGame);
    top.classList.toggle('at-home', atHome);
    top.querySelector('.brand')!.toggleAttribute('inert', atHome);
    const where = top.querySelector<HTMLElement>('.where')!;
    where.setAttribute('aria-hidden', String(!inGame));
    if (inGame) syncStatus(where, wasInGame); // otherwise the last words stay while they fade out
  }

  // The round, the game's name and the score. When one of them changes, only that one fades over
  // to its new value, and any neighbor it pushes aside slides there.
  function syncStatus(where: HTMLElement, animate: boolean) {
    // Measured from the right, where the line is anchored; the dot after a part is not part of its value.
    const read = () => [...where.querySelectorAll<HTMLElement>('.keep:not(.gone)')].map(el => ({
      el, value: el.innerHTML.replace(/ ·$/, ''), right: where.offsetWidth - el.offsetLeft - el.offsetWidth, start: where.offsetWidth - el.offsetLeft, top: el.offsetTop,
    }));
    const old = read();
    // The final record shows the score itself, so the bar leaves it out there.
    where.innerHTML = keep([escape(roundLabel()), gameName(), ...(tutorial || phase === 'summary' ? [] : [scoreLabel()])]);
    if (!animate || !canAnimate()) return;
    const now = read();
    now.forEach(({ el, value, start }, i) => {
      if (value !== old[i]?.value) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100, easing: 'ease', fill: 'backwards' });
      else if (start !== old[i].start && motionAllowed()) el.animate([{ transform: `translateX(${start - old[i].start}px)` }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
    });
    old.filter(({ value }, i) => value !== now[i]?.value).forEach(({ el, right, top }) => {
      el.classList.add('gone');
      el.style.right = `${right}px`;
      el.style.top = `${top}px`;
      el.setAttribute('aria-hidden', 'true');
      where.append(el);
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease', fill: 'forwards' }).onfinish = () => el.remove();
    });
  }

  /** Draw the current screen. With fadeOld, the last one fades out where it stood while the new one arrives. */
  function render(focus = true, fadeOld = false) {
    popup = null; // a full render never keeps a popup; popups open on top without re-rendering
    root.querySelectorAll('.popup, .veil').forEach(el => el.remove());
    if (!root.querySelector('.top')) {
      root.innerHTML = `<header class="top"><button class="brand" id="brand-home" type="button" aria-label="Genji-kō home"><span class="brand-ja" lang="ja">源氏香</span><span class="brand-en">Genji-kō</span></button><span class="where"></span>${soundButton()}</header><main></main>`;
      bindTop();
    }
    const old = root.querySelector<HTMLElement>('main')!;
    const spot = fadeOld && canAnimate() ? old.getBoundingClientRect() : null;
    if (spot && window.scrollY > 40) root.querySelector('.top')!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); // it was scrolled away
    syncTop();
    const main = document.createElement('main');
    main.id = 'main';
    main.className = `stage stage-${phase}`;
    main.tabIndex = -1;
    main.innerHTML = phase === 'intro' ? menuScreen() : content();
    enter = null;
    old.before(main); // first, so that looking up an id finds the new screen
    if (spot) {
      old.removeAttribute('id');
      old.style.cssText = `position: absolute; margin: 0; left: ${spot.left}px; top: ${spot.top}px; width: ${spot.width}px;`;
      handOver(old, main.firstElementChild as HTMLElement);
    } else old.remove();
    bind();
    if (phase === 'reading' && !readingHeight) measureReading();
    if (focus) root.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }

  // Each menu screen slides in from the side it was reached from: forward from the right, back from the left.
  function menuScreen(): string {
    const screen = (name: string, body: string) => `<section class="menu-screen screen-${name}${enter ? ` enter-${enter}` : ''}">${body}</section>`;
    if (menu === 'home') return screen('home', `
        <div class="smoke" aria-hidden="true"><span></span><span></span><span></span></div>
        <h1 tabindex="-1"><span class="title-ja" lang="ja">源氏香</span><span class="title-en">Genji-kō</span></h1>
        <p class="tagline">795 Waka from the <i>Tale of Genji</i></p>
        <nav class="menu-buttons" aria-label="Main menu">
          <button id="start-menu" class="primary" type="button">Start Game</button>
          <button id="howto-button" class="secondary" type="button">How to Play</button>
          <button id="credits-button" class="secondary" type="button">Credits</button>
        </nav>`);

    if (menu === 'howto') return screen('howto', `
        <h1 tabindex="-1">How to Play</h1>
        <div class="slip page howto"><div class="menu-scroll" tabindex="0" role="region" aria-label="How to Play"><p>In Genji-kō, guests smell five incenses and say which were the same, answering with one of fifty-two patterns named after chapters of the Tale. Here the incense is poetry.</p>
        <ol class="steps">
          <li><h2>Listen</h2>Five poems arrive one by one. Poems that belong together come from one moment in the Tale and echo each other's wording or imagery. Some stand alone.</li>
          <li><h2>Remember</h2>Each poem folds away once you move on. On Easy you can reopen them while grouping.</li>
          <li><h2>Answer</h2>Color the five poems into groups to form the pattern. On Normal only an exact pattern earns a <span lang="ja">玉</span>; on Easy each poem in exactly the right group earns a point.</li>
        </ol></div></div>
        <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="tutorial-button" class="primary" type="button">Practice Round</button></div>`);

    if (menu === 'credits') return screen('credits', `
        <h1 tabindex="-1">Credits</h1>
        <div class="slip page credits"><div class="menu-scroll" tabindex="0" role="region" aria-label="Credits">${CREDITS}</div></div>
        <div class="actions"><button id="back" class="secondary" type="button">Back</button></div>`);

    if (menu === 'start') return screen('start', `
        <h1 tabindex="-1">Start Game</h1>
        <fieldset class="modes menu-scroll"><legend class="sr-only">Game Mode</legend>${(Object.keys(PRESETS) as Preset[]).map(key =>
          `<label class="mode${key === preset ? ' chosen' : ''}"><input type="radio" name="mode" value="${key}" ${key === preset ? 'checked' : ''}><strong>${PRESETS[key].name}</strong><span>${keep(PRESETS[key].text, ' ')}</span></label>`).join('')}</fieldset>
        <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="customize" class="secondary" type="button">Customize</button><button id="start-button" class="primary" type="button">Begin</button></div>`);

    // Customize: every value starts at the chosen preset's. Built once; syncCustomize then updates
    // it in place, so nothing on the screen moves or redraws when a value changes.
    const row = (key: string, label: string, control: string, help = '') => `<div class="row" data-row="${key}">
            <span class="field"><span class="label" id="${key}-label">${label}</span>${help ? `<span class="help"><button type="button" class="help-button" aria-label="About ${label}" aria-expanded="false" aria-describedby="${key}-help">${HELP_ICON}</button><span class="help-tip" id="${key}-help" role="tooltip">${help}</span></span>` : ''}</span>
            ${key === 'preset' ? '' : `<button type="button" class="reset" data-reset="${key}" disabled>${RESET_ICON}</button>`}
            ${control}
          </div>`;
    const choice = (key: string, options: readonly (readonly [value: string, label: string])[]) =>
      `<span class="control segmented" role="radiogroup" aria-labelledby="${key}-label">${options.map(([value, label]) =>
        `<label><input type="radio" name="${key}" value="${value}"><span class="option"><span class="label">${label}</span></span></label>`).join('')}</span>`;
    return screen('custom', `
        <h1 tabindex="-1">Customize</h1>
        <form class="slip custom-form" id="custom-form" autocomplete="off"><div class="menu-scroll">
          ${row('preset', 'Preset', `<span class="control dropdown"><button type="button" id="preset" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="preset-list" aria-labelledby="preset-label preset-value"><span class="label" id="preset-value"></span>${CHEVRON_ICON}</button><span class="dropdown-list" id="preset-list" role="listbox" aria-labelledby="preset-label">${(Object.keys(PRESETS) as Preset[]).map(key =>
            `<span class="option" role="option" id="preset-${key}" data-value="${key}"><span class="label">${PRESETS[key].name}</span></span>`).join('')}</span></span>`,
            'The mode these options start from. If you switch, options you have changed stay as you set them.')}
          ${row('rounds', 'Rounds', `<span class="control stepper" role="group" aria-labelledby="rounds-label"><button type="button" id="rounds-less" aria-label="Fewer Rounds">${MINUS_ICON}</button><output class="label" id="rounds"></output><button type="button" id="rounds-more" aria-label="More Rounds">${PLUS_ICON}</button></span>`)}
          ${row('reread', 'Reopen Poems', choice('reread', [['off', 'Off'], ['on', 'On']]),
            'Turn this on to reread any poem while you group them. Otherwise, each poem is gone once you move on.')}
          ${row('scoring', 'Scoring', choice('scoring', [['gyoku', 'Exact <span lang="ja">玉</span>'], ['points', 'Points']]),
            'Exact gives one <span lang="ja">玉</span> a round, only for the whole pattern. Points gives a point for each poem in exactly the right group, up to five a round.')}
          ${row('seed', 'Game Seed', '<input class="control" id="seed" aria-labelledby="seed-label" maxlength="100" placeholder="Random" spellcheck="false" autocapitalize="off">',
            'Every game shows its seed. Enter one here to play the same poems again, or leave it blank for a new game.')}
        </div></form>
        <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="custom-begin" class="primary" type="button">Begin</button></div>`);
  }

  function content(): string {
    if (phase === 'reading') return `
      <section class="reading">
        <h1 class="sr-only" tabindex="-1">Poem ${position + 1} of 5</h1>
        <div class="reading-body"${readingHeight ? ` style="min-height:${readingHeight}px"` : ''}>${readingSlip(position, true)}</div>
        ${tray()}
        <div class="actions"><button id="next" class="primary" type="button">${position === 4 ? 'Group Poems' : 'Next Poem'}</button></div>
      </section>`;

    if (phase === 'grouping') {
      const groups = groupsFrom(colors);
      const empty = colors.flatMap((c, i) => (c === null ? [i + 1] : []));
      const pattern = complete() ? patternFor(assignments()) : null;
      return `
      <section class="grouping">
        <h1 tabindex="-1">Which poems <em>belong together?</em></h1>
        ${tip('Poems 1 and 5 both speak of the evening-face flower; poems 2 and 4 both speak of snow on the pine. Poem 3, the little cat, matches nothing. Give 1 and 5 one color, 2 and 4 another, and 3 a third: the pattern 真木柱, Makibashira.')}
        <p class="lead">Tap a poem's circle to give it a color; tap again for the next color. Poems of one color are one group. Right-click or long-press to step back.</p>
        <div class="answer-board">
          <div class="live-pattern" aria-live="polite">${patternSvg(groups, pattern ? `${pattern.ja} ${pattern.romaji}` : 'Your pattern so far', { wide: true, faint: empty })}<p class="live-name">${pattern ? patternName(pattern) : `<span class="pgloss">${empty.length === 5 ? 'Color all 5 poems.' : `Color ${empty.length} more poem${empty.length === 1 ? '' : 's'}.`}</span>`}</p></div>
          <div class="dye-row">${RIGHT_TO_LEFT.map(i => dyeButton(i)).join('')}</div>
          ${settings.reread ? `<div class="reread-row">${RIGHT_TO_LEFT.map(i => `<button type="button" class="reread" data-poem="${i}">Reread ${i + 1}</button>`).join('')}</div>` : ''}
        </div>
        <div class="actions"><button id="submit-answer" class="primary" type="button" ${complete() ? '' : 'disabled'}>Submit</button></div>
      </section>`;
    }

    if (phase === 'summary') {
      const won = new Set(history.filter(r => r.exact).map(r => patternKey(patternFor(correctLabels(r.cards)))));
      const seen = new Set(history.map(r => patternKey(patternFor(correctLabels(r.cards)))));
      return `
      <section class="summary">
        <div class="record">
          <p class="record-head"><span lang="ja">香之記</span><span class="record-en">Record of the Incense</span></p>
          ${settings.scoring === 'points' ? `
          <h1 tabindex="-1">${points()} <em>of ${5 * settings.rounds} Points</em></h1>
          <p class="lead">${points() === 5 * settings.rounds ? 'Every poem placed. A perfect evening.' : 'Each point is a poem placed in exactly the right group. A <span lang="ja">玉</span> marks a pattern named exactly.'}</p>` : `
          <h1 tabindex="-1">${gyoku()} <span lang="ja">玉</span> <em>of ${settings.rounds}</em></h1>
          <p class="lead">${gyoku() === settings.rounds ? 'Every pattern named. A perfect evening.' : gyoku() ? 'Each <span lang="ja">玉</span> is a pattern named exactly.' : 'No <span lang="ja">玉</span> tonight. The patterns grow easier to hear with practice.'}</p>`}
          <ol class="record-rounds">${history.map((record, i) => {
            const actual = patternFor(correctLabels(record.cards));
            return `<li class="${record.exact ? 'won' : ''}"><span class="rno">${i + 1}</span>${patternSvg(actual.groups)}<span class="rname">${patternName(actual)}</span><span class="mark">${settings.scoring === 'points' ? `<span class="pts">${pointWord(record.right)}</span>` : ''}${record.exact ? '<span class="seal small" lang="ja">玉</span>' : settings.scoring === 'points' ? '' : '—'}</span></li>`;
          }).join('')}</ol>
        </div>
        <details class="chart"><summary>All 52 Patterns</summary><p class="fine">Gold: patterns that came up tonight. Sealed <span lang="ja">玉</span>: the ones you named exactly.</p><div class="chart-grid">${PATTERNS.map(p => {
          const key = patternKey(p);
          return `<div class="chart-cell${seen.has(key) ? ' seen' : ''}${won.has(key) ? ' won' : ''}">${patternSvg(p.groups)}<span lang="ja">${p.ja}</span><span class="romaji">${escape(p.romaji)}</span><span class="chart-en">${escape(p.english)}</span></div>`;
        }).join('')}</div></details>
        <div class="actions"><button class="primary" id="new-game" type="button">New Game</button><button class="secondary" id="replay-game" type="button">Replay</button></div>
        ${seedLine()}
      </section>`;
    }

    // Results
    const result = scoreRound(cards, assignments());
    const actual = patternFor(result.correct);
    const answered = patternFor(result.submitted);
    const groupIndexes = [...new Set(cards.map(card => card.groupIndex))];
    const last = tutorial || round === settings.rounds - 1;
    const right = poemsInRightGroup(result.correct, result.submitted);
    const scoredByPoints = !tutorial && settings.scoring === 'points';
    return `
      <section class="results ${result.exact ? 'exact' : 'miss'}">
        <h1 tabindex="-1">${result.exact ? 'The pattern is yours.' : 'Not this time.'}</h1>
        ${result.exact ? '<div class="seal stamp" lang="ja" role="img" aria-label="Gyoku: a perfect answer">玉</div>' : ''}
        ${tip(result.exact ? 'That is a <span lang="ja">玉</span>: the whole pattern right. In the real game only an exact answer counts.' : 'Only an exact pattern scores. Below you can see how close you came and how each group is linked.')}
        <div class="compare">
          <figure><figcaption>Your answer</figcaption>${patternSvg(answered.groups, `${answered.ja} ${answered.romaji}`, { wide: true, className: 'mine' })}<p>${patternName(answered)}</p></figure>
          ${result.exact ? '' : `<figure><figcaption>The incense was</figcaption>${patternSvg(actual.groups, `${actual.ja} ${actual.romaji}`, { wide: true, className: 'draw' })}<p>${patternName(actual)}</p></figure>`}
        </div>
        <div class="pairs"><p>${escape(groupFeedback(right))}</p>${scoredByPoints ? `<p class="round-points">+${pointWord(right)}</p>` : result.exact ? '' : '<p class="fine">This count is only to show how close you came. It does not change your score: a <span lang="ja">玉</span> needs the exact pattern.</p>'}</div>
        <div class="groups">${groupIndexes.map(groupIndex => {
          const selected = cards.flatMap((card, index) => card.groupIndex === groupIndex ? [{ card, index }] : []);
          const { bucket, edges } = selected[0].card;
          const first = selected[0].card.poem;
          return `<article class="group-card">
            <p class="eyebrow">${selected.length === 1 ? 'On its own' : escape(kindLabel[bucket.kind])} · ${selected.length === 1 ? 'Poem' : 'Poems'} ${listed(selected.map(item => item.index + 1))}</p>
            <h2><span class="keep" lang="ja">${escape(first.chapter_title_ja)}</span> <span class="fine">${keepText(`${chapterEnglish(first.chapter_number)} · Chapter ${first.chapter_number}`)}</span></h2>
            <p class="context">${escape(bucket.context)}</p>
            ${edges.length ? sharedWording(bucket, edges) : '<p class="fine">No other poem in this round belongs with this one.</p>'}
            <div class="revealed">${selected.map(({ card, index }) => `<div class="slip small" data-sheet="${index + 1}"><p class="slip-no">${index + 1}</p>${slip(card.poem, `${noteFor(card.poem)}<p class="attribution">${escape(card.poem.speaker)} · <a href="${escape(card.poem.original_page_url)}" target="_blank" rel="noopener noreferrer">Source Text</a> · Poem ${card.poem.poem_id}</p>`, card)}</div>`).join('')}</div>
          </article>`;
        }).join('')}</div>
        <details class="chart"><summary>All 52 Patterns</summary><p class="fine">Gold: the incense. Dashed: your answer.</p><div class="chart-grid">${PATTERNS.map(p => {
          const key = patternKey(p);
          const cls = key === patternKey(actual) ? ' seen' : key === patternKey(answered) ? ' guess' : '';
          return `<div class="chart-cell${cls}">${patternSvg(p.groups)}<span lang="ja">${p.ja}</span><span class="romaji">${escape(p.romaji)}</span><span class="chart-en">${escape(p.english)}</span></div>`;
        }).join('')}</div></details>
        <div class="actions">${tutorial
          ? '<button class="secondary" id="back-to-howto" type="button">How to Play</button><button class="primary" id="start-after-tutorial" type="button">Start Game</button>'
          : `<button class="primary" id="next-round" type="button">${last ? 'Final Record' : 'Next Round'}</button>`}</div>
        ${tutorial ? '' : seedLine()}
      </section>`;
  }

  // The game seed with a Copy button, shown the same way after each round and on the final record.
  function seedLine() {
    return `<p class="fine seed-line">Game Seed <code>${escape(seed)}</code> <button type="button" class="link-button" id="copy-seed">Copy</button></p>`;
  }

  function tray() {
    return `<ol class="tray" aria-label="Poems read">${RIGHT_TO_LEFT.map(i =>
      `<li class="${i < position ? 'done' : i === position ? 'now' : ''}"><span>${i + 1}</span></li>`).join('')}</ol>`;
  }

  function dyeButton(i: number) {
    const color = colors[i];
    const dye = color === null ? null : DYES[color];
    const label = `Poem ${i + 1}: ${dye ? dye.name : 'no color yet'}`;
    return `<div class="dye-slot"><button type="button" class="dye${dye ? ` dye-${dye.id}` : ' empty'}" data-poem="${i}" aria-label="${label}" title="${label}">${dye ? `<span lang="ja">${dye.mark}</span>` : ''}</button><span class="dye-no">${i + 1}</span></div>`;
  }

  // The tip and slip for one reading position. All five are measured off-screen at the start of
  // a round so the space below can be reserved for the tallest, keeping the controls still.
  function readingSlip(i: number, animate: boolean) {
    const tipText = i === 0 ? `Read the poem and notice its wording and imagery. ${settings.reread ? 'In this game you can reopen it while grouping.' : 'Once you continue, you will not see it again until the answer.'}` : i === 4 ? `Last poem. Next you color all five${settings.reread ? '' : ' from memory'}.` : 'Does this poem echo the wording or imagery of one you have read? Some poems match nothing.';
    return `${tip(tipText)}<article class="slip${animate ? ' unfold' : ''}" data-sheet="${i + 1}"><p class="slip-no">${i + 1}</p>${slip(cards[i].poem)}</article>`;
  }

  function measureReading() {
    const body = root.querySelector<HTMLElement>('.reading-body');
    if (phase !== 'reading' || !body) return;
    const probe = document.createElement('div');
    probe.className = 'reading-body reading-probe';
    probe.setAttribute('aria-hidden', 'true');
    body.parentElement!.append(probe);
    let tallest = 0;
    for (let i = 0; i < cards.length; i++) {
      probe.innerHTML = readingSlip(i, false);
      tallest = Math.max(tallest, probe.getBoundingClientRect().height);
    }
    probe.remove();
    readingHeight = Math.ceil(tallest);
    if (readingHeight) body.style.minHeight = `${readingHeight}px`;
  }

  // Popups are laid over the page as extra elements; the page underneath is left untouched,
  // so nothing behind them re-animates when they open or close.
  function openPopup(which: number) {
    if (popup !== null) return;
    popup = which;
    root.insertAdjacentHTML('beforeend', popupHtml(which));
    const dialog = root.querySelector<HTMLElement>('.popup')!;
    root.querySelector('#close-popup')!.addEventListener('click', closePopup);
    root.querySelector('.veil')!.addEventListener('click', closePopup);
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') closePopup(); });
    dialog.focus({ preventScroll: true });
  }

  function closePopup() {
    leave('.popup, .veil', () => {
      const last = popup;
      popup = null;
      root.querySelectorAll('.popup, .veil').forEach(el => el.remove());
      root.querySelector<HTMLButtonElement>(`.reread[data-poem="${last}"]`)?.focus({ preventScroll: true });
    });
  }

  function popupHtml(i: number) {
    return `<div class="veil"></div><div class="popup slip" data-sheet="${i + 1}" role="dialog" aria-modal="true" aria-label="Poem ${i + 1}" tabindex="-1"><p class="slip-no">${i + 1}</p>${slip(cards[i].poem)}<div class="actions"><button type="button" class="secondary" id="close-popup">Close</button></div></div>`;
  }

  // Where the player asks for reduced motion, things still fade but nothing slides, grows or travels:
  // the stylesheet swaps its slides for fades, and the movements made here ask motionAllowed first.
  const canAnimate = () => typeof window.matchMedia === 'function'; // not in tests, where every change is immediate
  const motionAllowed = () => canAnimate() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Play a short exit animation on the matched elements, then continue.
  let leaving = false;
  function leave(selector: string, then: () => void) {
    const els = [...root.querySelectorAll<HTMLElement>(selector)];
    if (!canAnimate() || els.length === 0) { then(); return; }
    if (leaving) return;
    leaving = true;
    els.forEach(el => el.classList.add('leaving'));
    window.setTimeout(() => { leaving = false; then(); }, 220);
  }

  function go(next: typeof phase, fadeOld = false) {
    phase = next;
    render(true, fadeOld);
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

  // Move between home and its menus. The top bar stays; the next screen slides in over the last one
  // as it slides out, and the title sets off at once.
  function toMenu(next: Menu, direction: 'forward' | 'back') {
    if (leaving) return;
    play('click');
    moveTitle(() => {
      menu = next;
      enter = direction;
      const old = root.querySelector<HTMLElement>('.menu-screen')!;
      const template = document.createElement('template');
      template.innerHTML = menuScreen();
      const screen = template.content.firstElementChild as HTMLElement;
      enter = null;
      syncTop();
      old.before(screen); // first, so that looking up an id finds the new screen
      if (canAnimate()) {
        old.classList.remove('enter-forward', 'enter-back');
        old.classList.add(`exit-${direction}`);
        handOver(old, screen);
      } else old.remove();
      bindMenu(screen);
      screen.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    });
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

  // From a game back to the menus.
  function toIntro(next: Menu) {
    if (leaving) return;
    tutorial = false;
    menu = next;
    enter = next === 'home' ? 'back' : 'forward';
    moveTitle(() => go('intro', true));
  }

  function startRound() {
    cards = tutorial ? tutorialCards(db) : generateGameRound(db, seed, round);
    colors = Array(5).fill(null);
    position = 0;
    readingHeight = 0;
    play('begin');
    go('reading', true);
  }

  function startGame() {
    tutorial = false;
    round = 0;
    history = [];
    startRound();
  }

  /** Begin a game with these rules; a blank seed makes a new random game. */
  function begin(rules: Settings, typedSeed = '') {
    if (leaving) return;
    settings = { ...rules, rounds: clampRounds(rules.rounds) };
    seed = typedSeed.trim() || randomSeed();
    startGame();
  }

  /** Show the draft's values in the Customize form, with a reset button beside each one that differs from its preset. */
  function syncCustomize() {
    const base = PRESETS[draftPreset];
    root.querySelector('#preset-value')!.textContent = base.name;
    root.querySelectorAll('#preset-list [role="option"]').forEach(el => el.setAttribute('aria-selected', String(el.id === `preset-${draftPreset}`)));
    root.querySelector('#rounds')!.textContent = String(draft.rounds);
    button('#rounds-less').disabled = draft.rounds <= MIN_ROUNDS;
    button('#rounds-more').disabled = draft.rounds >= MAX_ROUNDS;
    root.querySelectorAll<HTMLInputElement>('input[name="reread"]').forEach(input => { input.checked = (input.value === 'on') === draft.reread; });
    root.querySelectorAll<HTMLInputElement>('input[name="scoring"]').forEach(input => { input.checked = input.value === draft.scoring; });
    const seedInput = root.querySelector<HTMLInputElement>('#seed')!;
    if (seedInput.value !== draftSeed) seedInput.value = draftSeed;
    const changed = (key: string) => key === 'seed' ? draftSeed !== '' : draft[key as keyof Settings] !== base.settings[key as keyof Settings];
    root.querySelectorAll<HTMLButtonElement>('.reset').forEach(el => {
      const label = root.querySelector(`#${el.dataset.reset}-label`)!.textContent;
      el.disabled = !changed(el.dataset.reset!); // CSS fades it out, keeping its place
      el.title = el.dataset.reset === 'seed' ? 'Clear the Seed' : `Reset to ${base.name}`;
      el.setAttribute('aria-label', el.dataset.reset === 'seed' ? 'Clear the Seed' : `Reset ${label} to ${base.name}`);
    });
  }

  const button = (selector: string) => root.querySelector<HTMLButtonElement>(selector)!;

  function bindCustomize(screen: HTMLElement) {
    const form = screen.querySelector<HTMLFormElement>('#custom-form');
    if (!form) return;
    syncCustomize();
    form.addEventListener('submit', event => event.preventDefault());
    const closePresets = bindDropdown(root.querySelector<HTMLElement>('.dropdown')!, value => {
      const next = value as Preset;
      draft = switchPreset(draft, draftPreset, next);
      draftPreset = preset = next;
      play('click');
      syncCustomize();
    });
    const step = (by: number) => () => { draft.rounds = clampRounds(draft.rounds + by); play('click'); syncCustomize(); };
    button('#rounds-less').addEventListener('click', step(-1));
    button('#rounds-more').addEventListener('click', step(1));
    root.querySelectorAll<HTMLInputElement>('input[name="reread"]').forEach(input => input.addEventListener('change', () => {
      draft.reread = input.value === 'on';
      play('click');
      syncCustomize();
    }));
    root.querySelectorAll<HTMLInputElement>('input[name="scoring"]').forEach(input => input.addEventListener('change', () => {
      draft.scoring = input.value as Scoring;
      play('click');
      syncCustomize();
    }));
    const seedInput = root.querySelector<HTMLInputElement>('#seed')!;
    seedInput.addEventListener('input', () => { draftSeed = seedInput.value; syncCustomize(); });
    seedInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); begin(draft, draftSeed); } });
    root.querySelectorAll<HTMLButtonElement>('.reset').forEach(el => el.addEventListener('click', () => {
      const key = el.dataset.reset!;
      if (key === 'seed') draftSeed = '';
      else draft = { ...draft, [key]: PRESETS[draftPreset].settings[key as keyof Settings] };
      play('click');
      syncCustomize();
      // The reset button is gone now, so focus goes to the control it reset.
      root.querySelector<HTMLElement>(`[data-row="${key}"] :is(.control input:checked, input.control, .control button:enabled)`)?.focus({ preventScroll: true });
    }));
    // Explainers: shown on hover (CSS), or opened by a tap or the keyboard; one at a time.
    const helps = [...root.querySelectorAll<HTMLButtonElement>('.help-button')];
    const openHelp = (which: HTMLButtonElement | null) => helps.forEach(el => el.setAttribute('aria-expanded', String(el === which)));
    screen.addEventListener('click', event => {
      const hit = (event.target as Element).closest<HTMLButtonElement>('.help-button');
      if (!hit && (event.target as Element).closest('.help-tip')) return;
      if (hit) closePresets();
      openHelp(hit?.getAttribute('aria-expanded') === 'true' ? null : hit);
      if (hit) hit.nextElementSibling?.scrollIntoView?.({ block: 'nearest' }); // where the form itself scrolls
    });
    form.addEventListener('keydown', event => { if (event.key === 'Escape') openHelp(null); });
    button('#custom-begin').addEventListener('click', () => begin(draft, draftSeed));
  }

  /**
   * A dropdown drawn by the game instead of the browser: a button and a list under it. Works with a
   * mouse, touch or the keyboard (arrows, Home, End, Enter, Escape). Returns a function that closes it.
   */
  function bindDropdown(dropdown: HTMLElement, choose: (value: string) => void) {
    const box = dropdown.querySelector<HTMLButtonElement>('[role="combobox"]')!;
    const options = [...dropdown.querySelectorAll<HTMLElement>('[role="option"]')];
    let active = 0;
    const isOpen = () => box.getAttribute('aria-expanded') === 'true';
    const mark = (i: number) => {
      active = Math.min(options.length - 1, Math.max(0, i));
      options.forEach((el, j) => el.classList.toggle('active', j === active));
      box.setAttribute('aria-activedescendant', options[active].id);
    };
    const open = () => {
      box.setAttribute('aria-expanded', 'true');
      mark(options.findIndex(el => el.getAttribute('aria-selected') === 'true'));
    };
    const close = () => {
      box.setAttribute('aria-expanded', 'false');
      box.removeAttribute('aria-activedescendant');
    };
    const pick = (i: number) => { close(); if (options[i].getAttribute('aria-selected') !== 'true') choose(options[i].dataset.value!); };
    box.addEventListener('click', () => { if (isOpen()) close(); else open(); });
    box.addEventListener('blur', close);
    box.addEventListener('keydown', event => {
      const { key } = event;
      if (!isOpen()) {
        if (key === 'ArrowDown' || key === 'ArrowUp') { event.preventDefault(); open(); }
        return;
      }
      if (key === 'ArrowDown') mark(active + 1);
      else if (key === 'ArrowUp') mark(active - 1);
      else if (key === 'Home') mark(0);
      else if (key === 'End') mark(options.length - 1);
      else if (key === 'Enter' || key === ' ') pick(active);
      else if (key === 'Escape') close();
      else return;
      event.preventDefault();
    });
    options.forEach((el, i) => {
      el.addEventListener('pointerdown', event => event.preventDefault()); // keep focus on the button, so the list stays open for the click
      el.addEventListener('mousedown', event => event.preventDefault());
      el.addEventListener('pointerenter', () => mark(i));
      el.addEventListener('click', () => pick(i));
    });
    return close;
  }

  function cycle(i: number, step: 1 | -1) {
    const current = colors[i];
    colors[i] = current === null ? (step === 1 ? 0 : DYES.length - 1) : (current + step + DYES.length) % DYES.length;
    const joined = colors.some((c, j) => j !== i && c === colors[i]);
    play(joined ? 'pluck' : 'click');
    // Update the screen in place: the button must stay the same one while it is being pressed.
    const next = document.createElement('template');
    next.innerHTML = content();
    const swap = (selector: string, change: (el: HTMLElement, to: HTMLElement) => void) =>
      change(root.querySelector<HTMLElement>(`#main ${selector}`)!, next.content.querySelector<HTMLElement>(selector)!);
    swap('.live-pattern', (el, to) => el.replaceChildren(...to.childNodes));
    swap(`.dye[data-poem="${i}"]`, (el, to) => {
      const pressed = el.classList.contains('pressed');
      el.className = to.className;
      el.classList.toggle('pressed', pressed);
      el.title = to.title;
      el.setAttribute('aria-label', to.getAttribute('aria-label')!);
      el.replaceChildren(...to.childNodes);
    });
    swap('#submit-answer', (el, to) => { (el as HTMLButtonElement).disabled = (to as HTMLButtonElement).disabled; });
  }

  /** Bind a menu screen's own buttons; the header around it is bound once, in bind. */
  function bindMenu(screen: HTMLElement) {
    screen.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach(input => input.addEventListener('change', () => {
      preset = input.value as Preset;
      screen.querySelectorAll('.mode').forEach(label => label.classList.toggle('chosen', label.contains(input) && input.checked));
    }));
    screen.querySelector('#start-menu')?.addEventListener('click', () => toMenu('start', 'forward'));
    screen.querySelector('#howto-button')?.addEventListener('click', () => toMenu('howto', 'forward'));
    screen.querySelector('#credits-button')?.addEventListener('click', () => toMenu('credits', 'forward'));
    screen.querySelector('#back')?.addEventListener('click', () => toMenu(menu === 'custom' ? 'start' : 'home', 'back'));
    screen.querySelector('#customize')?.addEventListener('click', () => {
      if (draftPreset !== preset) { draft = { ...PRESETS[preset].settings }; draftPreset = preset; draftSeed = ''; }
      toMenu('custom', 'forward');
    });
    screen.querySelector('#start-button')?.addEventListener('click', () => begin(PRESETS[preset].settings));
    screen.querySelector('#tutorial-button')?.addEventListener('click', () => {
      settings = { ...PRESETS[preset].settings };
      tutorial = true;
      startRound();
    });
    bindCustomize(screen);
  }

  /** Bind the top bar, once: it outlives every screen. */
  function bindTop() {
    root.querySelector('#sound-toggle')?.addEventListener('click', () => {
      setSoundEnabled(!soundEnabled());
      const button = root.querySelector<HTMLButtonElement>('#sound-toggle')!;
      button.title = soundEnabled() ? 'Sound On' : 'Sound Off';
      button.setAttribute('aria-pressed', String(soundEnabled()));
      play('click');
    });
    root.querySelector('#brand-home')?.addEventListener('click', () => { if (phase === 'intro') toMenu('home', 'back'); else toIntro('home'); });
  }

  function bind() {
    const screen = root.querySelector<HTMLElement>('#main .menu-screen');
    if (screen) bindMenu(screen);
    root.querySelector('#next')?.addEventListener('click', () => {
      if (leaving) return; // mid-animation: this press does not advance, so it makes no sound
      play('paper');
      leave('.stage-reading .slip', () => { if (position < 4) { position++; go('reading'); } else go('grouping', true); });
    });
    root.querySelectorAll<HTMLButtonElement>('.dye').forEach(button => {
      const i = Number(button.dataset.poem);
      button.addEventListener('click', () => cycle(i, 1));
      button.addEventListener('contextmenu', event => { event.preventDefault(); cycle(i, -1); });
      onTouch(button, () => cycle(i, 1), () => cycle(i, -1));
      button.addEventListener('keydown', event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); cycle(i, event.key === 'ArrowUp' ? 1 : -1); }
      });
    });
    root.querySelectorAll<HTMLButtonElement>('.reread').forEach(button => button.addEventListener('click', () => {
      play('paper');
      openPopup(Number(button.dataset.poem));
    }));
    root.querySelector('#submit-answer')?.addEventListener('click', () => {
      if (!complete()) return;
      const { exact, correct, submitted } = scoreRound(cards, assignments());
      if (!tutorial) history.push({ cards, assignments: assignments(), exact, right: poemsInRightGroup(correct, submitted) });
      play(exact ? 'gyoku' : 'pluck');
      go('results', true);
    });
    root.querySelector('#start-after-tutorial')?.addEventListener('click', () => toIntro('start'));
    root.querySelector('#back-to-howto')?.addEventListener('click', () => toIntro('howto'));
    root.querySelector('#next-round')?.addEventListener('click', () => {
      if (round < settings.rounds - 1) { round++; startRound(); return; }
      play('begin');
      go('summary', true);
    });
    root.querySelector('#replay-game')?.addEventListener('click', startGame);
    root.querySelector('#new-game')?.addEventListener('click', () => toIntro('home'));
    root.querySelector('#copy-seed')?.addEventListener('click', () => {
      const copy = root.querySelector<HTMLButtonElement>('#copy-seed')!;
      void navigator.clipboard?.writeText(seed).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Copy Failed'; });
    });
  }

  preloadSound();
  stopDoubleTapZoom(root);
  root.addEventListener('pointerdown', warmUpSound, { once: true });
  root.addEventListener('keydown', warmUpSound, { once: true });
  window.addEventListener('resize', () => { readingHeight = 0; measureReading(); });
  void document.fonts?.ready.then(() => { readingHeight = 0; measureReading(); });
  render(false);
}
