// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between title, play,
// paused and end screens.
// ?seed=N fixes the decorative scatter. ?shot=start|play|puzzle|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP, SEED_DEFAULT, VERBS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, hotspotAt } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, VERB_BAR, INV_SLOTS } from './render.js';
import { createCursor } from './cursor.js';
import { selectItem } from './inventory.js';
import { stageShot } from './shots.js';
import { playClick, playFail, playLight, playPickup, unlockAudio } from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : SEED_DEFAULT;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const cursorApi = createCursor();
const cursor = cursorApi.cursor;

window.__game = { state: world.state, world };
window.__tidekeeper = world.state;

function announce(message) {
  status.textContent = message;
}

function screenName() {
  if (world.state.screen === 'title') return SCREEN_TITLE;
  if (world.state.screen === 'end') return SCREEN_OVER;
  if (world.state.paused) return SCREEN_PAUSED;
  return SCREEN_PLAY;
}

function startGame() {
  world.reset();
  world.state.screen = 'play';
  announce('Playing. Click a hotspot to walk there. Light the lamp before the tide turns.');
}

function restartGame() {
  world.reset();
  world.state.screen = 'play';
  announce('Playing. Click a hotspot to walk there.');
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, cursor, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let hover = null;
  let lastFails = 0;
  let litAnnounced = false;

  function verbButtonAt(x, y) {
    if (y < VERB_BAR.y || y > VERB_BAR.y + VERB_BAR.h) return -1;
    for (let i = 0; i < VERBS.length; i += 1) {
      const bx = VERB_BAR.x + i * (VERB_BAR.w + VERB_BAR.gap);
      if (x >= bx && x <= bx + VERB_BAR.w) return i;
    }
    return -1;
  }

  function inventorySlotAt(x, y) {
    if (y < INV_SLOTS.y || y > INV_SLOTS.y + INV_SLOTS.h) return -1;
    for (let i = 0; i < 2; i += 1) {
      const bx = INV_SLOTS.x + i * (INV_SLOTS.w + INV_SLOTS.gap);
      if (x >= bx && x <= bx + INV_SLOTS.w) return i;
    }
    return -1;
  }

  const input = createInput(canvas, (cx, cy) => renderer.toLogical(cx, cy), {
    onMove(x, y) {
      cursorApi.setPosition(x, y);
      hover = world.state.screen === 'play' && !world.state.paused && y < 556 ? hotspotAt(x, y) : null;
      cursorApi.setHover(hover);
    },
    onLeave() { cursorApi.hide(); hover = null; cursorApi.setHover(null); },
    onVerb(verb) {
      world.state.verb = verb;
      cursorApi.setVerb(verb);
    },
    onCycleVerb() {
      world.state.verb = cursorApi.cycleVerb();
    },
    onDown(x, y) {
      unlockAudio();
      playClick();
      const s = world.state;
      if (s.screen === 'title') { startGame(); return; }
      if (s.screen === 'end') { restartGame(); return; }
      if (s.paused) return;
      const vb = verbButtonAt(x, y);
      if (vb >= 0) {
        s.verb = VERBS[vb];
        cursorApi.setVerb(s.verb);
        return;
      }
      const slot = inventorySlotAt(x, y);
      if (slot >= 0) {
        const id = slot === 0 ? 'oil' : 'wick';
        selectItem(s, id);
        return;
      }
      const hs = hotspotAt(x, y);
      if (hs) world.walkToHotspot(hs, s.verb);
      else if (y > 420 && y < 556) world.walkToPoint(x, y);
    },
  });

  function handleActions() {
    const actions = input.takeActions();
    const s = world.state;
    if (actions & ACTION_RESTART && s.screen !== 'title') { restartGame(); return; }
    if (actions & ACTION_CONFIRM) {
      if (s.screen === 'title') startGame();
      else if (s.screen === 'end') restartGame();
      return;
    }
    if (actions & ACTION_PAUSE && s.screen === 'play') {
      s.paused = !s.paused;
      announce(s.paused ? 'Paused.' : 'Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const s = world.state;
    handleActions();
    if (s.screen === 'play' && !s.paused) {
      world.step(STEP);
      if (s.fails > lastFails) { playFail(); lastFails = s.fails; }
      if (!s.flags.lampLit) litAnnounced = false;
      if (s.flags.lampLit && !litAnnounced) { playLight(); litAnnounced = true; }
      if (s.screen === 'end' && s.ending) announce(`${s.ending.name}. Score ${s.ending.score}. ${s.ending.cause}`);
    } else if (s.screen === 'title') {
      world.step(STEP);
    }
    renderer.draw(s, screenName(), cursor, hover);
  }

  announce('Tidekeeper. Click to begin. Light the lamp before the cargo ship comes tonight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
