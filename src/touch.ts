// Touch handling that phone browsers do not get right for a game played with quick taps and holds.

const HOLD = 550; // ms before a press counts as a hold
const DOUBLE = 400; // ms within which a phone may take two taps for a double tap
const SLIP = 12; // px a finger may wander and still be tapping

const within = (el: Element, x: number, y: number) => {
  const { left, right, top, bottom } = el.getBoundingClientRect();
  return x >= left - SLIP && x <= right + SLIP && y >= top - SLIP && y <= bottom + SLIP;
};

/**
 * Make an element answer a touch itself: `tap` on a short press, `hold` once on a long one. The browser
 * is kept out of it, so a hold cannot select text or open a menu, and the touch sends no click after it.
 */
export function onTouch(el: HTMLElement, tap: () => void, hold: () => void) {
  let timer: number | undefined;
  const stop = () => {
    window.clearTimeout(timer);
    timer = undefined;
    el.classList.remove('pressed');
  };
  el.addEventListener('touchstart', event => {
    stop();
    if (event.touches.length > 1) return; // two fingers: a pinch, left to the browser
    event.preventDefault();
    el.classList.add('pressed');
    timer = window.setTimeout(() => { stop(); if (el.isConnected) hold(); }, HOLD);
  }, { passive: false });
  el.addEventListener('touchmove', event => {
    const { clientX, clientY } = event.touches[0];
    if (event.touches.length > 1 || !within(el, clientX, clientY)) stop();
  }, { passive: true });
  el.addEventListener('touchend', event => {
    if (event.cancelable) event.preventDefault();
    if (timer === undefined) return; // held, or the finger slid off
    stop();
    tap();
  });
  el.addEventListener('touchcancel', stop);
}

/**
 * Stop quick taps from zooming the page. `touch-action` in the stylesheet asks for this too, but a
 * tap that lands while screens are changing can slip past it. The second of two quick taps is taken
 * from the browser and sent on as a plain click. Pinching to zoom still works.
 */
export function stopDoubleTapZoom(area: HTMLElement) {
  let last = -Infinity;
  let start: { x: number; y: number; at: number } | null = null;
  area.addEventListener('touchstart', event => {
    const { clientX: x, clientY: y } = event.touches[0];
    start = event.touches.length === 1 ? { x, y, at: event.timeStamp } : null;
  }, { passive: true });
  area.addEventListener('touchend', event => {
    const { clientX: x, clientY: y } = event.changedTouches[0];
    const tapped = start && event.timeStamp - start.at < HOLD && Math.hypot(x - start.x, y - start.y) < SLIP;
    start = null;
    if (!tapped) return;
    const quick = event.timeStamp - last < DOUBLE;
    last = event.timeStamp;
    if (!quick || event.defaultPrevented || !event.cancelable) return;
    const target = document.elementFromPoint(x, y);
    if (target?.closest('input:not([type="radio"], [type="checkbox"])')) return; // typing needs the browser's own tap
    event.preventDefault();
    if (!target || !area.contains(target)) return;
    const control = target.closest('button, a, label') ?? target;
    control.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y }));
  }, { passive: false });
}
