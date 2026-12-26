import { PRESETS, type Preset } from '../game';
import { keep } from '../shared/text';
import type { Screen } from './screen';
import './start.css';

export const start: Screen = {
  html: ({ preset }) => `
    <h1 tabindex="-1">Start Game</h1>
    <fieldset class="modes menu-scroll"><legend class="sr-only">Game Mode</legend>${(Object.keys(PRESETS) as Preset[]).map(key =>
      `<label class="mode${key === preset ? ' chosen' : ''}"><input type="radio" name="mode" value="${key}" ${key === preset ? 'checked' : ''}><strong>${PRESETS[key].name}</strong><span>${keep(PRESETS[key].text, ' ')}</span></label>`).join('')}</fieldset>
    <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="customize" class="secondary" type="button">Customize</button><button id="start-button" class="primary" type="button">Begin</button></div>`,

  bind(screen, state, moves) {
    screen.querySelectorAll<HTMLInputElement>('input[name="mode"]').forEach(input => input.addEventListener('change', () => {
      state.preset = input.value as Preset;
      screen.querySelectorAll('.mode').forEach(label => label.classList.toggle('chosen', label.contains(input) && input.checked));
    }));
    screen.querySelector('#back')!.addEventListener('click', () => moves.toMenu('home', 'back'));
    screen.querySelector('#customize')!.addEventListener('click', () => {
      // Customize starts from the chosen preset, but keeps its changes if the preset is still the same.
      if (state.draftPreset !== state.preset) Object.assign(state, { draft: { ...PRESETS[state.preset].settings }, draftPreset: state.preset, draftSeed: '' });
      moves.toMenu('custom', 'forward');
    });
    screen.querySelector('#start-button')!.addEventListener('click', () => moves.begin(PRESETS[state.preset].settings));
  },
};
