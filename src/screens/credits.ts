import type { Screen } from './screen';
import './credits.css';

const CREDITS = `<p class="credits-lead">A research prototype, made for a class project.</p>
<h2>Poems</h2>
<p>The 795 waka of the <i>Tale of Genji</i>, with chapter texts and notes, from <a href="https://genji-monogatari.net/html/" target="_blank" rel="noopener noreferrer">Genji Monogatari no Sekai</a>.</p>
<h2>English</h2>
<p>The English glosses of the poems and of their shared wording were drafted for this project with AI assistance and are not a published translation. No specialist has reviewed them, so the glosses, the groupings and the links between poems are all provisional.</p>
<h2>Sounds</h2>
<ul class="credit-list">
<li><span class="credit-what">Wood Block</span><span><a href="https://freesound.org/s/205999/" target="_blank" rel="noopener noreferrer">Fischtrommel_<wbr>Muyu.mp3</a> by the_very_Real_Horst, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>, trimmed and level-adjusted</span></li>
<li><span class="credit-what">Paper</span><span><a href="https://freesound.org/s/181774/" target="_blank" rel="noopener noreferrer">rustling paper.wav</a> by keweldog, CC0</span></li>
<li><span class="credit-what">Singing Bowls</span><span><a href="https://freesound.org/s/116315/" target="_blank" rel="noopener noreferrer">Big Singing Bowl</a> by Garuda1982 and <a href="https://freesound.org/s/365416/" target="_blank" rel="noopener noreferrer">Tibetan_<wbr>Singing_<wbr>Bowls_<wbr>Improv.wav</a> by RutgerMuller, CC0</span></li>
<li><span class="credit-what">Koto</span><span><a href="https://freesound.org/s/365215/" target="_blank" rel="noopener noreferrer">Japan_<wbr>Koto_<wbr>My_<wbr>Amateur_<wbr>Improv_<wbr>Session_<wbr>2.wav</a> by RutgerMuller, CC0</span></li>
</ul>
<p class="fine">All from Freesound.</p>
<h2>Fonts</h2>
<ul class="credit-list">
<li><span class="credit-what">English</span><span><a href="https://github.com/productiontype/Newsreader" target="_blank" rel="noopener noreferrer">Newsreader</a> by Production Type, SIL Open Font License 1.1</span></li>
<li><span class="credit-what">Japanese</span><span><a href="https://github.com/notofonts/noto-cjk" target="_blank" rel="noopener noreferrer">Noto Serif JP</a> by Google, SIL Open Font License 1.1</span></li>
</ul>
<h2>Artwork</h2>
<p>The Genji-kō patterns, smoke and seals are drawn in code. The book icon is from <a href="https://lucide.dev" target="_blank" rel="noopener noreferrer">Lucide</a>, ISC License.</p>`;

export const credits: Screen = {
  html: () => `
    <h1 tabindex="-1">Credits</h1>
    <div class="slip page credits"><div class="menu-scroll" tabindex="0" role="region" aria-label="Credits">${CREDITS}</div></div>
    <div class="actions"><button id="back" class="secondary" type="button">Back</button></div>`,

  bind(screen, _state, moves) {
    screen.querySelector('#back')!.addEventListener('click', () => moves.toMenu('home', 'back'));
  },
};
