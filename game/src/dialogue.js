// Dialogue: the current line (speaker + text) and the short log the player can
// re-read. Bram's lines come from npc.js; this file only keeps the lines in order.
export function currentLine(state) {
  return state.dialogue;
}

export function dialogueLog(state) {
  return state.log.slice(-3);
}

export function sayLine(world, speaker, text) {
  world.say(speaker, text);
}
