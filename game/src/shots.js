// The screenshot scenes behind ?shot=start|play|puzzle|end. Each one plays the real
// rules forward from a fresh world by calling the same world functions a player
// triggers (return the lure, open the shed, fit the wick, pour the oil, turn the
// clock, light the lamp), so every frame is what a real game really looks like and
// the same seed always gives the same frame.
import { HOTSPOTS } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function hotspot(id) {
  return HOTSPOTS.find((h) => h.id === id);
}

export function stageShot(name, world) {
  const s = world.state;
  world.reset();
  if (name === 'start') {
    // Cover: the full chain staged, then back on the pier under the title card —
    // scene + Mara + labelled hotspots + a dialogue line + a full inventory strip.
    world.doAction(hotspot('chest'), 'Use');
    world.doAction(hotspot('boat'), 'Talk');
    world.doAction(hotspot('shed'), 'Use');
    s.mara.x = 420; s.mara.y = 512; s.mara.targetX = 420; s.mara.targetY = 512;
    s.mara.walking = false;
    world.say('Mara', 'The light is out, and the cargo ship comes tonight.');
    s.screen = 'title';
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    // Mid-game: lure returned, shed open, oil + wick in hand, Mara walking to the
    // tower while Bram remembers the deed. Tide at mark 2 — one mark to go.
    world.doAction(hotspot('chest'), 'Use');
    world.doAction(hotspot('boat'), 'Talk');
    world.doAction(hotspot('shed'), 'Use');
    world.say('Old Bram', 'You brought my lure back — the key is yours, Mara.');
    s.mara.x = 820; s.mara.y = 512; s.mara.targetX = 1000; s.mara.targetY = 512;
    s.mara.walking = true; s.mara.bob = 1.2;
    s.bubble = 'On my way!'; s.bubbleT = 1.2;
    s.screen = 'play';
    return { screen: SCREEN_PLAY };
  }
  if (name === 'puzzle') {
    // The puzzle answered: wick fitted, oil poured, the lamp waiting on the tide.
    world.doAction(hotspot('chest'), 'Use');
    world.doAction(hotspot('boat'), 'Talk');
    world.doAction(hotspot('shed'), 'Use');
    s.selectedItem = 'wick';
    world.doAction(hotspot('lamp'), 'Use'); // fits the wick
    s.selectedItem = 'oil';
    world.doAction(hotspot('lamp'), 'Use'); // pours the oil
    world.say('Mara', 'The wick is ready. Turn the tide clock to the third mark, then light it.');
    s.mara.x = 1080; s.mara.y = 512; s.mara.targetX = 1080; s.mara.targetY = 512;
    s.mara.walking = false;
    s.screen = 'play';
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    // The win: wick, oil, third mark, lamp lit — ON TIME, score 100.
    world.doAction(hotspot('chest'), 'Use');
    world.doAction(hotspot('boat'), 'Talk');
    world.doAction(hotspot('shed'), 'Use');
    s.selectedItem = 'wick';
    world.doAction(hotspot('lamp'), 'Use');
    s.selectedItem = 'oil';
    world.doAction(hotspot('lamp'), 'Use');
    world.turnTideClock();
    world.doAction(hotspot('lamp'), 'Use');
    s.mara.x = 1080; s.mara.y = 512; s.mara.targetX = 1080; s.mara.targetY = 512;
    s.mara.walking = false;
    s.screen = 'end';
    return { screen: SCREEN_OVER };
  }
  return { screen: SCREEN_TITLE };
}
