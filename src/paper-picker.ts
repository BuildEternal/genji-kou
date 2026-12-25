// TRIAL ONLY. A small button for comparing the candidate papers in the real game. Delete this file,
// its line in main.ts and the losing papers in papers.css and assets/papers once one is chosen.
import './papers.css';

const PAPERS = [['border', 'Plain With Gold Border'], ['washi', 'Plain'], ['marbled', 'Marbled Poems, Plain Menus'], ['plain', 'Current']] as const;

export function mountPaperPicker() {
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
