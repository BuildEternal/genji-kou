/**
 * Finds places where a screen shifts a little for no visible reason as the window is resized.
 *
 * Everything on a page changes smoothly with the window except at the sizes named in a CSS @media
 * rule. So at each of those sizes, on every screen, this lays the page out twice in the same window:
 * once as the rules just below that size would, once as the rules just above it do. Then one of these
 * must be true:
 *   - nothing moves, or
 *   - the screen really is rearranged there, and the size is listed for it in SWITCHES.
 * A shift of a few pixels is always a mistake: usually a rule for one screen that reaches another, or
 * a size that should have changed gradually (clamp, dvh, --wide).
 *
 * Usage: npm run check:layout [screen ...]
 * It needs Chrome; set CHROME_PATH if it is not installed in the usual place.
 */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

/** The window sizes, in px, from which each screen is laid out differently. Add one only on purpose. */
const SWITCHES = {
  home: ['481 tall'],
  'how to play': ['641 wide'],
  credits: ['641 wide'],
  start: ['481 tall'],
  customize: ['641 wide'],
  reading: ['440 wide', '641 wide', '481 tall', '609 tall'],
  'practice reading': ['440 wide', '641 wide', '481 tall', '609 tall'],
  grouping: ['560 wide', '609 tall'],
  'grouping on Normal': ['560 wide', '609 tall'],
  'practice grouping': ['560 wide', '609 tall'],
  'reopened poem': ['560 wide', '609 tall'], // the grouping screen behind it
  results: ['641 wide'],
  'final record': [],
};
const NOTHING = 0.75; // px: less than this cannot be seen
const REARRANGED = 40; // px: a real change of layout moves something at least this far
const STEP = 5; // px between the windows tried in the other direction

const click = async (page, selector, times = 1) => {
  for (let i = 0; i < times; i++) {
    await page.locator(selector).first().click();
    await new Promise(done => setTimeout(done, 550)); // the game ignores clicks until the last screen has left
  }
};
const startGame = async page => { await click(page, '#start-menu'); await click(page, '.mode'); await click(page, '#start-button'); };
const readAll = page => click(page, '#next', 5);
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
  'final record': async page => {
    await click(page, '#start-menu'); await click(page, '#customize'); await click(page, '#rounds-less', 4);
    await click(page, '#custom-begin'); await readAll(page); await fillCircles(page);
    await click(page, '#submit-answer'); await click(page, '#next-round');
  },
};

const SHOWS = {
  home: '.screen-home', 'how to play': '.screen-howto', credits: '.screen-credits', start: '.screen-start', customize: '.screen-custom',
  reading: '.reading:not(:has(.tip))', 'practice reading': '.reading .tip', grouping: '.grouping .reread', 'grouping on Normal': '.grouping:not(:has(.reread, .tip))',
  'practice grouping': '.grouping .tip', 'reopened poem': '.popup', results: '.results', 'final record': '.record',
};

/** Runs in the browser, beside a frame that holds the game. Returns what each switch moves in each window. */
function compareSides({ step }) {
  const frame = document.querySelector('iframe');
  const { contentDocument: doc, contentWindow: win } = frame;
  const still = doc.createElement('style');
  still.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
  doc.head.append(still);

  const rules = [];
  const collect = list => {
    for (const rule of list) {
      if (rule instanceof win.CSSMediaRule && /(width|height)/.test(rule.conditionText)) rules.push({ rule, text: rule.conditionText, query: win.matchMedia(rule.conditionText) });
      if (rule.cssRules) collect(rule.cssRules);
    }
  };
  for (const sheet of doc.styleSheets) collect(sheet.cssRules);
  const rem = parseFloat(win.getComputedStyle(doc.documentElement).fontSize);
  /** The first whole pixel on the far side of each size the rules name. */
  const edges = axis => [...new Set(rules.flatMap(({ text }) => [...text.matchAll(new RegExp(`(min|max)-${axis}: ([\\d.]+)(rem|px)`, 'g'))]
    .map(([, end, value, unit]) => { const px = value * (unit === 'rem' ? rem : 1); return end === 'min' ? Math.ceil(px) : Math.floor(px) + 1; })))];

  const seen = [...doc.querySelectorAll('body *')].filter(el => !el.ownerSVGElement && !el.closest('.smoke, .leaving') && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  const name = el => (el.id ? `#${el.id}` : el.classList[0] ? `.${el.classList[0]}` : el.localName);
  const boxes = () => seen.map(el => { const r = el.getBoundingClientRect(); return r.width || r.height ? [r.left, r.right, r.top, r.bottom] : null; });
  const resize = (width, height) => { frame.style.width = `${width}px`; frame.style.height = `${height}px`; };

  const found = [];
  for (const axis of ['width', 'height']) for (const at of edges(axis)) for (let other = 320; other <= 1200; other += step) {
    const size = v => (axis === 'width' ? [v, other] : [other, v]);
    resize(...size(at - 1));
    const before = rules.map(r => r.query.matches);
    resize(...size(at));
    const changed = rules.filter((r, i) => r.query.matches !== before[i]);
    if (!changed.length) continue;
    const above = boxes();
    for (const { rule, query } of changed) rule.media.mediaText = query.matches ? 'not all' : 'all';
    const below = boxes();
    for (const { rule, text } of changed) rule.media.mediaText = text;
    let most = 0, what = '';
    above.forEach((a, i) => {
      const b = below[i];
      const moved = a && b ? Math.max(...a.map((v, side) => Math.abs(v - b[side]))) : a || b ? 999 : 0;
      if (moved > most) { most = moved; what = name(seen[i]); }
    });
    found.push({ at: `${at} ${axis === 'width' ? 'wide' : 'tall'}`, window: size(at).join('x'), most, what });
  }
  return found;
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
      const results = await page.evaluate(compareSides, { step: STEP });
      await page.close();

      const switches = new Set();
      const shifts = new Map();
      for (const result of results) {
        if (result.most >= REARRANGED) switches.add(result.at);
        else if (result.most > NOTHING) shifts.set(result.at, [...(shifts.get(result.at) ?? []), result]);
      }
      const lines = [];
      for (const [at, list] of shifts) {
        const worst = list.reduce((a, b) => (b.most > a.most ? b : a));
        lines.push(`shifts slightly at ${at}: ${worst.what} by ${worst.most.toFixed(1)}px in a ${worst.window} window (${list.length} windows like it, ${list[0].window} to ${list.at(-1).window})`);
      }
      for (const at of switches) if (!SWITCHES[screen].includes(at)) lines.push(`is rearranged at ${at}, which is not in SWITCHES`);
      for (const at of SWITCHES[screen]) if (!switches.has(at)) lines.push(`is no longer rearranged at ${at}; remove it from SWITCHES`);
      problems.push(...lines);
      console.log(`${lines.length ? '✗' : '✓'} ${screen} (${results.length} windows)${lines.map(line => `\n    ${line}`).join('')}`);
    }
  }));
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) { console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'} found.`); process.exitCode = 1; }
