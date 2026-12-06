// Mara walks: point at a hotspot (or open ground) and she goes there at once,
// the "On my way!" bubble appearing in the same frame as the click — walking and
// using answer together, never a silent wait. Arrival runs the pending action.
export function walkToHotspot(world, hotspot, verb) {
  world.walkToHotspot(hotspot, verb);
}

export function walkToPoint(world, x, y) {
  world.walkToPoint(x, y);
}

export function isWalking(state) {
  return state.mara.walking;
}
