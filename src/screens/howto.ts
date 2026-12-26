import type { Screen } from './screen';
import './howto.css';

export const howto: Screen = {
  html: () => `
    <h1 tabindex="-1">How to Play</h1>
    <div class="slip page howto"><div class="menu-scroll" tabindex="0" role="region" aria-label="How to Play"><p>In Genji-kō, guests smell five incenses and say which were the same, answering with one of fifty-two patterns named after chapters of the Tale. Here the incense is poetry.</p>
    <ol class="steps">
      <li><h2>Listen</h2>Five poems arrive one by one. Poems that belong together come from one moment in the Tale and echo each other's wording or imagery. Some stand alone.</li>
      <li><h2>Remember</h2>Each poem folds away once you move on. On Easy you can reopen them while grouping.</li>
      <li><h2>Answer</h2>Color the five poems into groups to form the pattern. On Normal only an exact pattern earns a <span lang="ja">玉</span>; on Easy each poem in exactly the right group earns a point.</li>
    </ol></div></div>
    <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="tutorial-button" class="primary" type="button">Practice Round</button></div>`,

  bind(screen, _state, moves) {
    screen.querySelector('#back')!.addEventListener('click', () => moves.toMenu('home', 'back'));
    screen.querySelector('#tutorial-button')!.addEventListener('click', () => moves.practice());
  },
};
