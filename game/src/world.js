// The game's rules and state, with no drawing and no browser in it: the nine named
// hotspots, Mara's position, the three chained story puzzles, the tide clock and the
// three endings. step() advances one fixed step. Nothing here reads the wall clock
// or unseeded random; clouds and birds are placed once from the seeded RNG.
import { MARA, TIDE } from './config.js';

// Hotspot ids, names, centres and hit radii (logical 1280x720 coordinates).
export const HOTSPOTS = [
  { id: 'pier', name: 'Old Pier', x: 460, y: 500, r: 90, walkX: 460, walkY: 512 },
  { id: 'boat', name: "Bram's Boat", x: 700, y: 408, r: 70, walkX: 660, walkY: 470 },
  { id: 'shed', name: 'Tool Shed', x: 190, y: 478, r: 80, walkX: 250, walkY: 512 },
  { id: 'stairs', name: 'Tower Stairs', x: 1015, y: 500, r: 60, walkX: 1000, walkY: 512 },
  { id: 'clock', name: 'Tide Clock', x: 968, y: 428, r: 46, walkX: 950, walkY: 512 },
  { id: 'lamp', name: 'Lamp Room', x: 1115, y: 138, r: 52, walkX: 1080, walkY: 512 },
  { id: 'window', name: 'Tower Window', x: 1100, y: 268, r: 40, walkX: 1060, walkY: 512 },
  { id: 'chest', name: 'Tide Chest', x: 185, y: 522, r: 46, walkX: 235, walkY: 520 },
  { id: 'board', name: 'Notice Board', x: 878, y: 458, r: 50, walkX: 860, walkY: 512 },
];

export function hotspotAt(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const h of HOTSPOTS) {
    const d = Math.hypot(x - h.x, y - h.y);
    if (d <= h.r && d < bestD) { best = h; bestD = d; }
  }
  return best;
}

export function createWorld(random) {
  // Decorative scatter, fixed by the seed: cloud x positions, birds, wave offsets.
  const clouds = [];
  for (let i = 0; i < 5; i += 1) clouds.push({ x: 60 + random() * 1100, y: 70 + random() * 90, s: 0.7 + random() * 0.7 });
  const birds = [];
  for (let i = 0; i < 4; i += 1) birds.push({ x: 150 + random() * 900, y: 90 + random() * 80, p: random() * 6.28 });

  const state = {
    screen: 'title',
    paused: false,
    verb: 'Use',
    selectedItem: null,
    mara: { x: 420, y: 512, targetX: 420, targetY: 512, walking: false, bob: 0, facing: 1 },
    pending: null, // {hotspot, verb} to run when Mara arrives
    bubble: '', // "On my way" — shown the frame a click lands
    bubbleT: 0,
    inventory: { oil: false, wick: false },
    flags: { hasLure: false, lureGiven: false, hasKey: false, shedOpen: false, wickFitted: false, oilPoured: false, lampLit: false },
    bramState: 0, // 0 unmet, 1 asked for the lure, 2 remembers the deed, 3 saw the light
    tide: 0,
    fails: 0,
    puzzlesSolved: 0,
    score: 0,
    dialogue: { speaker: 'Mara', text: 'The light is out, and the cargo ship comes tonight.' },
    log: ['Mara: The light is out, and the cargo ship comes tonight.'],
    feedback: '',
    ending: null, // {name, cause, score}
    clouds, birds,
    elapsed: 0,
  };

  function say(speaker, text) {
    state.dialogue = { speaker, text };
    state.log.push(`${speaker}: ${text}`);
    if (state.log.length > 4) state.log.shift();
  }

  function fail(reason, hint) {
    state.fails += 1;
    state.feedback = `${reason} — ${hint}`;
    say('Tidekeeper', `${reason} ${hint}`);
  }

  function refreshScore() {
    state.score = Math.max(0, state.puzzlesSolved * 25 + (state.flags.lampLit ? 25 : 0) - state.fails * 5);
  }

  function reset() {
    state.screen = 'title';
    state.paused = false;
    state.verb = 'Use';
    state.selectedItem = null;
    state.mara.x = 420; state.mara.y = 512;
    state.mara.targetX = 420; state.mara.targetY = 512;
    state.mara.walking = false; state.mara.bob = 0;
    state.pending = null; state.bubble = ''; state.bubbleT = 0;
    state.inventory = { oil: false, wick: false };
    state.flags = { hasLure: false, lureGiven: false, hasKey: false, shedOpen: false, wickFitted: false, oilPoured: false, lampLit: false };
    state.bramState = 0;
    state.tide = 0; state.fails = 0; state.puzzlesSolved = 0; state.score = 0;
    state.dialogue = { speaker: 'Mara', text: 'The light is out, and the cargo ship comes tonight.' };
    state.log = ['Mara: The light is out, and the cargo ship comes tonight.'];
    state.feedback = '';
    state.ending = null;
    state.elapsed = 0;
  }

  function walkToHotspot(hotspot, verb) {
    state.mara.targetX = hotspot.walkX;
    state.mara.targetY = hotspot.walkY;
    state.mara.walking = true;
    state.pending = { hotspot, verb };
    state.bubble = 'On my way!';
    state.bubbleT = 1.2;
  }

  function walkToPoint(x, y) {
    state.mara.targetX = Math.max(60, Math.min(1230, x));
    state.mara.targetY = 512;
    state.mara.walking = true;
    state.pending = null;
    state.bubble = 'On my way!';
    state.bubbleT = 1.2;
  }

  // --- the three chained story puzzles, one function each -----------------

  /** Puzzle 1: return Bram's lucky lure; he remembers it and hands over the key. */
  function returnLureToBram() {
    state.flags.lureGiven = true;
    state.flags.hasLure = false;
    state.flags.hasKey = true;
    state.bramState = 2;
    state.puzzlesSolved = 1;
    state.tide = Math.min(TIDE.max, state.tide + 1);
    refreshScore();
    say('Old Bram', 'You brought my lure back — the key is yours, Mara. The shed is open to you now.');
  }

  /** Puzzle 2: open the shed with Bram's key; take the lamp oil and the wick. */
  function openShed() {
    state.flags.shedOpen = true;
    state.inventory.oil = true;
    state.inventory.wick = true;
    state.puzzlesSolved = 2;
    state.tide = Math.min(TIDE.max, state.tide + 1);
    refreshScore();
    say('Mara', 'Lamp oil and a fresh wick — everything the lamp needs. Now the tower.');
  }

  function fitWick() {
    state.flags.wickFitted = true;
    state.inventory.wick = false;
    state.selectedItem = null;
    say('Mara', 'The wick is fitted. Now the oil.');
  }

  function pourOilIntoLamp() {
    state.flags.oilPoured = true;
    state.inventory.oil = false;
    state.selectedItem = null;
    say('Mara', 'The wick is ready. Turn the tide clock to the third mark, then light it.');
  }

  function turnTideClock() {
    state.tide += 1;
    if (state.tide >= TIDE.flood) {
      state.ending = { name: 'THE TIDE TOOK THE PIER', cause: 'You turned the clock past the safe mark — the flood tide swamped the pier before the lamp was lit.', score: 0 };
      state.score = 0; // HUD must agree with the ending panel (SCORE 0), not the partial pre-flood score.
      state.screen = 'end';
      say('Tidekeeper', 'The tide took the pier. The cargo ship turned back in the dark.');
      return;
    }
    if (state.tide === TIDE.correct) say('Mara', 'Third mark — the tide is right. Light the lamp now!');
    else if (state.tide > TIDE.correct) say('Mara', 'Past the third mark — the tide is too high. Light it quickly, before it turns.');
    else say('Mara', `The clock moves to mark ${state.tide}. ${TIDE.correct - state.tide} mark${TIDE.correct - state.tide === 1 ? '' : 's'} to go.`);
  }

  /** Puzzle 3: light the lamp on the right tide. Three endings by tide and failures. */
  function lightLamp() {
    state.flags.lampLit = true;
    state.puzzlesSolved = 3;
    state.bramState = 3;
    let ending;
    if (state.tide === TIDE.correct && state.fails === 0) {
      ending = { name: 'ON TIME', cause: 'Lamp lit on the third mark, first try — the cargo ship saw the light and came safely home.', score: 100 };
    } else if (state.tide === TIDE.correct) {
      ending = { name: 'LATE BUT SAFE', cause: `Lamp lit on the third mark after ${state.fails} false ${state.fails === 1 ? 'try' : 'tries'} — the ship waited, then came in.`, score: Math.max(55, 80 - state.fails * 5) };
    } else {
      ending = { name: 'TOO LATE', cause: 'The lamp is lit, but the tide ran past the mark — the cargo ship had already turned back.', score: 40 };
    }
    state.ending = ending;
    state.score = ending.score;
    state.screen = 'end';
    say('Mara', 'The light is lit! The beam is out over the sea!');
  }

  // --- one hotspot action, after Mara walks there --------------------------

  function doAction(hotspot, verb) {
    const f = state.flags;
    const id = hotspot.id;
    state.feedback = '';
    if (verb === 'Walk') { say('Mara', `Here at the ${hotspot.name}.`); return; }
    if (verb === 'Look') {
      const lines = {
        pier: 'Old Pier: planks worn smooth by a hundred summers. The sea is calm today.',
        boat: "Bram's Boat: nets mended, paint peeling, but she still floats true.",
        shed: f.shedOpen ? 'Tool Shed: open. The oil shelf is empty now — it is all in your hands.' : 'Tool Shed: locked. Bram keeps the key.',
        stairs: 'Tower Stairs: sixty steps of white stone, up to the lamp room.',
        clock: `Tide Clock: the hand rests on mark ${state.tide} of ${TIDE.max}. The lamp wants mark ${TIDE.correct}.`,
        lamp: f.lampLit ? 'Lamp Room: burning bright, the beam sweeping the sea.' : f.oilPoured ? 'Lamp Room: wick fitted, oil poured — it only waits for the right tide.' : f.wickFitted ? 'Lamp Room: the wick is fitted but dry — it needs oil.' : 'Lamp Room: dark. The wick is gone and the oil is spent.',
        window: 'Tower Window: from here you can see the whole bay — and the ship, far out.',
        chest: f.hasLure || f.lureGiven ? 'Tide Chest: empty now, but for the smell of salt and old rope.' : 'Tide Chest: something glints inside — a lucky lure.',
        board: 'Notice Board: "CARGO SHIP DUE TONIGHT. LIGHT THE LAMP BEFORE THE TIDE TURNS."',
      };
      say('Mara', lines[id]);
      return;
    }
    if (id === 'chest') {
      if (verb === 'Use' || verb === 'Talk') {
        if (!f.hasLure && !f.lureGiven) {
          f.hasLure = true;
          say('Mara', "Bram's lucky lure! He lost it last storm. He will want this back.");
        } else say('Mara', 'The chest is empty now.');
      }
      return;
    }
    if (id === 'boat') {
      // Bram stands by his boat: Talk (or Use) is how you meet him.
      if (verb === 'Talk' || verb === 'Use') {
        if (state.bramState === 2 || state.bramState === 3) {
          say('Old Bram', state.bramState === 3 ? 'The light! You did it, Mara. I always knew you would.' : 'You brought my lure back — the key is yours, Mara. The shed is yours too.');
        } else if (f.hasLure) {
          returnLureToBram();
        } else {
          state.bramState = 1;
          say('Old Bram', "Mara! My lucky lure went overboard in the storm. Find it and the shed key is yours — I keep it safe, I do.");
        }
      } else say('Mara', "Bram's boat, waiting for the tide.");
      return;
    }
    if (id === 'shed') {
      if (verb === 'Talk') { say('Mara', f.shedOpen ? 'The shed stands open.' : 'Locked tight. Bram holds the key.'); return; }
      if (!f.hasKey) { fail('Locked — Bram holds the shed key.', 'Talk to Old Bram by his boat first.'); return; }
      if (!f.shedOpen) { openShed(); return; }
      say('Mara', 'The shed is open. I have what I need.');
      return;
    }
    if (id === 'stairs') {
      say('Mara', 'Up the tower stairs — the lamp room waits at the top.');
      return;
    }
    if (id === 'clock') {
      if (verb === 'Talk') { say('Mara', `The tide clock reads mark ${state.tide}. The lamp wants mark ${TIDE.correct}.`); return; }
      turnTideClock();
      return;
    }
    if (id === 'lamp') {
      if (verb === 'Talk') { say('Mara', f.lampLit ? 'The lamp burns bright!' : 'The lamp room. Dark, until the wick, the oil and the tide agree.'); return; }
      // Use: an item in hand goes on the lamp first.
      if (state.selectedItem === 'wick' && !f.wickFitted) { fitWick(); return; }
      if (state.selectedItem === 'oil' && f.wickFitted && !f.oilPoured) { pourOilIntoLamp(); return; }
      if (state.selectedItem === 'oil' && !f.wickFitted) { fail('The wick is missing — oil has nothing to soak into.', 'Fit the wick first, then pour the oil.'); return; }
      if (state.selectedItem === 'wick' && f.wickFitted) { say('Mara', 'The wick is already fitted.'); return; }
      if (!f.wickFitted) { fail('The wick is dry — it needs oil first.', 'The wick is missing: open the shed and bring the wick and the oil.'); return; }
      if (!f.oilPoured) { fail('The wick is fitted but dry.', 'Pour the lamp oil into the lamp.'); return; }
      if (state.tide < TIDE.correct) { fail('The tide is not right yet.', `The clock says ${TIDE.correct - state.tide} mark${TIDE.correct - state.tide === 1 ? '' : 's'} to go — turn the tide clock.`); return; }
      lightLamp();
      return;
    }
    if (id === 'window' || id === 'board' || id === 'pier') {
      say('Mara', id === 'window' ? 'From the window, the bay lies bright and calm.' : id === 'board' ? 'The notice is clear: light the lamp before the tide turns.' : 'The pier creaks underfoot. The tower stands ahead.');
      return;
    }
  }

  function step(dt) {
    state.elapsed += dt;
    if (state.bubbleT > 0) state.bubbleT -= dt;
    const m = state.mara;
    if (m.walking) {
      const dx = m.targetX - m.x;
      const dy = m.targetY - m.y;
      const dist = Math.hypot(dx, dy);
      const stepLen = MARA.speed * dt;
      if (dist <= stepLen) {
        m.x = m.targetX; m.y = m.targetY; m.walking = false; m.bob = 0;
        if (state.pending) {
          const p = state.pending;
          state.pending = null;
          doAction(p.hotspot, p.verb);
        }
      } else {
        m.x += (dx / dist) * stepLen;
        m.y += (dy / dist) * stepLen;
        m.facing = dx >= 0 ? 1 : -1;
        m.bob += dt * 12;
      }
    }
    // Birds drift slowly; positions wrap — deterministic, driven by elapsed game time.
    for (const b of state.birds) { b.x += 6 * dt; if (b.x > 1300) b.x = -40; }
  }

  return {
    state, reset, step, walkToHotspot, walkToPoint, doAction,
    returnLureToBram, openShed, fitWick, pourOilIntoLamp, turnTideClock, lightLamp,
    say, refreshScore,
  };
}
