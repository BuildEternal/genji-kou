import { tip } from '../shared/parts';
import { poemHtml } from '../shared/poem';
import { RIGHT_TO_LEFT } from '../shared/text';
import { play } from '../sound';
import type { State } from '../state';
import type { Screen } from './screen';
import './reading.css';

// The five poems, one at a time.

export const reading: Screen = {
  html: state => `
    <section class="reading">
      <h1 class="sr-only" tabindex="-1">Poem ${state.position + 1} of 5</h1>
      <div class="reading-body">${tips(state)}<article class="slip sized-poem unfold" data-sheet="${state.position + 1}"><p class="slip-no">${state.position + 1}</p>${poemHtml(state.db, state.cards[state.position].poem)}</article></div>
      ${tray(state)}
      <div class="actions"><button id="next" class="primary" type="button">${state.position === 4 ? 'Group Poems' : 'Next Poem'}</button></div>
    </section>`,

  bind(screen, state, moves) {
    screen.querySelector('#next')!.addEventListener('click', () => {
      if (moves.busy()) return; // mid-animation: this press does not advance, so it makes no sound
      play('paper');
      moves.leave([screen.querySelector<HTMLElement>('.slip')!], () => {
        if (state.position < 4) { state.position++; moves.go('reading'); } else moves.go('grouping', true);
      });
    });
  },
};

function tray({ position }: State) {
  return `<ol class="tray" aria-label="Poems read">${RIGHT_TO_LEFT.map(i =>
    `<li class="${i < position ? 'done' : i === position ? 'now' : ''}"><span>${i + 1}</span></li>`).join('')}</ol>`;
}

// The practice round's tip for the current poem. All of them are laid out in one place and only the
// current one shows, so the space is always the longest one's and the paper below keeps its size.
function tips(state: State) {
  const { position, settings } = state;
  if (!state.tutorial) return '';
  const texts = [
    `Read the poem and notice its wording and imagery. ${settings.reread ? 'In this game you can reopen it while grouping.' : 'Once you continue, you will not see it again until the answer.'}`,
    'Does this poem echo the wording or imagery of one you have read? Some poems match nothing.',
    `Last poem. Next you color all five${settings.reread ? '' : ' from memory'}.`,
  ];
  const current = position === 0 ? 0 : position === 4 ? 2 : 1;
  return `<div class="tips">${texts.map((text, i) => `<div${i === current ? '' : ' class="unseen" aria-hidden="true"'}>${tip(state, text)}</div>`).join('')}</div>`;
}
