// TIDEKEEPER — Relight the Lighthouse. All tuning numbers and colours in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size. Bright daylight beach scene by design:
// no dark area may cover more than 25% of any screenshot (measured with a pixel probe).

export const FIELD = { width: 1280, height: 720, groundY: 556, seaTop: 300, sandTop: 420 };

export const STEP = 1 / 60;
export const SEED_DEFAULT = 1;

export const MARA = { speed: 260, height: 58, width: 30 };

/** Tide clock: marks 0..5. The lamp lights only on mark 3; mark 5 floods the pier. */
export const TIDE = { correct: 3, flood: 5, max: 5 };

export const PALETTE = {
  skyTop: '#8ec9ee', skyBottom: '#d9eefb', sun: '#ffd94d', sunCore: '#fff3b0',
  sea: '#4fb3d9', seaDeep: '#2f8fb8', sand: '#f2d8a0', sandDark: '#e0bd7d',
  grass: '#7ec850', wood: '#a9743f', woodDark: '#7d5230',
  lighthouseWhite: '#fdf6ec', lighthouseRed: '#d94f3d', lampGlass: '#ffe9a3',
  roof: '#c65b4e', houseA: '#ffd166', houseB: '#8ecae6', houseC: '#ffb4a2',
  maraShirt: '#2a9d8f', maraScarf: '#e63946', maraSkin: '#f2c29b', maraHat: '#264653',
  bramShirt: '#4361ee', bramBeard: '#e8e0d0', bramHat: '#e9c46a',
  hud: '#fffdf5', hudBorder: '#264653', text: '#1d3557', muted: '#457b9d',
  accent: '#e63946', gold: '#f4a261', ok: '#2a9d8f', warn: '#e76f51',
  labelBg: 'rgba(255,253,245,0.92)', labelBorder: '#264653',
  dialogueBg: '#fffdf5', inventoryBg: '#eaf6fb',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const VERBS = ['Walk', 'Look', 'Talk', 'Use'];
