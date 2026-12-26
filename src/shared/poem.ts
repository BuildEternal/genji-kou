import { pieces, type Database, type Piece } from '../buckets';
import { shownWords } from '../game';
import type { Card } from '../round';
import { escape } from './text';

// A poem as it stands on its paper (paper.css): English beside or below the Japanese.

/** An escaped piece of highlight markup, in a <mark> when it carries one of the shown words. */
const markPiece = ({ text, words }: Piece, shown: ReadonlySet<string>) =>
  words.some(word => shown.has(word)) ? `<mark>${escape(text)}</mark>` : escape(text);
const withMarks = (marked: string, shown: ReadonlySet<string>) => pieces(marked).map(piece => markPiece(piece, shown)).join('');

// Japanese in its five verse units. Split after parsing the markup: a label such as
// なでしこ/とこなつ has a slash too, but a marked span never crosses a verse break.
const japanese = (marked: string, shown: ReadonlySet<string>) => {
  const units = [''];
  for (const piece of pieces(marked)) {
    if (piece.words.length) units[units.length - 1] += markPiece(piece, shown);
    else piece.text.split('/').forEach((part, i) => { if (i) units.push(''); units[units.length - 1] += escape(part); });
  }
  return `<p class="ja" lang="ja">${units.map(unit => `<span>${unit}</span>`).join('')}</p>`;
};
// A poem's English gloss and Japanese. At the reveal, `card` marks its shared words in both languages.
export const poemHtml = (db: Database, poem: Card['poem'], extra = '', card?: Card) => {
  const gloss = db.glosses.get(poem.poem_id);
  const shown = card ? shownWords(card.edges, poem.poem_id) : new Set<string>();
  const marked = shown.size ? card!.bucket.highlights[poem.poem_id] : { ja: poem.japanese, en: gloss?.english ?? '' };
  return `<div class="slip-body">${gloss ? `<div class="en"><blockquote>${withMarks(marked.en, shown)}</blockquote></div>` : ''}${japanese(marked.ja, shown)}</div>${extra}`;
};
