// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import rawBuckets from '../data/genji_buckets.json';
import rawPoems from '../data/genji_poems.json';
import { parseDatabase, pieces } from '../src/buckets';
import { patternFor } from '../src/genjikou';
import { mountGame } from '../src/app';
import { groupFeedback, poemsInRightGroup, presetOf, PRESETS, randomSeed, ROUNDS_PER_GAME, sharedWords, shownWords, switchPreset, tutorialCards } from '../src/game';
import { listed } from '../src/shared/text';
import { correctLabels, generateGameRound, generateRound, roundViolation } from '../src/round';

// Japanese-only database (no glosses): the fallback display.
const db = parseDatabase(rawPoems, rawBuckets);
let root: HTMLDivElement;
const button = (id: string) => root.querySelector<HTMLButtonElement>(id)!;
// Color each poem: label A = first dye (one click), B = second (two clicks), …
const answer = (labels: string[]) => labels.forEach((label, i) => {
  for (let k = 0; k <= label.charCodeAt(0) - 65; k++) root.querySelector<HTMLButtonElement>(`.dye[data-poem="${i}"]`)!.click();
});
const readAll = () => { for (let i = 0; i < 5; i++) button('#next').click(); };
// Home → Start Game, with a preset chosen.
const openStart = (mode = 'normal') => {
  button('#start-menu').click();
  root.querySelector<HTMLInputElement>(`input[name="mode"][value="${mode}"]`)!.click();
};
const typeSeed = (seed: string) => {
  const input = root.querySelector<HTMLInputElement>('#seed')!;
  input.value = seed;
  input.dispatchEvent(new Event('input'));
};
// Play a seed: Start Game → Customize → type the seed → Begin.
const playSeed = (seed: string, mode = 'normal') => {
  openStart(mode);
  button('#customize').click();
  typeSeed(seed);
  button('#custom-begin').click();
};
const openPractice = () => { button('#howto-button').click(); button('#tutorial-button').click(); };

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  root = document.querySelector('#app')!;
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve()); // jsdom cannot play audio
  mountGame(root, db);
});

describe('game', () => {
  it('shows one poem at a time and hides answers until submission', () => {
    const cards = generateRound(db, 'genji-game-1#1');
    playSeed('genji-game-1');
    for (let i = 0; i < 5; i++) {
      expect(root.querySelectorAll('main .ja')).toHaveLength(1);
      expect(root.querySelector('main .ja')!.textContent).toBe(cards[i].poem.japanese.split('/').join(''));
      for (const card of cards) { // the header and footer name Genji, so look only at the stage
        expect(root.querySelector('main')!.textContent).not.toContain(card.bucket.bucket_id);
        expect(root.querySelector('main')!.textContent).not.toContain(card.poem.speaker);
      }
      button('#next').click();
    }
    expect(root.querySelector('.ja')).toBeNull();
    expect(root.querySelectorAll('.dye.empty')).toHaveLength(5);
    answer(correctLabels(cards));
    button('#submit-answer').click();
    expect(root.querySelector('.seal.stamp')).not.toBeNull();
    expect(root.textContent).toContain(patternFor(correctLabels(cards)).romaji);
    // Each group shows its poems in story order and its shared words on one line; each poem with a
    // partner marks the words it shares with the others, exactly where its highlights place them.
    for (const group of root.querySelectorAll('.group-card')) {
      const slips = [...group.querySelectorAll('.revealed .slip')];
      const ids = slips.map(slip => Number(slip.querySelector('.attribution')!.textContent!.match(/Poem (\d+)/)![1]));
      expect(ids).toEqual([...ids].sort((a, b) => a - b));
      const cardOf = (slip: Element) => cards[Number(slip.querySelector('.slip-no')!.textContent) - 1];
      const { bucket, edges } = cardOf(slips[0]);
      const words = sharedWords(bucket, edges);
      expect([...group.querySelectorAll('.hooks .hook')].map(el => el.textContent)).toEqual(words.map(word => word.ja));
      expect([...group.querySelectorAll('.hooks .hook-en')].map(el => el.textContent)).toEqual(words.map(word => word.en));
      for (const slip of slips) {
        const card = cardOf(slip);
        const marked = [...slip.querySelectorAll('.ja mark')].map(mark => mark.textContent);
        if (slips.length === 1) { expect(slip.querySelector('mark')).toBeNull(); continue; }
        const shown = shownWords(card.edges, card.poem.poem_id);
        const expected = pieces(card.bucket.highlights[card.poem.poem_id].ja).filter(piece => piece.words.some(word => shown.has(word)));
        expect(marked).toEqual(expected.map(piece => piece.text));
        expect(marked.length).toBeGreaterThan(0);
        expect(slip.querySelector('.ja')!.textContent).toBe(card.poem.japanese.split('/').join(''));
        expect(slip.querySelectorAll('.ja > span')).toHaveLength(5);
      }
    }
  });

  it('cycles color buttons, draws the pattern live, and enables submit only when all are colored', () => {
    playSeed('genji-game-1');
    readAll();
    expect(button('#submit-answer').disabled).toBe(true);
    // Buttons run right to left: poem 1 is the last in document order.
    expect([...root.querySelectorAll<HTMLButtonElement>('.dye')].map(b => b.dataset.poem)).toEqual(['4', '3', '2', '1', '0']);
    answer(['A', 'B', 'C', 'B']);
    expect(button('#submit-answer').disabled).toBe(true);
    expect(root.querySelector('.live-name')!.textContent).toContain('Color 1 more poem.');
    root.querySelector<HTMLButtonElement>('.dye[data-poem="4"]')!.click(); // poem 5 → first color
    expect(root.querySelector('.live-name')!.textContent).toContain('真木柱');
    expect(button('#submit-answer').disabled).toBe(false);
    // Cycling past the fifth color wraps to the first; right-click steps back.
    const first = root.querySelector<HTMLButtonElement>('.dye[data-poem="0"]')!;
    expect(first.className).toContain('dye-ai');
    for (let k = 0; k < 5; k++) root.querySelector<HTMLButtonElement>('.dye[data-poem="0"]')!.click();
    expect(root.querySelector('.dye[data-poem="0"]')!.className).toContain('dye-ai');
    root.querySelector('.dye[data-poem="0"]')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    expect(root.querySelector('.dye[data-poem="0"]')!.className).toContain('dye-fuji');
  });

  it('steps a color back once per hold and forward once per tap on a touch screen', () => {
    vi.useFakeTimers();
    try {
      playSeed('genji-game-1');
      readAll();
      const dye = root.querySelector<HTMLButtonElement>('.dye[data-poem="0"]')!;
      const touch = (type: string) => {
        const finger = { clientX: 0, clientY: 0 };
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.assign(event, { touches: type === 'touchend' ? [] : [finger], changedTouches: [finger] });
        dye.dispatchEvent(event);
        return event;
      };
      expect(touch('touchstart').defaultPrevented).toBe(true); // no text selection, menu or click from the browser
      vi.advanceTimersByTime(3000);
      expect(dye.className).toContain('dye-fuji');
      touch('touchend');
      expect(dye.className).toContain('dye-fuji');
      touch('touchstart');
      vi.advanceTimersByTime(100);
      touch('touchend');
      expect(dye.className).toContain('dye-ai');
      expect(dye.isConnected).toBe(true); // the button under the finger is never replaced
    } finally { vi.useRealTimers(); }
  });

  it('plays five rounds, counts only exact patterns, and summarizes', () => {
    playSeed('genji-game-1');
    let expected = 0;
    for (let round = 0; round < ROUNDS_PER_GAME; round++) {
      const cards = generateGameRound(db, 'genji-game-1', round);
      expect(root.querySelector('.where')!.textContent).toContain(`Round ${round + 1} of ${ROUNDS_PER_GAME}`);
      readAll();
      const right = correctLabels(cards);
      // Rounds 1, 3, 5 exact; rounds 2 and 4 wrong (a different pattern).
      const labels = round % 2 === 0 ? right : (right.join('') === 'ABCDE' ? ['A', 'A', 'B', 'C', 'D'] : ['A', 'B', 'C', 'D', 'E']);
      if (round % 2 === 0) expected++;
      answer(labels);
      button('#submit-answer').click();
      expect(root.querySelector('.pairs')!.textContent).toContain('in exactly the right group');
      expect(root.textContent!.includes('does not change your score')).toBe(round % 2 !== 0);
      button('#next-round').click();
    }
    expect(root.querySelector('h1')!.textContent).toContain(`${expected} 玉`);
    expect(root.querySelectorAll('.record-rounds li')).toHaveLength(ROUNDS_PER_GAME);
    expect(root.querySelectorAll('.record-rounds li.won')).toHaveLength(expected);
    expect(root.querySelector('.seed-line code')!.textContent).toBe('genji-game-1');
    button('#new-game').click();
    expect(root.querySelector('#start-menu')).not.toBeNull();
    expect(root.querySelector('.in-game')).toBeNull(); // home shows no round or score
  });

  it('starts a fresh random game when the seed is left blank, and replays an entered one', () => {
    const firstPoem = () => root.querySelector('main .ja')!.textContent;
    const seen = new Set<string | null>();
    for (let i = 0; i < 4; i++) {
      mountGame(root, db);
      openStart();
      button('#start-button').click();
      seen.add(firstPoem());
    }
    expect(seen.size).toBeGreaterThan(1);
    mountGame(root, db);
    playSeed('genji-game-1');
    expect(firstPoem()).toBe(generateRound(db, 'genji-game-1#1').map(c => c.poem.japanese.split('/').join(''))[0]);
  });

  it('easy mode lets the player reopen any poem in a popup while grouping', () => {
    playSeed('genji-game-1', 'easy');
    const cards = generateRound(db, 'genji-game-1#1');
    readAll();
    expect(root.querySelectorAll('.reread')).toHaveLength(5);
    root.querySelector<HTMLButtonElement>('.reread[data-poem="2"]')!.click();
    expect(root.querySelector('.popup')).not.toBeNull();
    expect(root.querySelector('.popup .ja')!.textContent).toBe(cards[2].poem.japanese.split('/').join(''));
    button('#close-popup').click();
    expect(root.querySelector('.popup')).toBeNull();
  });

  it('names each reread button by its poem for screen readers', () => {
    playSeed('genji-game-1', 'easy');
    readAll();
    expect([...root.querySelectorAll('.reread')].map(b => b.getAttribute('aria-label'))).toEqual([5, 4, 3, 2, 1].map(n => `Reread Poem ${n}`));
  });

  it('lays out every practice tip while reading but shows only the current one', () => {
    openPractice();
    const shown = () => [...root.querySelectorAll('.tips > :not([aria-hidden])')].map(el => el.textContent);
    for (let i = 0; i < 5; i++) {
      expect(root.querySelectorAll('.tips > *')).toHaveLength(3);
      expect(shown()).toHaveLength(1);
      expect(shown()[0]).toContain(i === 0 ? 'Read the poem' : i === 4 ? 'Last poem' : 'Does this poem echo');
      button('#next').click();
    }
    expect(root.querySelector('.tips')).toBeNull();
  });

  it('explains the reread icon when poems can be reopened', () => {
    playSeed('genji-game-1', 'easy');
    readAll();
    expect(root.querySelector('.lead')!.textContent).toContain('to reread a poem.');
  });

  it('normal mode gives no reread', () => {
    playSeed('genji-game-1');
    readAll();
    expect(root.querySelector('.reread')).toBeNull();
    expect(root.querySelector('.popup')).toBeNull();
    expect(root.querySelector('.lead')!.textContent).not.toContain('reread');
  });

  it('runs an unscored practice round with tips, then starts the real game', () => {
    openPractice();
    expect(root.querySelector('.tip')).not.toBeNull();
    expect(root.querySelector('.where')!.textContent).toContain('Practice');
    readAll();
    answer(['A', 'B', 'C', 'B', 'A']);
    button('#submit-answer').click();
    expect(root.textContent).toContain('真木柱');
    expect(root.querySelector('.seal.stamp')).not.toBeNull();
    button('#start-after-tutorial').click();
    expect(root.querySelector('.screen-start')).not.toBeNull();
    button('#start-button').click();
    expect(root.querySelector('.where')!.textContent).toContain('Round 1 of 5');
    expect(root.querySelector('.tip')).toBeNull();
  });
});

describe('reveal labels', () => {
  it('lists poems as "1, 2 & 4"', () => {
    openPractice();
    readAll();
    answer(['A', 'B', 'C', 'B', 'A']);
    button('#submit-answer').click();
    const eyebrows = [...root.querySelectorAll('.group-card .eyebrow')].map(el => el.textContent);
    expect(eyebrows.some(text => text!.endsWith('Poems 1 & 5'))).toBe(true);
    expect(eyebrows.some(text => text!.endsWith('Poem 3'))).toBe(true);
    expect(listed([1, 2, 4])).toBe('1, 2 & 4');
    expect(listed([1, 2, 3, 4])).toBe('1, 2, 3 & 4');
  });
});

describe('tutorial round', () => {
  it('is the fixed A B C B A round with an edge for both pairs', () => {
    const cards = tutorialCards(db);
    expect(cards.map(card => card.poem.poem_id)).toEqual([26, 644, 483, 645, 27]);
    expect(correctLabels(cards)).toEqual(['A', 'B', 'C', 'B', 'A']);
    expect(cards[0].edges.map(edge => `${edge.from}>${edge.to}`)).toEqual(['26>27']);
    expect(cards[1].edges.map(edge => `${edge.from}>${edge.to}`)).toEqual(['644>645']);
    expect(cards[2].edges).toHaveLength(0);
    const groups = [0, 1, 2].map(g => cards.filter(card => card.groupIndex === g))
      .map(group => ({ bucket: group[0].bucket, poemIds: group.map(card => card.poem.poem_id).sort((a, b) => a - b), edges: group[0].edges }));
    expect(roundViolation(db, groups)).toBeNull();
  });
});

describe('reveal of a label with a slash', () => {
  it('keeps なでしこ/とこなつ marks inside their verse units', () => {
    const cards = generateRound(db, 'k97#1'); // 14, 15 and 16 share なでしこ/とこなつ
    expect(cards.map(card => card.poem.poem_id).filter(id => id >= 14 && id <= 16)).toHaveLength(3);
    playSeed('k97');
    readAll();
    answer(correctLabels(cards));
    button('#submit-answer').click();
    for (const slip of root.querySelectorAll('.revealed .slip')) {
      expect(slip.querySelector('.ja')!.textContent).not.toMatch(/[[\]{}]/);
      expect(slip.querySelectorAll('.ja > span')).toHaveLength(5);
    }
    expect([...root.querySelectorAll('.revealed .ja mark')].map(mark => mark.textContent)).toContain('とこなつ');
  });
});

describe('shared wording line', () => {
  const bucket = db.bucketOf.get(556)!; // 556 → 557 dew; 557 → 558 dew, world; 556 → 558 wind, dew
  const edges = bucket.edges.filter(edge => [556, 557, 558].includes(edge.from) && [556, 557, 558].includes(edge.to));

  it('lists every word shared among the shown poems once, the skipping edge included', () => {
    expect(sharedWords(bucket, edges).map(word => word.ja)).toEqual(['露', '風', '世', '上']);
  });

  it('marks in each poem the words it shares with any other shown poem', () => {
    expect([...shownWords(edges, 556)].sort()).toEqual(['上', '風', '露'].sort());
    expect([...shownWords(edges, 557)].sort()).toEqual(['世', '露'].sort());
    expect([...shownWords(edges, 558)].sort()).toEqual(['上', '世', '風', '露'].sort());
  });
});

describe('sound', () => {
  it('starts on and remembers muting', () => {
    document.body.innerHTML = '<div id="app"></div>';
    const el = document.querySelector<HTMLDivElement>('#app')!;
    localStorage.removeItem('genji-kou-sound');
    mountGame(el, db);
    const toggle = el.querySelector<HTMLButtonElement>('#sound-toggle')!;
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    toggle.click();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem('genji-kou-sound')).toBe('off');
    toggle.click();
    expect(localStorage.getItem('genji-kou-sound')).toBe('on');
  });

  it('carries over a setting saved under the old genji-ko key', async () => {
    localStorage.removeItem('genji-kou-sound');
    localStorage.setItem('genji-ko-sound', 'off');
    vi.resetModules();
    const { soundEnabled } = await import('../src/sound');
    expect(soundEnabled()).toBe(false);
    localStorage.removeItem('genji-ko-sound');
  });
});

describe('next poem', () => {
  it('plays the paper sound only for presses that advance the poem', () => {
    vi.useFakeTimers();
    window.matchMedia = (() => ({ matches: false })) as unknown as typeof window.matchMedia; // motion allowed
    const played = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    try {
      document.body.innerHTML = '<div id="app"></div>';
      const el = document.querySelector<HTMLDivElement>('#app')!;
      localStorage.removeItem('genji-kou-sound');
      mountGame(el, db);
      el.querySelector<HTMLButtonElement>('#start-menu')!.click();
      vi.advanceTimersByTime(300); // the home screen slides out
      el.querySelector<HTMLButtonElement>('#start-button')!.click();
      vi.advanceTimersByTime(300); // Start Game fades out
      played.mockClear();
      const papers = () => played.mock.contexts.filter(audio => (audio as HTMLAudioElement).src.includes('paper')).length;
      for (let i = 0; i < 4; i++) el.querySelector<HTMLButtonElement>('#next')!.click(); // spam during the exit animation
      expect(papers()).toBe(1);
      vi.advanceTimersByTime(300);
      expect(el.querySelector('.reading h1')!.textContent).toBe('Poem 2 of 5');
      el.querySelector<HTMLButtonElement>('#next')!.click();
      expect(papers()).toBe(2);
    } finally {
      delete (window as { matchMedia?: unknown }).matchMedia;
      played.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe('seed form', () => {
  it('makes short random seeds without a prefix or look-alike characters', () => {
    for (let i = 0; i < 50; i++) expect(randomSeed()).toMatch(/^[a-hjkmnp-z2-9]{6}$/);
  });

});

describe('menus', () => {
  it('moves between home, How to Play, Credits and Start Game, with Back on each', () => {
    expect(root.querySelector('.in-game')).toBeNull();
    expect(root.querySelector('.top #sound-toggle')).not.toBeNull();
    const header = root.querySelector('.top');
    expect(button('#brand-home').hasAttribute('inert')).toBe(true); // the large title is here
    expect(root.querySelector('footer')).toBeNull();
    button('#howto-button').click();
    expect(root.querySelector('.screen-howto .steps')).not.toBeNull();
    expect(root.querySelector('.top')).toBe(header); // the header stays, so nothing in it flickers
    expect(root.querySelectorAll('.menu-screen')).toHaveLength(1);
    expect(button('#brand-home').hasAttribute('inert')).toBe(false);
    button('#brand-home').click();
    expect(root.querySelector('.screen-home')).not.toBeNull();
    button('#start-menu').click();
    expect(root.querySelectorAll('.screen-start input[name="mode"]')).toHaveLength(2);
    button('#customize').click();
    expect(root.querySelector('.screen-custom')).not.toBeNull();
    button('#back').click();
    expect(root.querySelector('.screen-start')).not.toBeNull();
    button('#back').click();
    expect(root.querySelector('.screen-home')).not.toBeNull();
  });
});

describe('credits', () => {
  it('opens from home as its own screen, credits the CC BY sound, and goes back', () => {
    button('#credits-button').click();
    const credits = root.querySelector('.screen-credits')!;
    expect(credits.textContent).toContain('the_very_Real_Horst');
    expect(credits.textContent).toContain('CC BY 4.0');
    expect(credits.textContent).toContain('provisional');
    button('#back').click();
    expect(root.querySelector('.screen-home')).not.toBeNull();
  });
});

describe('presets', () => {
  it('Easy rereads and scores by points; Normal keeps the memory rule and 玉', () => {
    expect(PRESETS.easy.settings).toEqual({ rounds: 5, reread: true, scoring: 'points' });
    expect(PRESETS.normal.settings).toEqual({ rounds: 5, reread: false, scoring: 'gyoku' });
    expect(presetOf({ rounds: 5, reread: true, scoring: 'points' })).toBe('easy');
    expect(presetOf({ rounds: 6, reread: true, scoring: 'points' })).toBeNull();
  });

  it('switching presets moves the untouched values and keeps the changed ones', () => {
    const changed = { ...PRESETS.easy.settings, rounds: 8 };
    expect(switchPreset(changed, 'easy', 'normal')).toEqual({ rounds: 8, reread: false, scoring: 'gyoku' });
    expect(switchPreset(PRESETS.easy.settings, 'easy', 'normal')).toEqual(PRESETS.normal.settings);
  });
});

describe('customize', () => {
  const resetShown = (key: string) => !root.querySelector<HTMLButtonElement>(`[data-reset="${key}"]`)!.disabled;
  const checked = (name: string) => root.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;

  it('starts from the chosen preset, shows a reset beside changed values, and resets them', () => {
    openStart('easy');
    button('#customize').click();
    expect(root.querySelector('#preset')!.textContent).toBe('Easy');
    expect(checked('reread')).toBe('on');
    expect(checked('scoring')).toBe('points');
    expect(resetShown('rounds')).toBe(false);
    button('#rounds-more').click();
    expect(root.querySelector('#rounds')!.textContent).toBe('6');
    expect(resetShown('rounds')).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-reset="rounds"]')!.click();
    expect(root.querySelector('#rounds')!.textContent).toBe('5');
    expect(resetShown('rounds')).toBe(false);
    typeSeed('abc');
    expect(resetShown('seed')).toBe(true);
    root.querySelector<HTMLButtonElement>('[data-reset="seed"]')!.click();
    expect(root.querySelector<HTMLInputElement>('#seed')!.value).toBe('');
  });

  it('updates in place and opens one explainer at a time', () => {
    openStart();
    button('#customize').click();
    const form = root.querySelector('#custom-form');
    const markup = () => [...root.querySelectorAll('.row')].map(row => row.querySelector('.field')!.textContent);
    const before = markup();
    root.querySelector<HTMLInputElement>('input[name="scoring"][value="points"]')!.click();
    expect(root.querySelector('#custom-form')).toBe(form); // not redrawn
    expect(markup()).toEqual(before);
    const open = () => [...root.querySelectorAll('.help-button[aria-expanded="true"]')].map(el => el.getAttribute('aria-label'));
    button('.help-button[aria-label="About Scoring"]').click();
    expect(open()).toEqual(['About Scoring']);
    button('.help-button[aria-label="About Game Seed"]').click();
    expect(open()).toEqual(['About Game Seed']);
    button('.help-button[aria-label="About Game Seed"]').click();
    expect(open()).toEqual([]);
    button('.help-button[aria-label="About Preset"]').click();
    form!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(open()).toEqual([]);
  });

  it('keeps rounds between 1 and 10', () => {
    openStart();
    button('#customize').click();
    for (let i = 0; i < 12; i++) if (!button('#rounds-less').disabled) button('#rounds-less').click();
    expect(root.querySelector('#rounds')!.textContent).toBe('1');
    expect(button('#rounds-less').disabled).toBe(true);
    for (let i = 0; i < 12; i++) if (!button('#rounds-more').disabled) button('#rounds-more').click();
    expect(root.querySelector('#rounds')!.textContent).toBe('10');
    expect(button('#rounds-more').disabled).toBe(true);
  });

  it('changing the preset keeps a changed value and moves the rest', () => {
    openStart('easy');
    button('#customize').click();
    button('#rounds-more').click();
    button('#preset').click();
    root.querySelector<HTMLElement>('#preset-normal')!.click();
    expect(root.querySelector('#preset')!.textContent).toBe('Normal');
    expect(root.querySelector('#rounds')!.textContent).toBe('6');
    expect(checked('reread')).toBe('off');
    expect(checked('scoring')).toBe('gyoku');
  });

  it('works the preset dropdown from the keyboard', () => {
    openStart('normal');
    button('#customize').click();
    const box = button('#preset');
    const press = (key: string) => box.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
    const expanded = () => box.getAttribute('aria-expanded');
    press('ArrowDown');
    expect(expanded()).toBe('true');
    expect(box.getAttribute('aria-activedescendant')).toBe('preset-normal');
    press('ArrowUp');
    press('Escape');
    expect(expanded()).toBe('false');
    expect(box.textContent).toBe('Normal'); // Escape changes nothing
    press('ArrowDown');
    press('ArrowUp');
    press('Enter');
    expect(expanded()).toBe('false');
    expect(box.textContent).toBe('Easy');
    expect(root.querySelector('#preset-easy')!.getAttribute('aria-selected')).toBe('true');
  });

  it('returns home from a game without reloading the page', () => {
    const top = root.querySelector('.top');
    playSeed('genji-game-1');
    expect(root.querySelector('.top')).toBe(top); // one bar for the menus and the game
    expect(top!.classList.contains('in-game')).toBe(true);
    button('#brand-home').click();
    expect(root.querySelector('.screen-home')).not.toBeNull();
    expect(root.querySelectorAll('main')).toHaveLength(1);
    expect(top!.classList.contains('in-game')).toBe(false);
    expect(root.querySelector('.where')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('plays a custom game of its own length, scored by points, and replays it the same', () => {
    openStart('normal');
    button('#customize').click();
    for (let i = 0; i < 3; i++) button('#rounds-less').click(); // 2 rounds
    root.querySelector<HTMLInputElement>('input[name="scoring"][value="points"]')!.click();
    typeSeed('genji-game-1');
    button('#custom-begin').click();
    expect(root.querySelector('.where')!.textContent).toContain('Round 1 of 2');
    expect(root.querySelector('.where')!.textContent).toContain('Custom');
    let total = 0;
    for (let round = 0; round < 2; round++) {
      const cards = generateGameRound(db, 'genji-game-1', round);
      readAll();
      expect(root.querySelector('.reread')).toBeNull(); // rereading stayed off
      const right = correctLabels(cards);
      const labels = round === 0 ? right : ['A', 'B', 'C', 'D', 'E'];
      total += poemsInRightGroup(right, labels);
      answer(labels);
      button('#submit-answer').click();
      expect(root.querySelector('.round-points')!.textContent).toBe(`+${poemsInRightGroup(right, labels)} Point${poemsInRightGroup(right, labels) === 1 ? '' : 's'}`);
      expect(root.textContent).not.toContain('does not change your score');
      expect(root.querySelector('.where')!.textContent).toContain(`${total} Point`);
      button('#next-round').click();
    }
    expect(root.querySelector('h1')!.textContent).toContain(`${total} of 10 Points`);
    expect(root.querySelectorAll('.record-rounds li')).toHaveLength(2);
    expect(root.querySelectorAll('.record-rounds .seal')).toHaveLength(1);
    button('#replay-game').click();
    expect(root.querySelector('.where')!.textContent).toContain('Round 1 of 2');
    expect(root.querySelector('main .ja')!.textContent).toBe(generateGameRound(db, 'genji-game-1', 0)[0].poem.japanese.split('/').join(''));
  });

  it('Easy scores by points with its preset name in the bar', () => {
    openStart('easy');
    button('#start-button').click();
    expect(root.querySelector('.where')!.textContent).toContain('Easy');
    expect(root.querySelector('.where')!.textContent).toContain('0 Points');
  });
});

describe('group feedback', () => {
  it('counts poems whose whole group is exactly right', () => {
    // Aaron's workshop round: truth 1+2, 3, 4+5; answer 1+2+5, 3, 4. Only poem 3 counts.
    expect(poemsInRightGroup(['A', 'A', 'B', 'C', 'C'], ['A', 'A', 'B', 'C', 'A'])).toBe(1);
    // Truth 1+2, 3, 4, 5; answer 1+2, 3+4+5: poems 1 and 2.
    expect(poemsInRightGroup(['A', 'A', 'B', 'C', 'D'], ['A', 'A', 'B', 'B', 'B'])).toBe(2);
    // Truth 4+5 only; answer all one group: none.
    expect(poemsInRightGroup(['A', 'B', 'C', 'D', 'D'], ['A', 'A', 'A', 'A', 'A'])).toBe(0);
    // Relabeling does not matter.
    expect(poemsInRightGroup(['A', 'B', 'A', 'C', 'B'], ['C', 'A', 'C', 'B', 'A'])).toBe(5);
  });

  it('words the count', () => {
    expect(groupFeedback(2)).toBe('2 of 5 poems are in exactly the right group.');
    expect(groupFeedback(1)).toBe('1 of 5 poems is in exactly the right group.');
    expect(groupFeedback(0)).toBe('0 of 5 poems are in exactly the right group.');
    expect(groupFeedback(5)).toBe('All 5 poems are in exactly the right group.');
  });
});
