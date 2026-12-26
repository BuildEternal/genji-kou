import type { Bucket, Database, Edge } from './buckets';
import { edgesAmong, type Card } from './round';

// The rules of a game: its settings and presets, the answer colors, how a round is scored and the
// practice round. Nothing here touches the page.

/** How a round is scored: one 玉 for an exact pattern, or a point for each poem in exactly the right group. */
export type Scoring = 'gyoku' | 'points';
/** The rules of one game. Easy and Normal are presets of these; Customize changes them. */
export type Settings = { rounds: number; reread: boolean; scoring: Scoring };
export type Preset = 'easy' | 'normal';
export const ROUNDS_PER_GAME = 5;
export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 10;
export const PRESETS: Record<Preset, { name: string; text: string[]; settings: Settings }> = {
  easy: { name: 'Easy', text: ['Reopen any poem while you group them.', 'Each correctly grouped poem earns a point.'], settings: { rounds: ROUNDS_PER_GAME, reread: true, scoring: 'points' } },
  normal: { name: 'Normal', text: ['Each poem is gone once you move on.', 'Only an exact pattern earns a <span lang="ja">玉</span>.'], settings: { rounds: ROUNDS_PER_GAME, reread: false, scoring: 'gyoku' } },
};
const SETTING_KEYS = ['rounds', 'reread', 'scoring'] as const;
/** The preset these settings match exactly, or null for a custom game. */
export const presetOf = (settings: Settings) =>
  (Object.keys(PRESETS) as Preset[]).find(key => SETTING_KEYS.every(k => PRESETS[key].settings[k] === settings[k])) ?? null;
/**
 * Switching presets in Customize: a value still at the old preset's default follows the new
 * preset; a value the player changed stays as they set it.
 */
export function switchPreset(settings: Settings, from: Preset, to: Preset): Settings {
  const next = { ...settings };
  for (const k of SETTING_KEYS) if (settings[k] === PRESETS[from].settings[k]) (next as Record<string, unknown>)[k] = PRESETS[to].settings[k];
  return next;
}
export const clampRounds = (n: number) => Math.min(MAX_ROUNDS, Math.max(MIN_ROUNDS, Math.round(n)));

/** The five dye colors of the answer buttons, with a numeral mark so color is never the only cue. */
export const DYES = [
  { id: 'ai', name: 'Indigo', mark: '一' },
  { id: 'beni', name: 'Safflower', mark: '二' },
  { id: 'kuchinashi', name: 'Gardenia', mark: '三' },
  { id: 'matsuba', name: 'Pine', mark: '四' },
  { id: 'fuji', name: 'Wisteria', mark: '五' },
] as const;
// Tutorial: a fixed round with a known answer (A B C B A, the pattern 真木柱). It began as the
// project's fixture [26, 206, 638, 207, 27]. 483 replaced 638, whose "evening" echoes the
// evening-face pair, and 644 and 645 replaced 206 and 207, whose shared 心 echoes 26's 心あてに.
const TUTORIAL_IDS = [26, 644, 483, 645, 27];

/** A group's shared words for the reveal's line: every word on an edge among its poems, in the bucket's order. */
export const sharedWords = (bucket: Bucket, edges: readonly Edge[]) => {
  const on = new Set(edges.flatMap(edge => edge.words));
  return bucket.words.filter(word => on.has(word.ja));
};
/** The shared words to mark in one poem of a group: those it shares with another poem of the group. */
export const shownWords = (edges: readonly Edge[], poemId: number) =>
  new Set(edges.filter(edge => edge.from === poemId || edge.to === poemId).flatMap(edge => edge.words));

/**
 * Poems placed in exactly the right group: a poem counts only if the player's group for it holds
 * the same poems as the true group (so a wrongly added poem spoils the whole group, singletons included).
 */
export function poemsInRightGroup(correct: readonly string[], submitted: readonly string[]): number {
  const members = (labels: readonly string[], i: number) => labels.flatMap((label, j) => (label === labels[i] ? [j] : [])).join();
  return correct.filter((_, i) => members(correct, i) === members(submitted, i)).length;
}

/** e.g. "2 of 5 poems are in exactly the right group." */
export function groupFeedback(right: number): string {
  return right === 5 ? 'All 5 poems are in exactly the right group.' : `${right} of 5 poems ${right === 1 ? 'is' : 'are'} in exactly the right group.`;
}

export function tutorialCards(db: Database): Card[] {
  const groupOf = new Map<number, number>();
  return TUTORIAL_IDS.map(id => {
    const bucket = db.bucketOf.get(id)!;
    const shown = TUTORIAL_IDS.filter(other => db.bucketOf.get(other) === bucket);
    if (!groupOf.has(bucket.poem_ids[0])) groupOf.set(bucket.poem_ids[0], groupOf.size);
    return { poem: db.poems.get(id)!, bucket, groupIndex: groupOf.get(bucket.poem_ids[0])!, edges: edgesAmong(bucket, shown) };
  });
}

/** A short, shareable seed such as "4f7k2q": six characters from an alphabet without look-alikes (no i, l, o, 0, 1). */
export function randomSeed(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
}
