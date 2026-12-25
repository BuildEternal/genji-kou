/**
 * Checks every screen of the game in thousands of window sizes, in three ways.
 *
 * 1. Fit: in every window from the smallest supported size up, nothing is cut off, overlaps, or
 * makes a one-window screen scroll.
 *
 * 2. Shifts: no screen moves a little for no visible reason as the window is resized. Everything on a
 * page changes smoothly with the window except at the sizes named in a CSS @media rule. So at each of those sizes, on every screen, this lays the page out twice in the same window:
 * once as the rules just below that size would, once as the rules just above it do. Then one of these
 * must be true:
 *   - nothing moves, or
 *   - the screen really is rearranged there, and the size is listed for it in SWITCHES.
 * A shift of a few pixels is always a mistake: usually a rule for one screen that reaches another, or
 * a size that should have changed gradually (clamp, dvh).
 *
 * 3. Drift: text, gaps and paddings are the same in every window with room for them at full size
 * (ROOMY). They may shrink only in windows narrower or lower than that.
 *
 * Usage: npm run check:layout [screen ...]
 * It needs Chrome; set CHROME_PATH if it is not installed in the usual place.
 */
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

/** The window sizes, in px, from which each screen is laid out differently. Add one only on purpose. */
const SWITCHES = {
  home: ['640 wide', '608 tall'],
  'how to play': ['640 wide'],
  credits: ['640 wide'],
  start: ['640 wide', '608 tall'],
  customize: ['640 wide'],
  reading: ['640 wide', '608 tall'],
  'practice reading': ['640 wide', '608 tall'],
  grouping: ['640 wide', '608 tall'],
  'grouping on Normal': ['640 wide', '608 tall'],
  'practice grouping': ['640 wide', '608 tall'],
  'reopened poem': ['640 wide', '608 tall'], // the grouping screen behind it
  results: ['640 wide'],
  'final record': [],
};
const NOTHING = 0.75; // px: less than this cannot be seen
const REARRANGED = 40; // px: a real change of layout moves something at least this far
const STEP = 5; // px between the windows tried in the other direction
/** The windows that must fit: the smallest phone less its browser's bars, upright and on its side. */
const SMALLEST = [[360, 550], [640, 330]];
/** Windows that all have room for everything at full size. The first is about the smallest that does. */
const ROOMY = [[700, 740], [800, 740], [960, 740], [1280, 740], [1920, 740], [700, 1100], [1280, 900], [1920, 1100]];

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
  /** The first whole pixel on the far side of each size the rules name, as in (width < 40rem). */
  const edges = axis => [...new Set(rules.flatMap(({ text }) => [...text.matchAll(new RegExp(`${axis} ([<>]=?) ([\\d.]+)rem`, 'g'))]
    .map(([, sign, value]) => (sign === '<' || sign === '>=' ? Math.ceil(value * rem) : Math.floor(value * rem) + 1))))];
  const odd = rules.find(({ text }) => !/^\((width|height) [<>]=? [\d.]+rem\)( and \((width|height) [<>]=? [\d.]+rem\))?$/.test(text));
  if (odd) throw new Error(`Write window sizes as (width < 40rem), not as ${odd.text}`);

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

/** Runs in the browser, after compareSides. Returns what does not fit, and in which windows. */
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

/**
 * Runs in the browser, after findMisfits. Returns the text, gaps and paddings that differ between two
 * windows that both have room for everything at full size: there is no reason for those to shrink.
 */
function findDrift({ roomy }) {
  const frame = document.querySelector('iframe');
  const { contentDocument: doc, contentWindow: win } = frame;
  const elements = [...doc.querySelectorAll('#app *')].filter(el => !el.ownerSVGElement && !el.closest('.leaving, .sr-only') && el.checkVisibility());
  const measure = ([width, height]) => {
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    return elements.map(el => {
      const css = win.getComputedStyle(el);
      // Left and right margins, and the padding of .play, only center things. A row and a column may have different gaps.
      const sizes = { 'font-size': css.fontSize, 'margin-top': css.marginTop, 'margin-bottom': css.marginBottom, 'padding-top': css.paddingTop, 'padding-bottom': css.paddingBottom };
      if (!el.matches('.play')) Object.assign(sizes, { 'padding-left': css.paddingLeft, 'padding-right': css.paddingRight });
      return { ...sizes, [`gap (${css.flexDirection})`]: css.gap };
    });
  };
  const all = roomy.map(measure);
  const found = new Set();
  elements.forEach((el, i) => {
    if (win.getComputedStyle(el).display === 'inline') return;
    for (const key of Object.keys(all[0][i])) {
      const w = all.findIndex(sizes => sizes[i][key] !== undefined && Math.abs(parseFloat(all[0][i][key]) - parseFloat(sizes[i][key])) > 0.1);
      if (w > 0) found.add(`${el.id ? `#${el.id}` : el.classList[0] ? `.${el.classList[0]}` : el.localName} has a ${key} of ${all[0][i][key]} in a ${roomy[0].join('x')} window but ${all[w][i][key]} in ${roomy[w].join('x')}`);
    }
  });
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
      const results = await page.evaluate(compareSides, { step: STEP });
      const misfits = await page.evaluate(findMisfits, { smallest: SMALLEST });
      const drift = await page.evaluate(findDrift, { roomy: ROOMY });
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
      for (const [what, windows] of misfits) lines.push(`${what} (${windows.length} windows, ${windows[0]} to ${windows.at(-1)})`);
      lines.push(...drift);
      problems.push(...lines);
      console.log(`${lines.length ? '✗' : '✓'} ${screen}${lines.map(line => `\n    ${line}`).join('')}`);
    }
  }));
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) { console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'} found.`); process.exitCode = 1; }
