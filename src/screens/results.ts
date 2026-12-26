import type { Bucket, Database, Edge } from '../buckets';
import { groupFeedback, poemsInRightGroup, sharedWords } from '../game';
import { chapterEnglish, patternFor, patternKey, patternSvg } from '../genjikou';
import { scoreRound, type Card } from '../round';
import { bindSeedLine, chart, patternName, seedLine, tip } from '../shared/parts';
import { poemHtml } from '../shared/poem';
import { escape, keep, keepText, listed } from '../shared/text';
import { play } from '../sound';
import { assignments, pointWord } from '../state';
import type { Screen } from './screen';
import './results.css';

// The reveal after each round: both patterns, and each group with its poems and shared wording.

const kindLabel = { single: 'A single poem', exchange: 'A poetic exchange', chorus: 'Poems from one gathering', solo: 'Private poems' } as const;

const noteFor = (db: Database, poem: Card['poem']) => {
  const note = db.glosses.get(poem.poem_id)?.note;
  return note ? `<p class="gloss-note"><strong>Note:</strong> ${escape(note)}</p>` : '';
};
// A group's shared words on one line, each in Japanese with its provisional English beside it.
const sharedWording = (bucket: Bucket, edges: readonly Edge[]) =>
  `<div class="hook-line"><p class="hook-label">Shared wording</p><p class="hooks">${sharedWords(bucket, edges).map((word, i, all) =>
    `<span class="keep word"><span class="hook" lang="ja">${escape(word.ja)}</span> <span class="hook-en">${escape(word.en)}</span>${i < all.length - 1 ? '<span class="sep"> ·</span>' : ''}</span>`).join(' ')}</p></div>`;

export const results: Screen = {
  html(state) {
    const { db, cards, tutorial, round, settings } = state;
    const result = scoreRound(cards, assignments(state));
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
        ${tip(state, result.exact ? 'That is a <span lang="ja">玉</span>: the whole pattern right. In the real game only an exact answer counts.' : 'Only an exact pattern scores. Below you can see how close you came and how each group is linked.')}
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
            <p class="eyebrow">${keep([selected.length === 1 ? 'On its own' : escape(kindLabel[bucket.kind]), `${selected.length === 1 ? 'Poem' : 'Poems'} ${listed(selected.map(item => item.index + 1))}`])}</p>
            <h2><span class="keep" lang="ja">${escape(first.chapter_title_ja)}</span> <span class="fine">${keepText(`${chapterEnglish(first.chapter_number)} · Chapter ${first.chapter_number}`)}</span></h2>
            <p class="context">${escape(bucket.context)}</p>
            ${edges.length ? sharedWording(bucket, edges) : '<p class="fine">No other poem in this round belongs with this one.</p>'}
            <div class="revealed">${selected.map(({ card, index }) => `<div class="slip" data-sheet="${index + 1}"><p class="slip-no">${index + 1}</p>${poemHtml(db, card.poem, `${noteFor(db, card.poem)}<p class="attribution">${keep([escape(card.poem.speaker), `<a href="${escape(card.poem.original_page_url)}" target="_blank" rel="noopener noreferrer">Source Text</a>`, `Poem ${card.poem.poem_id}`])}</p>`, card)}</div>`).join('')}</div>
          </article>`;
        }).join('')}</div>
        ${chart('Gold: the incense. Dashed: your answer.', key => key === patternKey(actual) ? ' seen' : key === patternKey(answered) ? ' guess' : '')}
        <div class="actions">${tutorial
          ? '<button class="secondary" id="back-to-howto" type="button">How to Play</button><button class="primary" id="start-after-tutorial" type="button">Start Game</button>'
          : `<button class="primary" id="next-round" type="button">${last ? 'Final Record' : 'Next Round'}</button>`}</div>
        ${tutorial ? '' : seedLine(state)}
      </section>`;
  },

  bind(screen, state, moves) {
    screen.querySelector('#start-after-tutorial')?.addEventListener('click', () => moves.toIntro('start'));
    screen.querySelector('#back-to-howto')?.addEventListener('click', () => moves.toIntro('howto'));
    screen.querySelector('#next-round')?.addEventListener('click', () => {
      if (state.round < state.settings.rounds - 1) { state.round++; moves.startRound(); return; }
      play('begin');
      moves.go('summary', true);
    });
    bindSeedLine(screen, state);
  },
};
