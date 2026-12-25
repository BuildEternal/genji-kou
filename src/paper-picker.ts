// TRIAL ONLY. A small button for comparing the candidate papers in the real game. Delete this file,
// its line in main.ts and the losing papers in papers.css and assets/papers once one is chosen.
import './papers.css';

const PAPERS = [['marbled', 'Ink-Marbled'], ['mist', 'Gold Mist'], ['border', 'Gold-Flake Border'], ['plain', 'Current']] as const;

// Load every sheet up front, so a paper never pops in after its text.
const FILES = import.meta.glob('./assets/papers/*.webp', { eager: true, query: '?url', import: 'default' });

export function mountPaperPicker() {
  for (const url of Object.values(FILES)) new Image().src = url as string;
  const asked = new URLSearchParams(location.search).get('paper');
  let at = Math.max(0, PAPERS.findIndex(([id]) => id === asked));
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'paper-picker';
  const show = () => {
    document.documentElement.dataset.paper = PAPERS[at][0];
    button.textContent = `Paper: ${PAPERS[at][1]}`;
  };
  button.addEventListener('click', () => { at = (at + 1) % PAPERS.length; show(); });
  show();
  document.body.append(button);
}
