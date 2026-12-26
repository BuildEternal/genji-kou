import { clampRounds, MAX_ROUNDS, MIN_ROUNDS, PRESETS, switchPreset, type Preset, type Scoring, type Settings } from '../game';
import { play } from '../sound';
import type { State } from '../state';
import type { Screen } from './screen';
import './custom.css';

// Customize. Every value starts at the chosen preset's. The form is built once; sync then updates
// it in place, so nothing on the screen moves or redraws when a value changes.

// Code-drawn circular arrow for the reset buttons in Customize.
const RESET_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>`;
// Small icons for the Customize controls, drawn so that they sit exactly in the middle of their buttons.
const icon = (paths: string, size = 16) => `<svg viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const MINUS_ICON = icon('<path d="M3.5 8h9"/>');
const PLUS_ICON = icon('<path d="M3.5 8h9M8 3.5v9"/>');
const CHEVRON_ICON = icon('<path d="M4 6.25 8 10l4-3.75"/>');
const HELP_ICON = icon('<path d="M5.8 6.1a2.2 2.2 0 1 1 3.3 1.9c-.75.43-1.1.8-1.1 1.55"/><path d="M8 11.9v.01" stroke-width="1.9"/>');

const row = (key: string, label: string, control: string, help = '') => `<div class="row" data-row="${key}">
        <span class="field"><span class="label" id="${key}-label">${label}</span>${help ? `<span class="help"><button type="button" class="help-button" aria-label="About ${label}" aria-expanded="false" aria-describedby="${key}-help">${HELP_ICON}</button><span class="help-tip" id="${key}-help" role="tooltip">${help}</span></span>` : ''}</span>
        ${key === 'preset' ? '' : `<button type="button" class="reset" data-reset="${key}" disabled>${RESET_ICON}</button>`}
        ${control}
      </div>`;
const choice = (key: string, options: readonly (readonly [value: string, label: string])[]) =>
  `<span class="control segmented" role="radiogroup" aria-labelledby="${key}-label">${options.map(([value, label]) =>
    `<label><input type="radio" name="${key}" value="${value}"><span class="option"><span class="label">${label}</span></span></label>`).join('')}</span>`;

export const custom: Screen = {
  html: () => `
    <h1 tabindex="-1">Customize</h1>
    <form class="slip custom-form" id="custom-form" autocomplete="off"><div class="menu-scroll">
      ${row('preset', 'Preset', `<span class="control dropdown"><button type="button" id="preset" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="preset-list" aria-labelledby="preset-label preset-value"><span class="label" id="preset-value"></span>${CHEVRON_ICON}</button><span class="dropdown-list" id="preset-list" role="listbox" aria-labelledby="preset-label">${(Object.keys(PRESETS) as Preset[]).map(key =>
        `<span class="option" role="option" id="preset-${key}" data-value="${key}"><span class="label">${PRESETS[key].name}</span></span>`).join('')}</span></span>`,
        'The mode these options start from. If you switch, options you have changed stay as you set them.')}
      ${row('rounds', 'Rounds', `<span class="control stepper" role="group" aria-labelledby="rounds-label"><button type="button" id="rounds-less" aria-label="Fewer Rounds">${MINUS_ICON}</button><output class="label" id="rounds"></output><button type="button" id="rounds-more" aria-label="More Rounds">${PLUS_ICON}</button></span>`)}
      ${row('reread', 'Reopen Poems', choice('reread', [['off', 'Off'], ['on', 'On']]),
        'Turn this on to reread any poem while you group them. Otherwise, each poem is gone once you move on.')}
      ${row('scoring', 'Scoring', choice('scoring', [['gyoku', 'Exact <span lang="ja">玉</span>'], ['points', 'Points']]),
        'Exact gives one <span lang="ja">玉</span> a round, only for the whole pattern. Points gives a point for each poem in exactly the right group, up to five a round.')}
      ${row('seed', 'Game Seed', '<input class="control" id="seed" aria-labelledby="seed-label" maxlength="100" placeholder="Random" spellcheck="false" autocapitalize="off">',
        'Every game shows its seed. Enter one here to play the same poems again, or leave it blank for a new game.')}
    </div></form>
    <div class="actions"><button id="back" class="secondary" type="button">Back</button><button id="custom-begin" class="primary" type="button">Begin</button></div>`,

  bind(screen, state, moves) {
    const form = screen.querySelector<HTMLFormElement>('#custom-form')!;
    const update = () => sync(screen, state);
    update();
    screen.querySelector('#back')!.addEventListener('click', () => moves.toMenu('start', 'back'));
    form.addEventListener('submit', event => event.preventDefault());
    const closePresets = bindDropdown(screen.querySelector<HTMLElement>('.dropdown')!, value => {
      const next = value as Preset;
      state.draft = switchPreset(state.draft, state.draftPreset, next);
      state.draftPreset = state.preset = next;
      play('click');
      update();
    });
    const step = (by: number) => () => { state.draft.rounds = clampRounds(state.draft.rounds + by); play('click'); update(); };
    screen.querySelector('#rounds-less')!.addEventListener('click', step(-1));
    screen.querySelector('#rounds-more')!.addEventListener('click', step(1));
    screen.querySelectorAll<HTMLInputElement>('input[name="reread"]').forEach(input => input.addEventListener('change', () => {
      state.draft.reread = input.value === 'on';
      play('click');
      update();
    }));
    screen.querySelectorAll<HTMLInputElement>('input[name="scoring"]').forEach(input => input.addEventListener('change', () => {
      state.draft.scoring = input.value as Scoring;
      play('click');
      update();
    }));
    const seedInput = screen.querySelector<HTMLInputElement>('#seed')!;
    seedInput.addEventListener('input', () => { state.draftSeed = seedInput.value; update(); });
    seedInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); moves.begin(state.draft, state.draftSeed); } });
    screen.querySelectorAll<HTMLButtonElement>('.reset').forEach(el => el.addEventListener('click', () => {
      const key = el.dataset.reset!;
      if (key === 'seed') state.draftSeed = '';
      else state.draft = { ...state.draft, [key]: PRESETS[state.draftPreset].settings[key as keyof Settings] };
      play('click');
      update();
      // The reset button is gone now, so focus goes to the control it reset.
      screen.querySelector<HTMLElement>(`[data-row="${key}"] :is(.control input:checked, input.control, .control button:enabled)`)?.focus({ preventScroll: true });
    }));
    // Explainers: shown on hover (CSS), or opened by a tap or the keyboard; one at a time.
    const helps = [...screen.querySelectorAll<HTMLButtonElement>('.help-button')];
    const openHelp = (which: HTMLButtonElement | null) => helps.forEach(el => el.setAttribute('aria-expanded', String(el === which)));
    screen.addEventListener('click', event => {
      const hit = (event.target as Element).closest<HTMLButtonElement>('.help-button');
      if (!hit && (event.target as Element).closest('.help-tip')) return;
      if (hit) closePresets();
      openHelp(hit?.getAttribute('aria-expanded') === 'true' ? null : hit);
      if (hit) hit.nextElementSibling?.scrollIntoView?.({ block: 'nearest' }); // where the form itself scrolls
    });
    form.addEventListener('keydown', event => { if (event.key === 'Escape') openHelp(null); });
    screen.querySelector('#custom-begin')!.addEventListener('click', () => moves.begin(state.draft, state.draftSeed));
  },
};

/** Show the draft's values in the Customize form, with a reset button beside each one that differs from its preset. */
function sync(screen: HTMLElement, { draft, draftPreset, draftSeed }: State) {
  const base = PRESETS[draftPreset];
  screen.querySelector('#preset-value')!.textContent = base.name;
  screen.querySelectorAll('#preset-list [role="option"]').forEach(el => el.setAttribute('aria-selected', String(el.id === `preset-${draftPreset}`)));
  screen.querySelector('#rounds')!.textContent = String(draft.rounds);
  screen.querySelector<HTMLButtonElement>('#rounds-less')!.disabled = draft.rounds <= MIN_ROUNDS;
  screen.querySelector<HTMLButtonElement>('#rounds-more')!.disabled = draft.rounds >= MAX_ROUNDS;
  screen.querySelectorAll<HTMLInputElement>('input[name="reread"]').forEach(input => { input.checked = (input.value === 'on') === draft.reread; });
  screen.querySelectorAll<HTMLInputElement>('input[name="scoring"]').forEach(input => { input.checked = input.value === draft.scoring; });
  const seedInput = screen.querySelector<HTMLInputElement>('#seed')!;
  if (seedInput.value !== draftSeed) seedInput.value = draftSeed;
  const changed = (key: string) => key === 'seed' ? draftSeed !== '' : draft[key as keyof Settings] !== base.settings[key as keyof Settings];
  screen.querySelectorAll<HTMLButtonElement>('.reset').forEach(el => {
    const label = screen.querySelector(`#${el.dataset.reset}-label`)!.textContent;
    el.disabled = !changed(el.dataset.reset!); // CSS fades it out, keeping its place
    el.title = el.dataset.reset === 'seed' ? 'Clear the Seed' : `Reset to ${base.name}`;
    el.setAttribute('aria-label', el.dataset.reset === 'seed' ? 'Clear the Seed' : `Reset ${label} to ${base.name}`);
  });
}

/**
 * A dropdown drawn by the game instead of the browser: a button and a list under it. Works with a
 * mouse, touch or the keyboard (arrows, Home, End, Enter, Escape). Returns a function that closes it.
 */
function bindDropdown(dropdown: HTMLElement, choose: (value: string) => void) {
  const box = dropdown.querySelector<HTMLButtonElement>('[role="combobox"]')!;
  const options = [...dropdown.querySelectorAll<HTMLElement>('[role="option"]')];
  let active = 0;
  const isOpen = () => box.getAttribute('aria-expanded') === 'true';
  const mark = (i: number) => {
    active = Math.min(options.length - 1, Math.max(0, i));
    options.forEach((el, j) => el.classList.toggle('active', j === active));
    box.setAttribute('aria-activedescendant', options[active].id);
  };
  const open = () => {
    box.setAttribute('aria-expanded', 'true');
    mark(options.findIndex(el => el.getAttribute('aria-selected') === 'true'));
  };
  const close = () => {
    box.setAttribute('aria-expanded', 'false');
    box.removeAttribute('aria-activedescendant');
  };
  const pick = (i: number) => { close(); if (options[i].getAttribute('aria-selected') !== 'true') choose(options[i].dataset.value!); };
  box.addEventListener('click', () => { if (isOpen()) close(); else open(); });
  box.addEventListener('blur', close);
  box.addEventListener('keydown', event => {
    const { key } = event;
    if (!isOpen()) {
      if (key === 'ArrowDown' || key === 'ArrowUp') { event.preventDefault(); open(); }
      return;
    }
    if (key === 'ArrowDown') mark(active + 1);
    else if (key === 'ArrowUp') mark(active - 1);
    else if (key === 'Home') mark(0);
    else if (key === 'End') mark(options.length - 1);
    else if (key === 'Enter' || key === ' ') pick(active);
    else if (key === 'Escape') close();
    else return;
    event.preventDefault();
  });
  options.forEach((el, i) => {
    el.addEventListener('pointerdown', event => event.preventDefault()); // keep focus on the button, so the list stays open for the click
    el.addEventListener('mousedown', event => event.preventDefault());
    el.addEventListener('pointerenter', () => mark(i));
    el.addEventListener('click', () => pick(i));
  });
  return close;
}
