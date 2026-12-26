import { poemHtml } from '../shared/poem';
import type { State } from '../state';
import type { Moves } from './screen';
import './popup.css';

// A poem reopened while grouping. It is laid over the page as extra elements; the page underneath
// is left untouched, so nothing behind it re-animates when it opens or closes.

const html = ({ db, cards }: State, i: number) =>
  `<div class="veil"></div><div class="popup slip sized-poem" data-sheet="${i + 1}" role="dialog" aria-modal="true" aria-label="Poem ${i + 1}" tabindex="-1"><p class="slip-no">${i + 1}</p>${poemHtml(db, cards[i].poem)}<div class="actions"><button type="button" class="secondary" id="close-popup">Close</button></div></div>`;

/** Open poem i. When it closes, focus goes back to the button that opened it. */
export function openPopup(state: State, i: number, opener: HTMLElement, moves: Moves) {
  const root = opener.closest<HTMLElement>('#app')!;
  if (root.querySelector('.popup')) return;
  root.insertAdjacentHTML('beforeend', html(state, i));
  const dialog = root.querySelector<HTMLElement>('.popup')!;
  const veil = root.querySelector<HTMLElement>('.veil')!;
  const close = () => moves.leave([dialog, veil], () => {
    closePopups(root);
    opener.focus({ preventScroll: true });
  });
  dialog.querySelector('#close-popup')!.addEventListener('click', close);
  veil.addEventListener('click', close);
  dialog.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
  dialog.focus({ preventScroll: true });
}

/** Take any popup away at once. */
export const closePopups = (root: HTMLElement) => root.querySelectorAll('.popup, .veil').forEach(el => el.remove());
