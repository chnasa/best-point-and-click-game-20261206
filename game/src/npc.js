// Old Bram, the fisherman by his boat: the NPC who remembers what the player did.
// His line depends on his memory state — 0 unmet, 1 asked for the lure, 2 remembers
// the returned lure, 3 saw the light — so the same Talk click says something new
// after every deed. The world owns the state; this file owns only the words.
export function bramLine(bramState, hasLure) {
  if (bramState === 3) return 'The light! You did it, Mara. I always knew you would.';
  if (bramState === 2) return 'You brought my lure back — the key is yours, Mara. The shed is yours too.';
  if (hasLure) return 'That glint — my lucky lure! You found her. Hand her over and the key is yours.';
  if (bramState === 1) return 'Still no lure, Mara? It went overboard by the chest, last storm.';
  return "Mara! My lucky lure went overboard in the storm. Find it and the shed key is yours.";
}

export function rememberDeed(bramState, deed) {
  // Called by the world after a deed; returns the line Bram would say about it.
  if (deed === 'lure-returned') return bramLine(2, false);
  if (deed === 'lamp-lit') return bramLine(3, false);
  return bramLine(bramState, false);
}
