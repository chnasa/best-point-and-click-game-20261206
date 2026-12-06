// Keyboard and pointer input. One-shot presses (start, restart, pause, verb keys)
// are queued as flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. Tab cycles verbs, 1-4 pick a verb, Esc pauses,
// R restarts instantly.
import { VERBS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas, toLogical, handlers) {
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Tab') {
      event.preventDefault();
      handlers.onCycleVerb();
      return;
    }
    if (event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESTART;
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(event.code);
    if (digit >= 0) {
      handlers.onVerb(VERBS[digit]);
      event.preventDefault();
    }
  });
  window.addEventListener('blur', () => { /* keys are one-shot; nothing to release */ });

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    handlers.onMove(p.x, p.y);
  });
  canvas.addEventListener('pointerleave', () => handlers.onLeave());
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event.clientX, event.clientY);
    handlers.onDown(p.x, p.y);
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
