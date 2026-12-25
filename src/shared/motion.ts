// Where the player asks for reduced motion, things still fade but nothing slides, grows or travels:
// the stylesheets swap their slides for fades, and the movements made here ask motionAllowed first.
export const canAnimate = () => typeof window.matchMedia === 'function'; // not in tests, where every change is immediate
export const motionAllowed = () => canAnimate() && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
