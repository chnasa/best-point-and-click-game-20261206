// The answering cursor: one verb at a time (Walk / Look / Talk / Use), shown beside
// the pointer together with what it will act on. Hovering a hotspot names it; the
// verb key (1-4) or Tab changes the verb. The canvas hides the native cursor and the
// renderer draws this one, so the cursor always says what will answer the click.
import { VERBS } from './config.js';

export function createCursor() {
  const cursor = { x: 640, y: 360, verb: 'Use', hover: null, visible: false };
  return {
    cursor,
    setPosition(x, y) { cursor.x = x; cursor.y = y; cursor.visible = true; },
    hide() { cursor.visible = false; },
    setVerb(verb) { cursor.verb = verb; },
    cycleVerb() {
      const i = VERBS.indexOf(cursor.verb);
      cursor.verb = VERBS[(i + 1) % VERBS.length];
      return cursor.verb;
    },
    setHover(hotspot) { cursor.hover = hotspot; },
    /** The label drawn beside the pointer: verb + hotspot name, or verb + "walk here". */
    label() {
      if (cursor.hover) return `${cursor.verb}: ${cursor.hover.name}`;
      return `${cursor.verb}`;
    },
  };
}
