import { play, setSoundEnabled, soundEnabled } from '../sound';
import { gameName, roundLabel, scoreLabel, type State } from '../state';
import { canAnimate, motionAllowed } from './motion';
import { escape, keep } from './text';

// The top bar is made once and stays through the menus and the game, so that whatever changes in
// it can fade: on home it holds only the sound button, on the other menus also the small title,
// and in a game the round and score as well.

// Code-drawn speaker; the waves hide and a cross shows when sound is off (CSS, by aria-pressed).
const SOUND_ICON = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke-width="1.2"/><path class="wave" d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path class="wave" d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/><path class="mute" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`;
const soundButton = () => `<button id="sound-toggle" class="icon-button sound" type="button" aria-pressed="${soundEnabled()}" aria-label="Sound" title="${soundEnabled() ? 'Sound On' : 'Sound Off'}">${SOUND_ICON}</button>`;

export const topBar = () => `<header class="top"><button class="brand" id="brand-home" type="button" aria-label="Genji-kō home"><span class="brand-ja" lang="ja">源氏香</span><span class="brand-en">Genji-kō</span></button><span class="where"></span>${soundButton()}</header>`;

export function bindTopBar(top: HTMLElement, goHome: () => void) {
  const sound = top.querySelector<HTMLButtonElement>('#sound-toggle')!;
  sound.addEventListener('click', () => {
    setSoundEnabled(!soundEnabled());
    sound.title = soundEnabled() ? 'Sound On' : 'Sound Off';
    sound.setAttribute('aria-pressed', String(soundEnabled()));
    play('click');
  });
  top.querySelector('#brand-home')!.addEventListener('click', goHome);
}

/** Show what belongs in the bar on the current screen. */
export function syncTopBar(top: HTMLElement, state: State) {
  const inGame = state.phase !== 'intro';
  const atHome = !inGame && state.menu === 'home';
  const wasInGame = top.classList.contains('in-game');
  top.classList.toggle('in-game', inGame);
  top.classList.toggle('at-home', atHome);
  top.querySelector('.brand')!.toggleAttribute('inert', atHome);
  const where = top.querySelector<HTMLElement>('.where')!;
  where.setAttribute('aria-hidden', String(!inGame));
  if (inGame) syncStatus(state, where, wasInGame); // otherwise the last words stay while they fade out
}

// The round, the game's name and the score. When one of them changes, only that one fades over
// to its new value, and any neighbor it pushes aside slides there.
function syncStatus(state: State, where: HTMLElement, animate: boolean) {
  // Measured from the right, where the line is anchored; the dot after a part is not part of its value.
  const read = () => [...where.querySelectorAll<HTMLElement>('.keep:not(.gone)')].map(el => ({
    el, value: el.innerHTML.replace(/ ·$/, ''), right: where.offsetWidth - el.offsetLeft - el.offsetWidth, start: where.offsetWidth - el.offsetLeft, top: el.offsetTop,
  }));
  const old = read();
  // The final record shows the score itself, so the bar leaves it out there.
  where.innerHTML = keep([escape(roundLabel(state)), gameName(state), ...(state.tutorial || state.phase === 'summary' ? [] : [scoreLabel(state)])]);
  if (!animate || !canAnimate()) return;
  const now = read();
  now.forEach(({ el, value, start }, i) => {
    if (value !== old[i]?.value) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100, easing: 'ease', fill: 'backwards' });
    else if (start !== old[i].start && motionAllowed()) el.animate([{ transform: `translateX(${start - old[i].start}px)` }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  });
  old.filter(({ value }, i) => value !== now[i]?.value).forEach(({ el, right, top }) => {
    el.classList.add('gone');
    el.style.right = `${right}px`;
    el.style.top = `${top}px`;
    el.setAttribute('aria-hidden', 'true');
    where.append(el);
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: 'ease', fill: 'forwards' }).onfinish = () => el.remove();
  });
}
