import rawBuckets from '../data/genji_buckets.json';
import rawGlosses from '../data/genji_glosses.json';
import rawPoems from '../data/genji_poems.json';
import { parseDatabase } from './buckets';
import { mountGame } from './app';
import { mountPaperPicker } from './paper-picker';

// The full 795-poem collection: English glosses with the Japanese originals.
const root = document.querySelector<HTMLDivElement>('#app')!;
try {
  mountGame(root, parseDatabase(rawPoems, rawBuckets, rawGlosses));
} catch (error) {
  console.error(error);
  root.innerHTML = '<main><h1>Unable to load the poetry collection</h1><p>The collection failed validation. Please report this error before continuing.</p></main>';
}

mountPaperPicker(); // TRIAL ONLY: remove once a paper is chosen
