// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import rawBuckets from '../data/genji_buckets.json';
import rawGlosses from '../data/genji_glosses.json';
import rawPoems from '../data/genji_poems.json';
import { parseDatabase, pieces, unmarked } from '../src/buckets';
import { mountGame } from '../src/app';
import { candidateGroups, correctLabels, echoOf, generateGameRound, generateRound, roundViolation, TEMPLATES } from '../src/round';
import { englishWords, stockImages } from '../src/normalize';

const db = parseDatabase(rawPoems, rawBuckets, rawGlosses);

describe('English glosses', () => {
  it('cover every poem exactly once', () => {
    expect(db.glosses.size).toBe(db.poems.size);
    expect(db.poems.size).toBe(795);
  });

  it('reject glosses for unknown or duplicated poems', () => {
    const base = { translation_credits: 'test' };
    expect(() => parseDatabase(rawPoems, rawBuckets, { ...base, glosses: [{ poem_id: 9999, english: 'x' }] })).toThrow(/unknown poem/);
    expect(() => parseDatabase(rawPoems, rawBuckets, { ...base, glosses: [{ poem_id: 1, english: 'x' }, { poem_id: 1, english: 'y' }] })).toThrow(/Duplicate gloss/);
  });

  it('show English with the Japanese original, and notes only after submission', () => {
    document.body.innerHTML = '<div id="app"></div>';
    const root = document.querySelector<HTMLDivElement>('#app')!;
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
    mountGame(root, db);
    const cards = generateRound(db, 'genji-game-1#1');
    root.querySelector<HTMLButtonElement>('#start-menu')!.click();
    root.querySelector<HTMLButtonElement>('#customize')!.click();
    root.querySelector<HTMLInputElement>('#seed')!.value = 'genji-game-1';
    root.querySelector<HTMLInputElement>('#seed')!.dispatchEvent(new Event('input'));
    root.querySelector<HTMLButtonElement>('#custom-begin')!.click();
    for (let i = 0; i < 5; i++) {
      expect(root.querySelector('blockquote')!.textContent).toBe(db.glosses.get(cards[i].poem.poem_id)!.english);
      expect(root.querySelectorAll('main .ja')).toHaveLength(1);
      expect(root.textContent).not.toContain('Provisional');
      expect(root.querySelector('.gloss-note')).toBeNull();
      root.querySelector<HTMLButtonElement>('#next')!.click();
    }
    correctLabels(cards).forEach((label, i) => {
      for (let k = 0; k <= label.charCodeAt(0) - 65; k++) root.querySelector<HTMLButtonElement>(`.dye[data-poem="${i}"]`)!.click();
    });
    root.querySelector<HTMLButtonElement>('#submit-answer')!.click();
    for (const card of cards) expect(root.textContent).toContain(db.glosses.get(card.poem.poem_id)!.english);
    const notes = cards.filter(card => db.glosses.get(card.poem.poem_id)!.note).length;
    expect(root.querySelectorAll('.gloss-note')).toHaveLength(notes);
  });
});

describe('English highlights', () => {
  it('give back each linked poem\'s gloss exactly and mark every word of its edges', () => {
    for (const bucket of db.buckets) for (const [id, { en }] of Object.entries(bucket.highlights)) {
      expect(unmarked(en)).toBe(db.glosses.get(Number(id))!.english);
      const own = new Set(bucket.edges.filter(edge => edge.from === Number(id) || edge.to === Number(id)).flatMap(edge => edge.words));
      const tagged = new Set(pieces(en).flatMap(piece => piece.words));
      expect(tagged, `${bucket.bucket_id} ${id}`).toEqual(own);
    }
  });

  it('rejects English highlights that change the gloss', () => {
    const copy = structuredClone(rawBuckets) as typeof rawBuckets;
    const highlight = copy.buckets.find(b => b.bucket_id === 'CH01-02')!.highlights[2]!;
    highlight.en = highlight.en.replace('wind', 'breeze');
    expect(() => parseDatabase(rawPoems, copy)).not.toThrow(); // without glosses, English is not checked
    expect(() => parseDatabase(rawPoems, copy, rawGlosses)).toThrow(/English highlights do not match/);
  });

  it('rejects an edge word the English leaves unmarked', () => {
    const copy = structuredClone(rawBuckets) as typeof rawBuckets;
    const highlight = copy.buckets.find(b => b.bucket_id === 'CH01-02')!.highlights[2]!;
    highlight.en = highlight.en.replace('[wind]{風}', 'wind');
    expect(() => parseDatabase(rawPoems, copy, rawGlosses)).toThrow(/English does not highlight 風/);
  });
});

describe('English echo check', () => {
  it('finds English words to check for every edge', () => {
    for (const bucket of db.buckets) for (const edge of bucket.edges)
      expect(echoOf(bucket, edge).en.length, `${edge.from} > ${edge.to}`).toBeGreaterThan(0);
  });

  it('uses the words both poems mark, or all of them when the two renderings differ', () => {
    const bucket = db.bucketOf.get(3)!; // [bell-cricket], [insect] / [insect]
    expect(echoOf(bucket, bucket.edges[0]).en).toEqual(['insect']);
    const seaweed = db.bucketOf.get(397)!; // 藻: jeweled [seaweed] / [driftweed]; あま: [fisher] / [fisher]
    expect(echoOf(seaweed, seaweed.edges[0]).en.sort()).toEqual(['driftweed', 'fisher', 'seaweed']);
  });

  it('rejects a round where an unrelated poem reuses a shared English word', () => {
    const pairs = candidateGroups(db, 2);
    const singles = candidateGroups(db, 1);
    let found = false;
    for (const pair of pairs) {
      const word = echoOf(pair.bucket, pair.edges[0]).en[0];
      const outsider = singles.find(single => single.bucket !== pair.bucket
        && englishWords(db.glosses.get(single.poemIds[0])!.english).has(word)
        && roundViolation(db, [pair, single], false)?.includes('English'));
      if (outsider) { found = true; break; }
    }
    expect(found).toBe(true);
  });

  it('generated rounds never show a group\'s shared English word in another group', () => {
    for (let i = 0; i < 100; i++) {
      const cards = generateRound(db, `en-echo-${i}`, { template: TEMPLATES['2+2+1'] });
      for (const card of cards) {
        const words = card.edges.flatMap(edge => echoOf(card.bucket, edge).en);
        for (const other of cards) if (other.groupIndex !== card.groupIndex)
          for (const word of words) expect(englishWords(db.glosses.get(other.poem.poem_id)!.english).has(word)).toBe(false);
      }
    }
  });

  it('keeps apart unrelated poems that share two stock images', () => {
    const single = (id: number) => ({ bucket: db.bucketOf.get(id)!, poemIds: [id], edges: [] });
    // 597 and 635 both speak of flowers in spring; neither is linked to the other.
    expect([...stockImages(db.glosses.get(597)!.english)]).toEqual(expect.arrayContaining(['flowers', 'spring']));
    expect(roundViolation(db, [single(597), single(635), single(26)])).toMatch(/^stock imagery: 597 and 635/);
    // One shared image is allowed: 556 and 557 (dew) against 157 (sky).
    expect(roundViolation(db, [single(556), single(157)])).toBeNull();
    // Within one group, shared images are the point.
    const run = candidateGroups(db, 2).find(group => group.poemIds.join() === '597,611')!;
    expect(roundViolation(db, [run, single(157)])).toBeNull();
    for (let i = 0; i < 100; i++) for (let r = 0; r < 5; r++) {
      const cards = generateGameRound(db, `images-${i}`, r);
      for (const a of cards) for (const b of cards) if (a.groupIndex !== b.groupIndex) {
        const x = stockImages(db.glosses.get(a.poem.poem_id)!.english), y = stockImages(db.glosses.get(b.poem.poem_id)!.english);
        expect([...x].filter(image => y.has(image)).length).toBeLessThan(2);
      }
    }
  });
});
