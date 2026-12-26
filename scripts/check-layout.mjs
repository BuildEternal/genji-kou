/**
 * Checks every screen of the game in thousands of window sizes. The game has three layouts (LAYOUTS),
 * and this makes sure of two things:
 *
 * 1. Steady: within a layout, text, gaps, margins, paddings and the arrangement never change with the
 * window, so nothing creeps or jumps as the window is resized. Only a poem's paper may, because its
 * contents follow the size of the paper.
 *
 * 2. Fit: in every window from the smallest supported size up, nothing is cut off, overlaps, sticks
 * out, or makes a one-window screen scroll.
 *
 * What can be seen in the stylesheets themselves is checked in tests/styles.test.ts.
 *
 * Usage: npm run check:layout [screen ...]
 * It needs Chrome; set CHROME_PATH if it is not installed in the usual place.
 */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

/** The layouts, and windows from all over the range of each: phones, less than 640 wide; low windows, less than 608 tall; and all others. */
const LAYOUTS = [
  { name: 'phone', windows: [[390, 760], [360, 550], [430, 900], [560, 640], [639, 550], [639, 1100]] },
  { name: 'low', windows: [[844, 390], [640, 330], [667, 375], [960, 500], [1280, 607], [1920, 450]] },
  { name: 'normal', windows: [[1280, 800], [640, 608], [640, 1100], [800, 700], [960, 900], [1280, 640], [1920, 1100]] },
];
/** The windows that must fit: the smallest phone less its browser's bars, upright and on its side. */
const SMALLEST = [[360, 550], [640, 330]];

const click = async (page, selector, times = 1) => {
  for (let i = 0; i < times; i++) {
    await page.locator(selector).first().click();
    await new Promise(done => setTimeout(done, 550)); // the game ignores clicks until the last screen has left
  }
};
const startGame = async page => { await click(page, '#start-menu'); await click(page, '.mode'); await click(page, '#start-button'); };
const readAll = page => click(page, '#next', 5);
/** Plays the first round of the game with this seed, up to the answer. */
const playSeed = async (page, seed) => {
  await click(page, '#start-menu'); await click(page, '#customize'); await page.locator('#seed').fill(seed);
  await click(page, '#custom-begin'); await readAll(page); await fillCircles(page); await click(page, '#submit-answer');
};
const fillCircles = async page => { for (let i = 0; i < 5; i++) await click(page, `.dye[data-poem="${i}"]`); };
/** How to get to each screen from the home screen, and (in SHOWS) how to tell that it is there. */
const SCREENS = {
  home: async () => {},
  'how to play': page => click(page, '#howto-button'),
  credits: page => click(page, '#credits-button'),
  start: page => click(page, '#start-menu'),
  customize: async page => { await click(page, '#start-menu'); await click(page, '#customize'); },
  reading: startGame,
  'practice reading': async page => { await click(page, '#howto-button'); await click(page, '#tutorial-button'); },
  grouping: async page => { await startGame(page); await readAll(page); },
  'grouping on Normal': async page => { await click(page, '#start-menu'); await click(page, '#start-button'); await readAll(page); },
  'practice grouping': async page => { await SCREENS['practice reading'](page); await readAll(page); },
  'reopened poem': async page => { await SCREENS.grouping(page); await click(page, '.reread'); },
  results: async page => { await SCREENS.grouping(page); await fillCircles(page); await click(page, '#submit-answer'); },
  'practice results': async page => { // the right answer: 1 and 5, 2 and 4, and 3
    await SCREENS['practice grouping'](page); await fillCircles(page);
    await click(page, '.dye[data-poem="1"]'); await click(page, '.dye[data-poem="3"]'); await click(page, '.dye[data-poem="2"]', 2);
    await click(page, '#submit-answer');
  },
  'results, a group of five': page => playSeed(page, '1137'),
  'results, a group of four': page => playSeed(page, '263'),
  'results, a group of three': page => playSeed(page, '3'),
  'final record': async page => {
    await click(page, '#start-menu'); await click(page, '#customize'); await click(page, '#rounds-less', 4);
    await click(page, '#custom-begin'); await readAll(page); await fillCircles(page);
    await click(page, '#submit-answer'); await click(page, '#next-round');
  },
};

const SHOWS = {
  home: '.screen-home', 'how to play': '.screen-howto', credits: '.screen-credits', start: '.screen-start', customize: '.screen-custom',
  reading: '.reading:not(:has(.tip))', 'practice reading': '.reading .tip', grouping: '.grouping .reread', 'grouping on Normal': '.grouping:not(:has(.reread, .tip))',
  'practice grouping': '.grouping .tip', 'reopened poem': '.popup', results: '.results', 'practice results': '.results.exact .tip',
  'results, a group of five': '.revealed .slip:nth-child(5)', 'results, a group of four': '.revealed .slip:nth-child(4):last-child', 'results, a group of three': '.revealed .slip:nth-child(3):last-child', 'final record': '.record',
};

/** Runs in the browser, beside a frame that holds the game. Returns what changes between windows of one layout: text, gaps, margins, paddings, and how things are arranged. */
function findUnsteady({ layouts }) {
  const frame = document.querySelector('iframe');
  const { contentDocument: doc, contentWindow: win } = frame;
  const still = doc.createElement('style');
  still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
  doc.head.append(still); // for the rest of the checks too
  const elements = [...doc.querySelectorAll('#app *')].filter(el => !el.ownerSVGElement && !el.closest('.leaving, .sr-only, .sized-poem .slip-body'));
  const measure = ([width, height]) => {
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    return elements.map(el => {
      const css = win.getComputedStyle(el);
      if (css.display === 'inline' || !el.checkVisibility()) return null;
      const sizes = { 'font-size': css.fontSize, 'margin-top': css.marginTop, 'margin-bottom': css.marginBottom, 'padding-top': css.paddingTop, 'padding-bottom': css.paddingBottom };
      // The side padding of .play only centers it, as side margins do.
      if (!el.matches('.play')) Object.assign(sizes, { 'padding-left': css.paddingLeft, 'padding-right': css.paddingRight });
      const columns = css.display === 'grid' && !el.matches('.chart-grid') ? css.gridTemplateColumns.split(' ').length : 0; // the chart fits in as many patterns as it can
      return { ...sizes, gap: css.gap, display: css.display, direction: css.flexDirection, 'number of columns': columns };
    });
  };
  const found = [];
  for (const { name, windows } of layouts) {
    const all = windows.map(measure);
    elements.forEach((el, i) => {
      for (const [key, value] of Object.entries(all[0][i] ?? {})) {
        const w = all.findIndex(sizes => sizes[i]?.[key] !== undefined && sizes[i][key] !== value);
        if (w > 0) found.push(`${el.id ? `#${el.id}` : el.classList[0] ? `.${el.classList[0]}` : el.localName} has a ${key} of ${value} in a ${windows[0].join('x')} window but ${all[w][i][key]} in ${windows[w].join('x')}, both in the ${name} layout`);
      }
    });
  }
  return [...new Set(found)];
}

/** Runs in the browser, after findUnsteady. Returns what does not fit, and in which windows. */
function findMisfits({ smallest }) {
  const frame = document.querySelector('iframe');
  const { contentDocument: doc, contentWindow: win } = frame;
  const root = doc.querySelector('.popup') ?? doc.querySelector('#app');
  const oneWindow = !doc.querySelector('.stage-results, .stage-summary');
  const scroller = el => el.parentElement.closest('.menu-scroll, .slip-body');
  const hasText = el => [...el.childNodes].some(node => node.nodeType === 3 && node.data.trim());
  const visible = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const block = el => { while (win.getComputedStyle(el).display === 'inline') el = el.parentElement; return el; }; // a wrapped line's own box says little
  const pieces = [...new Set([...root.querySelectorAll('*')].filter(el => !el.ownerSVGElement && !el.closest('.leaving, .sr-only') && (hasText(el) || el.localName === 'svg') && visible(el)).map(block))];
  const inside = [...root.querySelectorAll('*')].filter(el => !el.ownerSVGElement && !el.closest('.leaving, .sr-only') && visible(el)
    && win.getComputedStyle(el).display !== 'inline' && /static|relative/.test(win.getComputedStyle(el).position) && win.getComputedStyle(el.parentElement).display !== 'inline'
    && !(parseFloat(win.getComputedStyle(el).marginRight) < 0)); // a negative margin is on purpose
  const name = el => `${el.classList[0] ? `.${el.classList[0]}` : el.localName}${hasText(el) ? ` "${el.textContent.trim().slice(0, 16)}"` : ''}`;
  const pairs = pieces.flatMap((a, i) => pieces.slice(i + 1).filter(b => !a.contains(b) && scroller(a) === scroller(b)).map(b => [a, b]));

  const found = new Map();
  for (let width = 360; width <= 1920; width += width < 800 ? 10 : 80) for (let height = 330; height <= 1100; height += height < 700 ? 10 : 50) {
    if (!smallest.some(([w, h]) => width >= w && height >= h)) continue;
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    const report = what => found.set(what, [...(found.get(what) ?? []), `${width}x${height}`]);
    const box = new Map(pieces.map(el => [el, el.getBoundingClientRect()]));
    for (const [el, r] of box) {
      if (!r.width) continue;
      if (r.left < -1 || r.right > doc.documentElement.clientWidth + 1) report(`${name(el)} is cut off at the side`);
      if (oneWindow && !scroller(el) && (r.top < -1 || r.bottom > height + 1)) report(`${name(el)} is cut off at the top or bottom`);
      if (el.localName === 'button' && el.scrollWidth > el.clientWidth + 1) report(`${name(el)} is too wide for its button`);
    }
    for (const el of inside) {
      const r = el.getBoundingClientRect(), outer = el.parentElement.getBoundingClientRect();
      if (r.width && (r.left < outer.left - 1 || r.right > outer.right + 1)) report(`${name(el)} sticks out of ${name(el.parentElement)}`);
    }
    for (const [a, b] of pairs) {
      const p = box.get(a), q = box.get(b);
      if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1 && visible(a) && visible(b)) report(`${name(a)} overlaps ${name(b)}`);
    }
    for (const el of root.querySelectorAll('.stage:not(.leaving), .reading .slip-body, .slip-body')) {
      if (oneWindow && el.scrollHeight > el.clientHeight + 1) report(`.${el.classList[0]} scrolls`);
    }
  }
  return [...found];
}

const wanted = process.argv.slice(2);
const names = Object.keys(SCREENS).filter(screen => !wanted.length || wanted.includes(screen));
if (!names.length) throw new Error(`Unknown screen. Choose from: ${Object.keys(SCREENS).join(', ')}`);

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const { port } = server.httpServer.address();
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
const problems = [];
try {
  const queue = [...names];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let screen; (screen = queue.shift());) {
      const page = await browser.newPage({ viewport: { width: 1300, height: 1300 }, reducedMotion: 'reduce' });
      // Same address as the game, so that the page around the frame may look inside it.
      await page.route('**/frame', route => route.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><iframe src="/" style="border:0;width:1000px;height:800px">' }));
      await page.goto(`http://127.0.0.1:${port}/frame`);
      const game = page.frames().find(frame => frame.parentFrame());
      await game.waitForSelector('.brand');
      await SCREENS[screen](game);
      await game.waitForSelector(SHOWS[screen], { timeout: 5000 });
      await page.waitForTimeout(1000); // until the last screen has faded out
      const lines = [
        ...await page.evaluate(findUnsteady, { layouts: LAYOUTS }),
      ];
      const misfits = await page.evaluate(findMisfits, { smallest: SMALLEST });
      await page.close();
      for (const [what, windows] of misfits) lines.push(`${what} (${windows.length} windows, ${windows[0]} to ${windows.at(-1)})`);
      problems.push(...lines);
      console.log(`${lines.length ? '✗' : '✓'} ${screen}${lines.map(line => `\n    ${line}`).join('')}`);
    }
  }));
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) { console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'} found.`); process.exitCode = 1; }
