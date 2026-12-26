import { DYES, poemsInRightGroup } from '../game';
import { patternFor, patternSvg } from '../genjikou';
import { scoreRound } from '../round';
import { patternName, tip } from '../shared/parts';
import { RIGHT_TO_LEFT } from '../shared/text';
import { play } from '../sound';
import { assignments, complete, type State } from '../state';
import { onTouch } from '../touch';
import { openPopup } from './popup';
import type { Screen } from './screen';
import './grouping.css';

// The answer: a circle for each poem, colored to group them, under a live drawing of the pattern.

// "book-open" from Lucide (ISC License; see ASSETS.md), drawn with a thinner line.
const BOOK_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/></svg>`;

export const grouping: Screen = {
  html(state) {
    const { colors, settings } = state;
    const groups = groupsFrom(colors);
    const empty = colors.flatMap((c, i) => (c === null ? [i + 1] : []));
    const pattern = complete(state) ? patternFor(assignments(state)) : null;
    return `
      <section class="grouping">
        <h1 tabindex="-1">Group the Poems</h1>
        ${tip(state, 'Poems 1 and 5 share the evening-face flower, and poems 2 and 4 share snow on the pine. Poem 3 matches nothing. Give each group its own color.')}
        <p class="lead"><span class="goal">Give poems that belong together the same color.</span> <span class="by-mouse">Click a circle for the next color, or right-click to go back.</span><span class="by-touch">Tap a circle for the next color, or hold it to go back.</span>${settings.reread ? ` <span class="how-reread"><span class="by-mouse">Click</span><span class="by-touch">Tap</span> ${BOOK_ICON}<span class="sr-only">the book</span> to reread a poem.</span>` : ''}</p>
        <div class="answer-board">
          <div class="live-pattern" aria-live="polite">${patternSvg(groups, pattern ? `${pattern.ja} ${pattern.romaji}` : 'Your pattern so far', { wide: true, faint: empty })}<p class="live-name">${pattern ? patternName(pattern) : `<span class="pgloss">${empty.length === 5 ? 'Color all 5 poems.' : `Color ${empty.length} more poem${empty.length === 1 ? '' : 's'}.`}</span>`}</p></div>
          <div class="dye-row">${RIGHT_TO_LEFT.map(i => dyeButton(state, i)).join('')}</div>
          ${settings.reread ? `<div class="reread-row">${RIGHT_TO_LEFT.map(i => `<button type="button" class="reread" data-poem="${i}" aria-label="Reread Poem ${i + 1}" title="Reread Poem ${i + 1}">${BOOK_ICON}</button>`).join('')}</div>` : ''}
        </div>
        <div class="actions"><button id="submit-answer" class="primary" type="button" ${complete(state) ? '' : 'disabled'}>Submit</button></div>
      </section>`;
  },

  bind(screen, state, moves) {
    screen.querySelectorAll<HTMLButtonElement>('.dye').forEach(button => {
      const i = Number(button.dataset.poem);
      button.addEventListener('click', () => cycle(screen, state, i, 1));
      button.addEventListener('contextmenu', event => { event.preventDefault(); cycle(screen, state, i, -1); });
      onTouch(button, () => cycle(screen, state, i, 1), () => cycle(screen, state, i, -1));
      button.addEventListener('keydown', event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); cycle(screen, state, i, event.key === 'ArrowUp' ? 1 : -1); }
      });
    });
    screen.querySelectorAll<HTMLButtonElement>('.reread').forEach(button => button.addEventListener('click', () => {
      play('paper');
      openPopup(state, Number(button.dataset.poem), button, moves);
    }));
    screen.querySelector('#submit-answer')!.addEventListener('click', () => {
      if (!complete(state)) return;
      const { exact, correct, submitted } = scoreRound(state.cards, assignments(state));
      if (!state.tutorial) state.history.push({ cards: state.cards, assignments: assignments(state), exact, right: poemsInRightGroup(correct, submitted) });
      play(exact ? 'gyoku' : 'pluck');
      moves.go('results', true);
    });
  },
};

/** Groups of positions (1–5) from color indexes; uncolored positions stand alone. */
function groupsFrom(colors: readonly (number | null)[]): number[][] {
  const groups = new Map<string, number[]>();
  colors.forEach((color, i) => {
    const key = color === null ? `empty-${i}` : `c${color}`;
    groups.set(key, [...(groups.get(key) ?? []), i + 1]);
  });
  return [...groups.values()];
}

function dyeButton({ colors }: State, i: number) {
  const color = colors[i];
  const dye = color === null ? null : DYES[color];
  const label = `Poem ${i + 1}: ${dye ? dye.name : 'no color yet'}`;
  return `<div class="dye-slot"><button type="button" class="dye${dye ? ` dye-${dye.id}` : ' empty'}" data-poem="${i}" aria-label="${label}" title="${label}">${dye ? `<span lang="ja">${dye.mark}</span>` : ''}</button><span class="dye-no">${i + 1}</span></div>`;
}

/** Give poem i its next color, or its last one. */
function cycle(screen: HTMLElement, state: State, i: number, step: 1 | -1) {
  const { colors } = state;
  const current = colors[i];
  colors[i] = current === null ? (step === 1 ? 0 : DYES.length - 1) : (current + step + DYES.length) % DYES.length;
  const joined = colors.some((c, j) => j !== i && c === colors[i]);
  play(joined ? 'pluck' : 'click');
  // Update the screen in place: the button must stay the same one while it is being pressed.
  const next = document.createElement('template');
  next.innerHTML = grouping.html(state);
  const swap = (selector: string, change: (el: HTMLElement, to: HTMLElement) => void) =>
    change(screen.querySelector<HTMLElement>(selector)!, next.content.querySelector<HTMLElement>(selector)!);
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
