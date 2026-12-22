import { pieces, type Bucket, type Database, type Edge, type Piece } from './buckets';
import { chapterEnglish, PATTERNS, patternFor, patternKey, patternSvg, type GenjiPattern } from './genjikou';
import { correctLabels, edgesAmong, generateGameRound, scoreRound, type Card } from './round';
import { play, preloadSound, setSoundEnabled, soundEnabled, warmUpSound } from './sound';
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
export const PRESETS: Record<Preset, { name: string; text: string; settings: Settings }> = {
  easy: { name: 'Easy', text: 'Reopen any poem while you group them. Earn a point for each poem in exactly the right group.', settings: { rounds: ROUNDS_PER_GAME, reread: true, scoring: 'points' } },
  normal: { name: 'Normal', text: 'Each poem is gone once you move on. Only an exact pattern earns a <span lang="ja">玉</span>.', settings: { rounds: ROUNDS_PER_GAME, reread: false, scoring: 'gyoku' } },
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
// Code-drawn speaker; the waves hide and a cross shows when sound is off (CSS, by aria-pressed).
const SOUND_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke-width="1.2"/><path class="wave" d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path class="wave" d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/><path class="mute" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`;

const CREDITS = `<p class="credits-lead">A research prototype, made for a class project.</p>
<h3>Poems</h3>
<p>The 795 waka of the <i>Tale of Genji</i>, with chapter texts and notes, from <a href="https://genji-monogatari.net/html/" target="_blank" rel="noopener noreferrer">Genji Monogatari no Sekai</a>.</p>
<h3>English</h3>
<p>The English glosses of the poems and of their shared wording were drafted for this project with AI assistance and are not a published translation. No specialist has reviewed them, so the glosses, the groupings and the links between poems are all provisional.</p>
<h3>Sounds</h3>
<ul class="credit-list">
<li><span class="credit-what">Wood block</span><span><a href="https://freesound.org/s/205999/" target="_blank" rel="noopener noreferrer">Fischtrommel_<wbr>Muyu.mp3</a> by the_very_Real_Horst, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, trimmed and level-adjusted</span></li>
<li><span class="credit-what">Paper</span><span><a href="https://freesound.org/s/181774/" target="_blank" rel="noopener noreferrer">rustling paper.wav</a> by keweldog, CC0</span></li>
<li><span class="credit-what">Singing bowls</span><span><a href="https://freesound.org/s/116315/" target="_blank" rel="noopener noreferrer">Big Singing Bowl</a> by Garuda1982 and <a href="https://freesound.org/s/365416/" target="_blank" rel="noopener noreferrer">Tibetan_<wbr>Singing_<wbr>Bowls_<wbr>Improv.wav</a> by RutgerMuller, CC0</span></li>
<li><span class="credit-what">Koto</span><span><a href="https://freesound.org/s/365215/" target="_blank" rel="noopener noreferrer">Japan_<wbr>Koto_<wbr>My_<wbr>Amateur_<wbr>Improv_<wbr>Session_<wbr>2.wav</a> by RutgerMuller, CC0</span></li>
</ul>
<p class="fine">All from Freesound.</p>
<h3>Fonts</h3>
<ul class="credit-list">
<li><span class="credit-what">English</span><span><a href="https://github.com/productiontype/Newsreader" target="_blank" rel="noopener noreferrer">Newsreader</a> by Production Type, SIL Open Font License 1.1</span></li>
<li><span class="credit-what">Japanese</span><span><a href="https://github.com/notofonts/noto-cjk" target="_blank" rel="noopener noreferrer">Noto Serif JP</a> by Google, SIL Open Font License 1.1</span></li>
</ul>
<h3>Artwork</h3>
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
  const pointWord = (n: number) => `${n} point${n === 1 ? '' : 's'}`;
  const scoreLabel = () => settings.scoring === 'points' ? pointWord(points()) : `${gyoku()} <span lang="ja">玉</span>`;
  const gameName = () => { const p = presetOf(settings); return p ? PRESETS[p].name : 'Custom'; };
  const roundLabel = () => tutorial ? 'Practice' : phase === 'summary' ? 'Evening complete' : `Round ${round + 1} of ${settings.rounds}`;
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

  const soundButton = (extra = '') => `<button id="sound-toggle" class="icon-button sound${extra}" type="button" aria-pressed="${soundEnabled()}" aria-label="Sound" title="${soundEnabled() ? 'Sound on' : 'Sound off'}">${SOUND_ICON}</button>`;

  function render(focus = true) {
    popup = null; // a full render never keeps a popup; popups open on top without re-rendering
    // Home and its menus have no bar: the title is the brand, and the sound button floats in a corner.
    root.innerHTML = phase === 'intro'
      ? `${soundButton(' floating')}<main id="main" class="stage stage-intro" tabindex="-1">${menuScreen()}</main>`
      : `<header class="bar">
        <a class="brand" href="./" aria-label="Genji-kō home"><span lang="ja">源氏香</span><span class="brand-en">Genji-kō</span></a>
        <span class="where">${keep([escape(roundLabel()), gameName(), ...(tutorial ? [] : [scoreLabel()])])}</span>
        ${soundButton()}
      </header>
      <main id="main" class="stage stage-${phase}" tabindex="-1">${content()}</main>`;
    enter = null;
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
        <p class="tagline">795 waka from the <i>Tale of Genji</i></p>
        <nav class="menu-buttons" aria-label="Main menu">
          <button id="start-menu" class="primary" type="button">Start Game</button>
          <button id="howto-button" class="secondary" type="button">How to Play</button>
          <button id="credits-button" class="secondary" type="button">Credits</button>
        </nav>`);

    if (menu === 'howto') return screen('howto', `
        <h1 tabindex="-1">How to Play</h1>
        <p class="lead">In Genji-kō, guests smell five incenses and say which were the same, answering with one of fifty-two patterns named after chapters of the Tale. Here the incense is poetry.</p>
        <ol class="steps">
          <li><strong>Listen</strong> Five poems arrive one by one. Poems that belong together come from one moment in the Tale and echo each other's wording or imagery. Some stand alone.</li>
          <li><strong>Remember</strong> Each poem folds away once you move on. On Easy you can reopen them while grouping.</li>
          <li><strong>Answer</strong> Color the five poems into groups to form the pattern. On Normal only an exact pattern earns a <span lang="ja">玉</span>; on Easy each poem in exactly the right group earns a point.</li>
        </ol>
        <p class="fine">The Practice Round walks through one round step by step, and is not scored.</p>
        <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="tutorial-button" class="primary" type="button">Practice Round</button></div>`);

    if (menu === 'credits') return screen('credits', `
        <div class="slip credits"><h1 tabindex="-1">Credits</h1>${CREDITS}</div>
        <div class="actions"><button id="back" class="secondary" type="button">Back</button></div>`);

    if (menu === 'start') return screen('start', `
        <h1 tabindex="-1">Start Game</h1>
        <fieldset class="modes"><legend class="sr-only">Game mode</legend>${(Object.keys(PRESETS) as Preset[]).map(key =>
          `<label class="mode${key === preset ? ' chosen' : ''}"><input type="radio" name="mode" value="${key}" ${key === preset ? 'checked' : ''}><strong>${PRESETS[key].name}</strong><span>${PRESETS[key].text}</span></label>`).join('')}</fieldset>
        <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="customize" class="secondary" type="button">Customize</button><button id="start-button" class="primary" type="button">Begin</button></div>`);

    // Customize: every value starts at the chosen preset's; a reset button appears beside any value changed from it.
    const base = PRESETS[draftPreset].settings;
    const reset = (key: string, changed: boolean, label: string) =>
      `<button type="button" class="reset" data-reset="${key}" aria-label="Reset ${label} to ${PRESETS[draftPreset].name}" title="Reset to ${PRESETS[draftPreset].name}"${changed ? '' : ' hidden'}>${RESET_ICON}</button>`;
    return screen('custom', `
        <h1 tabindex="-1">Customize</h1>
        <form class="slip custom-form" id="custom-form" autocomplete="off">
          <label class="field" for="preset"><span class="field-name">Preset<small>The values to start from</small></span></label>
          <span class="control"><select id="preset">${(Object.keys(PRESETS) as Preset[]).map(key => `<option value="${key}"${key === draftPreset ? ' selected' : ''}>${PRESETS[key].name}</option>`).join('')}</select></span><span class="reset-slot"></span>

          <span class="field" id="rounds-label"><span class="field-name">Rounds</span></span>
          <span class="control stepper" role="group" aria-labelledby="rounds-label"><button type="button" id="rounds-less" aria-label="Fewer rounds"${draft.rounds <= MIN_ROUNDS ? ' disabled' : ''}>−</button><output id="rounds" aria-live="polite">${draft.rounds}</output><button type="button" id="rounds-more" aria-label="More rounds"${draft.rounds >= MAX_ROUNDS ? ' disabled' : ''}>+</button></span>
          <span class="reset-slot">${reset('rounds', draft.rounds !== base.rounds, 'rounds')}</span>

          <label class="field" for="reread"><span class="field-name">Reopen poems while grouping<small>Reread any poem before you answer</small></span></label>
          <span class="control"><input type="checkbox" role="switch" id="reread" class="switch"${draft.reread ? ' checked' : ''}></span>
          <span class="reset-slot">${reset('reread', draft.reread !== base.reread, 'rereading')}</span>

          <span class="field" id="scoring-label"><span class="field-name">Scoring<small>${draft.scoring === 'points' ? 'A point for each poem in exactly the right group' : 'A <span lang="ja">玉</span> only for an exact pattern'}</small></span></span>
          <span class="control segmented" role="radiogroup" aria-labelledby="scoring-label">${(['gyoku', 'points'] as const).map(value =>
            `<label><input type="radio" name="scoring" value="${value}"${draft.scoring === value ? ' checked' : ''}><span>${value === 'gyoku' ? 'Exact <span lang="ja">玉</span>' : 'Points'}</span></label>`).join('')}</span>
          <span class="reset-slot">${reset('scoring', draft.scoring !== base.scoring, 'scoring')}</span>

          <label class="field" for="seed"><span class="field-name">Game seed<small>Optional. Enter one to replay a game</small></span></label>
          <span class="control"><input id="seed" maxlength="100" placeholder="Random" spellcheck="false" autocapitalize="off" value="${escape(draftSeed)}"></span>
          <span class="reset-slot">${reset('seed', draftSeed !== '', 'the seed')}</span>
        </form>
        <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="custom-begin" class="primary" type="button" form="custom-form">Begin</button></div>`);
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
          <h1 tabindex="-1">${points()} <em>of ${5 * settings.rounds} points</em></h1>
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
            <div class="revealed">${selected.map(({ card, index }) => `<div class="slip small"><p class="slip-no">${index + 1}</p>${slip(card.poem, `${noteFor(card.poem)}<p class="attribution">${escape(card.poem.speaker)} · <a href="${escape(card.poem.original_page_url)}" target="_blank" rel="noopener noreferrer">Source Text</a> · Poem ${card.poem.poem_id}</p>`, card)}</div>`).join('')}</div>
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
    return `${tip(tipText)}<article class="slip${animate ? ' unfold' : ''}"><p class="slip-no">${i + 1}</p>${slip(cards[i].poem)}</article>`;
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
    return `<div class="veil"></div><div class="popup slip" role="dialog" aria-modal="true" aria-label="Poem ${i + 1}" tabindex="-1"><p class="slip-no">${i + 1}</p>${slip(cards[i].poem)}<div class="actions"><button type="button" class="secondary" id="close-popup">Close</button></div></div>`;
  }

  // Play a short exit animation on the matched elements, then continue. Skipped where motion
  // is reduced or unsupported, so the change is immediate there (and in tests).
  let leaving = false;
  function leave(selector: string, then: () => void) {
    const els = [...root.querySelectorAll<HTMLElement>(selector)];
    const motion = typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!motion || els.length === 0) { then(); return; }
    if (leaving) return;
    leaving = true;
    els.forEach(el => el.classList.add('leaving'));
    window.setTimeout(() => { leaving = false; then(); }, 220);
  }

  function go(next: typeof phase) {
    phase = next;
    popup = null;
    render();
    window.scrollTo?.(0, 0);
  }

  // Move between home and its menus: the current screen slides out, the next slides in from the other side.
  function toMenu(next: Menu, direction: 'forward' | 'back') {
    play('click');
    root.querySelector('.menu-screen')?.classList.add(`exit-${direction}`);
    leave('.menu-screen', () => { menu = next; enter = direction; go('intro'); });
  }

  // From a game back to the menus (after the Practice Round or a finished game).
  function toIntro(next: Menu) {
    menu = next;
    enter = 'forward';
    go('intro');
  }

  function startRound() {
    cards = tutorial ? tutorialCards(db) : generateGameRound(db, seed, round);
    colors = Array(5).fill(null);
    position = 0;
    readingHeight = 0;
    play('begin');
    go('reading');
  }

  function startGame() {
    tutorial = false;
    round = 0;
    history = [];
    startRound();
  }

  /** Begin a game with these rules; a blank seed makes a new random game. */
  function begin(rules: Settings, typedSeed = '') {
    settings = { ...rules, rounds: clampRounds(rules.rounds) };
    seed = typedSeed.trim() || randomSeed();
    leave('.menu-screen', startGame);
  }

  // Customize redraws itself after each change, keeping focus on the control that changed.
  function redrawCustom(focusId: string) {
    render(false);
    root.querySelector<HTMLElement>(`#${focusId}`)?.focus({ preventScroll: true });
  }

  function bindCustomize() {
    const form = root.querySelector<HTMLFormElement>('#custom-form');
    if (!form) return;
    form.addEventListener('submit', event => event.preventDefault());
    root.querySelector<HTMLSelectElement>('#preset')!.addEventListener('change', event => {
      const next = (event.target as HTMLSelectElement).value as Preset;
      draft = switchPreset(draft, draftPreset, next);
      draftPreset = preset = next;
      redrawCustom('preset');
    });
    const step = (by: number, id: string) => () => { draft.rounds = clampRounds(draft.rounds + by); play('click'); redrawCustom(root.querySelector<HTMLButtonElement>(`#${id}`)!.disabled ? 'rounds-less' : id); };
    root.querySelector('#rounds-less')!.addEventListener('click', step(-1, 'rounds-less'));
    root.querySelector('#rounds-more')!.addEventListener('click', step(1, 'rounds-more'));
    root.querySelector<HTMLInputElement>('#reread')!.addEventListener('change', event => { draft.reread = (event.target as HTMLInputElement).checked; redrawCustom('reread'); });
    root.querySelectorAll<HTMLInputElement>('input[name="scoring"]').forEach(input => input.addEventListener('change', () => {
      draft.scoring = input.value as Scoring;
      redrawCustom(`custom-form input[value="${input.value}"]`);
    }));
    // Typing a seed only shows or hides its reset button, so the field keeps its cursor.
    const seedInput = root.querySelector<HTMLInputElement>('#seed')!;
    seedInput.addEventListener('input', () => {
      draftSeed = seedInput.value;
      root.querySelector<HTMLButtonElement>('[data-reset="seed"]')!.hidden = draftSeed === '';
    });
    seedInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); begin(draft, draftSeed); } });
    root.querySelectorAll<HTMLButtonElement>('.reset').forEach(button => button.addEventListener('click', () => {
      const key = button.dataset.reset!;
      if (key === 'seed') draftSeed = '';
      else (draft as Record<string, unknown>)[key] = PRESETS[draftPreset].settings[key as keyof Settings];
      play('click');
      redrawCustom(key === 'scoring' ? `custom-form input[value="${draft.scoring}"]` : key === 'rounds' ? 'rounds-more' : key);
    }));
    root.querySelector('#custom-begin')!.addEventListener('click', () => begin(draft, draftSeed));
  }

  function cycle(i: number, step: 1 | -1) {
    const current = colors[i];
    colors[i] = current === null ? (step === 1 ? 0 : DYES.length - 1) : (current + step + DYES.length) % DYES.length;
    const joined = colors.some((c, j) => j !== i && c === colors[i]);
    play(joined ? 'pluck' : 'click');
    render(false);
    root.querySelector<HTMLButtonElement>(`.dye[data-poem="${i}"]`)?.focus();
  }

  function bind() {
    root.querySelector('#sound-toggle')?.addEventListener('click', () => {
      setSoundEnabled(!soundEnabled());
      const button = root.querySelector<HTMLButtonElement>('#sound-toggle')!;
      button.title = soundEnabled() ? 'Sound on' : 'Sound off';
      button.setAttribute('aria-pressed', String(soundEnabled()));
      play('click');
    });
    root.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach(input => input.addEventListener('change', () => {
      preset = input.value as Preset;
      root.querySelectorAll('.mode').forEach(label => label.classList.toggle('chosen', label.contains(input) && input.checked));
    }));
    root.querySelector('#start-menu')?.addEventListener('click', () => toMenu('start', 'forward'));
    root.querySelector('#howto-button')?.addEventListener('click', () => toMenu('howto', 'forward'));
    root.querySelector('#credits-button')?.addEventListener('click', () => toMenu('credits', 'forward'));
    root.querySelector('#back')?.addEventListener('click', () => toMenu(menu === 'custom' ? 'start' : 'home', 'back'));
    root.querySelector('#customize')?.addEventListener('click', () => {
      if (draftPreset !== preset) { draft = { ...PRESETS[preset].settings }; draftPreset = preset; draftSeed = ''; }
      toMenu('custom', 'forward');
    });
    root.querySelector('#start-button')?.addEventListener('click', () => begin(PRESETS[preset].settings));
    root.querySelector('#tutorial-button')?.addEventListener('click', () => {
      settings = { ...PRESETS[preset].settings };
      tutorial = true;
      leave('.menu-screen', startRound);
    });
    bindCustomize();
    root.querySelector('#next')?.addEventListener('click', () => {
      if (leaving) return; // mid-animation: this press does not advance, so it makes no sound
      play('paper');
      leave('.stage-reading .slip', () => { if (position < 4) { position++; go('reading'); } else go('grouping'); });
    });
    root.querySelectorAll<HTMLButtonElement>('.dye').forEach(button => {
      const i = Number(button.dataset.poem);
      let longPress = false;
      let timer: number | undefined;
      button.addEventListener('click', () => { if (longPress) { longPress = false; return; } cycle(i, 1); });
      button.addEventListener('contextmenu', event => { event.preventDefault(); if (!longPress) cycle(i, -1); });
      button.addEventListener('touchstart', () => { timer = window.setTimeout(() => { longPress = true; cycle(i, -1); }, 550); }, { passive: true });
      button.addEventListener('touchend', () => clearTimeout(timer));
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
      go('results');
    });
    root.querySelector('#start-after-tutorial')?.addEventListener('click', () => { tutorial = false; toIntro('start'); });
    root.querySelector('#back-to-howto')?.addEventListener('click', () => { tutorial = false; toIntro('howto'); });
    root.querySelector('#next-round')?.addEventListener('click', () => {
      if (round < settings.rounds - 1) { round++; startRound(); return; }
      play('begin');
      go('summary');
    });
    root.querySelector('#replay-game')?.addEventListener('click', startGame);
    root.querySelector('#new-game')?.addEventListener('click', () => toIntro('home'));
    root.querySelector('#copy-seed')?.addEventListener('click', () => {
      const copy = root.querySelector<HTMLButtonElement>('#copy-seed')!;
      void navigator.clipboard?.writeText(seed).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Copy failed'; });
    });
  }

  preloadSound();
  root.addEventListener('pointerdown', warmUpSound, { once: true });
  root.addEventListener('keydown', warmUpSound, { once: true });
  window.addEventListener('resize', () => { readingHeight = 0; measureReading(); });
  void document.fonts?.ready.then(() => { readingHeight = 0; measureReading(); });
  render(false);
}
