import type { Screen } from './screen';
import './home.css';

export const home: Screen = {
  html: () => `
    <div class="smoke" aria-hidden="true"><span></span><span></span><span></span></div>
    <h1 tabindex="-1"><span class="title-ja" lang="ja">源氏香</span><span class="title-en">Genji-kō</span></h1>
    <p class="tagline">795 Waka from the <i>Tale of Genji</i></p>
    <nav class="menu-buttons" aria-label="Main menu">
      <button id="start-menu" class="primary" type="button">Start Game</button>
      <button id="howto-button" class="secondary" type="button">How to Play</button>
      <button id="credits-button" class="secondary" type="button">Credits</button>
    </nav>`,

  bind(screen, _state, moves) {
    screen.querySelector('#start-menu')!.addEventListener('click', () => moves.toMenu('start', 'forward'));
    screen.querySelector('#howto-button')!.addEventListener('click', () => moves.toMenu('howto', 'forward'));
    screen.querySelector('#credits-button')!.addEventListener('click', () => moves.toMenu('credits', 'forward'));
  },
};
