import { patternFor, patternKey, patternSvg } from '../genjikou';
import { correctLabels } from '../round';
import { bindSeedLine, chart, patternName, seedLine } from '../shared/parts';
import { gyoku, points, pointWord } from '../state';
import type { Screen } from './screen';
import './summary.css';

// The final record: the whole game on one sheet.

export const summary: Screen = {
  html(state) {
    const { history, settings } = state;
    const won = new Set(history.filter(r => r.exact).map(r => patternKey(patternFor(correctLabels(r.cards)))));
    const seen = new Set(history.map(r => patternKey(patternFor(correctLabels(r.cards)))));
    return `
      <section class="summary">
        <div class="record">
          <p class="record-head"><span lang="ja">香之記</span><span class="record-en">Record of the Incense</span></p>
          ${settings.scoring === 'points' ? `
          <h1 tabindex="-1">${points(state)} <em>of ${5 * settings.rounds} Points</em></h1>
          <p class="lead">${points(state) === 5 * settings.rounds ? 'Every poem placed. A perfect evening.' : 'Each point is a poem placed in exactly the right group. A <span lang="ja">玉</span> marks a pattern named exactly.'}</p>` : `
          <h1 tabindex="-1">${gyoku(state)} <span lang="ja">玉</span> <em>of ${settings.rounds}</em></h1>
          <p class="lead">${gyoku(state) === settings.rounds ? 'Every pattern named. A perfect evening.' : gyoku(state) ? 'Each <span lang="ja">玉</span> is a pattern named exactly.' : 'No <span lang="ja">玉</span> tonight. The patterns grow easier to hear with practice.'}</p>`}
          <ol class="record-rounds">${history.map((record, i) => {
            const actual = patternFor(correctLabels(record.cards));
            return `<li class="${record.exact ? 'won' : ''}"><span class="rno">${i + 1}</span>${patternSvg(actual.groups)}<span class="rname">${patternName(actual)}</span><span class="mark">${settings.scoring === 'points' ? `<span class="pts">${pointWord(record.right)}</span>` : ''}${record.exact ? '<span class="seal small" lang="ja">玉</span>' : settings.scoring === 'points' ? '' : '—'}</span></li>`;
          }).join('')}</ol>
        </div>
        ${chart('Gold: patterns that came up tonight. Sealed <span lang="ja">玉</span>: the ones you named exactly.', key => `${seen.has(key) ? ' seen' : ''}${won.has(key) ? ' won' : ''}`)}
        <div class="actions"><button class="primary" id="new-game" type="button">New Game</button><button class="secondary" id="replay-game" type="button">Replay</button></div>
        ${seedLine(state)}
      </section>`;
  },

  bind(screen, state, moves) {
    screen.querySelector('#replay-game')!.addEventListener('click', () => moves.replay());
    screen.querySelector('#new-game')!.addEventListener('click', () => moves.toIntro('home'));
    bindSeedLine(screen, state);
  },
};
