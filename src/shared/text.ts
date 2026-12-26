// Small helpers for putting text on the page.

export const escape = (value: string | number) => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
/** "1", "1 & 2", "1, 2 & 4". */
export const listed = (items: readonly (string | number)[]) => items.length < 3 ? items.join(' & ') : `${items.slice(0, -1).join(', ')} & ${items.at(-1)}`;
/**
 * Pieces of HTML joined with a separator, each in a .keep span: a line may break between pieces
 * but never inside one, so a title or "Chapter 14" is never split across lines.
 */
export const keep = (pieces: readonly string[], separator = ' ·') =>
  pieces.map((piece, i) => `<span class="keep">${piece}${i < pieces.length - 1 ? separator : ''}</span>`).join(separator.startsWith(' ') ? ' ' : '');
/** Plain text with " · " between its parts (or "・" in Japanese), kept whole part by part. */
export const keepText = (text: string, separator = ' · ') => keep(text.split(separator).map(escape), separator.trimEnd());
export const RIGHT_TO_LEFT = [4, 3, 2, 1, 0]; // display order: poem 1 on the right
