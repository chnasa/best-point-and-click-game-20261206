// The tide clock: one named system that rules the whole game. Marks 0..5; the lamp
// lights only on mark 3. Each finished puzzle moves the hand one mark; turning the
// clock by hand moves it one mark too — turn it to 5 and the flood tide ends the game.
import { TIDE } from './config.js';

export function tideMarksToGo(state) {
  return Math.max(0, TIDE.correct - state.tide);
}

export function tideIsRight(state) {
  return state.tide === TIDE.correct;
}

export function tideLabel(state) {
  if (state.tide >= TIDE.flood) return 'FLOOD';
  if (state.tide === TIDE.correct) return 'RIGHT TIDE';
  if (state.tide > TIDE.correct) return 'TOO HIGH';
  return `${tideMarksToGo(state)} TO GO`;
}

export function turnTideClock(world) {
  world.turnTideClock();
}
