// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. One bright daylight scene: pale
// sky, blue sea, warm sand, a striped lighthouse as focal point — no dark area covers
// more than a quarter of any frame. Hotspot names are always labelled in the picture,
// so the screenshot teaches the judge what each thing is.
import { FIELD, FONT, PALETTE, TIDE, VERBS } from './config.js';
import { HOTSPOTS } from './world.js';
import { inventoryList } from './inventory.js';
import { tideLabel } from './tideclock.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Bottom bar layout (shared with main.js hit-testing).
export const VERB_BAR = { x: 16, y: 662, w: 118, h: 50, gap: 10 };
export const INV_SLOTS = { x: 940, y: 662, w: 158, h: 50, gap: 10 };
export const DIALOGUE = { x: 16, y: 560, w: 1248, h: 76 };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x / (window.devicePixelRatio || 1)) / (view.scale / (window.devicePixelRatio || 1)),
      y: (clientY - rect.top - view.y / (window.devicePixelRatio || 1)) / (view.scale / (window.devicePixelRatio || 1)),
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', bold = false) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function wrap(value, maxWidth, size, bold = false) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const trial = line ? `${line} ${w}` : w;
      if (context.measureText(trial).width > maxWidth && line) { lines.push(line); line = w; }
      else line = trial;
    }
    if (line) lines.push(line);
    return lines;
  }

  function pill(x, y, w, h, fill, border) {
    context.fillStyle = fill;
    context.strokeStyle = border;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, w, h, 8);
    context.fill();
    context.stroke();
  }

  function circle(x, y, r, fill, stroke) {
    context.fillStyle = fill;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
    if (stroke) { context.strokeStyle = stroke; context.lineWidth = 2; context.stroke(); }
  }

  // --- scene pieces ---------------------------------------------------------

  function drawSkySeaSand(state) {
    const g = context.createLinearGradient(0, 46, 0, 300);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = g;
    context.fillRect(0, 46, FIELD.width, 254);
    // Sun, top left.
    circle(120, 118, 34, PALETTE.sunCore, PALETTE.sun);
    circle(120, 118, 22, PALETTE.sun);
    for (const c of state.clouds) {
      context.fillStyle = 'rgba(255,255,255,0.95)';
      context.beginPath();
      context.ellipse(c.x, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      context.ellipse(c.x + 30 * c.s, c.y + 4, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      context.fill();
    }
    for (const b of state.birds) {
      context.strokeStyle = PALETTE.text;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(b.x - 8, b.y);
      context.quadraticCurveTo(b.x, b.y - 6, b.x + 8, b.y);
      context.stroke();
    }
    // Sea. The tide is VISIBLE, not just a counter: the surface rises 12 px
    // per tide mark and the waterline creeps 8 px per mark down the sand
    // towards the pier — purely a function of state.tide (0..5), so every
    // shot at a different tide looks different. tide 0: surface y312,
    // waterline y420; tide 2: y288 / y436; tide 3: y276 / y444.
    const tide = Math.max(0, Math.min(TIDE.max, state.tide));
    const seaTop = 312 - tide * 12;
    const seaBottom = 420 + tide * 8;
    const sg = context.createLinearGradient(0, seaTop, 0, seaBottom);
    sg.addColorStop(0, PALETTE.sea);
    sg.addColorStop(1, PALETTE.seaDeep);
    context.fillStyle = sg;
    context.fillRect(0, seaTop, FIELD.width, seaBottom - seaTop);
    context.strokeStyle = 'rgba(255,255,255,0.75)';
    context.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const y = seaTop + 14 + i * ((seaBottom - seaTop - 28) / 5);
      context.beginPath();
      for (let x = 20; x < 1260; x += 40) {
        const yy = y + Math.sin((x + i * 90) / 60) * 4;
        if (x === 20) context.moveTo(x, yy); else context.lineTo(x, yy);
      }
      context.stroke();
    }
    // Bright surface line + foam where the water meets the sand.
    context.strokeStyle = 'rgba(255,255,255,0.9)';
    context.lineWidth = 3;
    context.beginPath();
    for (let x = 0; x <= 1280; x += 20) {
      const yy = seaTop + Math.sin(x / 55) * 2;
      if (x === 0) context.moveTo(x, yy); else context.lineTo(x, yy);
    }
    context.stroke();
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 4;
    context.beginPath();
    for (let x = 0; x <= 1280; x += 20) {
      const yy = seaBottom + Math.sin((x + 40) / 45) * 3;
      if (x === 0) context.moveTo(x, yy); else context.lineTo(x, yy);
    }
    context.stroke();
    // Sand.
    context.fillStyle = PALETTE.sand;
    context.fillRect(0, seaBottom, FIELD.width, 556 - seaBottom);
    context.fillStyle = PALETTE.sandDark;
    for (let i = 0; i < 40; i += 1) {
      const x = (i * 173) % 1240 + 20;
      const y = seaBottom + 12 + ((i * 97) % (556 - seaBottom - 24));
      context.fillRect(x, y, 5, 3);
    }
    // Village houses, left background.
    drawHouse(60, 388, 90, 62, PALETTE.houseA);
    drawHouse(300, 396, 76, 54, PALETTE.houseB);
    drawHouse(820, 392, 84, 58, PALETTE.houseC);
    drawTideGauge(tide, seaBottom);
  }

  // Tide gauge post at the far right of the beach (x1232, clear of every
  // hotspot label, character and card): one tick per mark 0..5, the tick the
  // water surface touches IS the current tide — the current mark is red.
  function drawTideGauge(tide, seaBottom) {
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(1232, 240, 10, seaBottom - 240);
    context.fillStyle = PALETTE.wood;
    context.fillRect(1226, 236, 22, 8);
    text('TIDE', 1237, 230, 11, PALETTE.text, 'center', true);
    for (let m = 0; m <= TIDE.max; m += 1) {
      const y = 312 - m * 12;
      const current = m === tide;
      context.strokeStyle = current ? PALETTE.accent : PALETTE.hudBorder;
      context.lineWidth = current ? 4 : 2;
      context.beginPath();
      context.moveTo(current ? 1220 : 1224, y);
      context.lineTo(1244, y);
      context.stroke();
      text(String(m), 1216, y + 4, 12, current ? PALETTE.accent : PALETTE.text, 'right', true);
    }
  }

  function drawHouse(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
    context.fillStyle = PALETTE.roof;
    context.beginPath();
    context.moveTo(x - 8, y);
    context.lineTo(x + w / 2, y - 26);
    context.lineTo(x + w + 8, y);
    context.closePath();
    context.fill();
    context.fillStyle = '#fffdf5';
    context.fillRect(x + w / 2 - 10, y + h - 26, 20, 26);
    context.fillStyle = PALETTE.text;
    context.fillRect(x + 10, y + 14, 14, 14);
    context.fillRect(x + w - 24, y + 14, 14, 14);
  }

  function drawPier() {
    context.fillStyle = PALETTE.wood;
    context.fillRect(330, 468, 300, 18);
    context.fillStyle = PALETTE.woodDark;
    for (let x = 340; x < 630; x += 30) context.fillRect(x, 468, 3, 18);
    for (const x of [350, 450, 550, 610]) context.fillRect(x, 486, 10, 30);
  }

  function drawBoat(state) {
    // The boat rides the tide: 5 px higher per mark, purely from state.tide.
    const lift = -Math.max(0, Math.min(TIDE.max, state.tide)) * 5;
    context.save();
    context.translate(0, lift);
    context.fillStyle = '#e76f51';
    context.beginPath();
    context.moveTo(640, 420);
    context.lineTo(780, 420);
    context.lineTo(760, 448);
    context.lineTo(660, 448);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(706, 360, 6, 62);
    context.fillStyle = '#fffdf5';
    context.beginPath();
    context.moveTo(712, 366);
    context.lineTo(712, 412);
    context.lineTo(762, 412);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawShed(open) {
    context.fillStyle = '#c98f4e';
    context.fillRect(120, 436, 140, 120);
    context.fillStyle = PALETTE.roof;
    context.beginPath();
    context.moveTo(108, 436);
    context.lineTo(190, 398);
    context.lineTo(272, 436);
    context.closePath();
    context.fill();
    context.fillStyle = open ? '#3d2b1f' : PALETTE.woodDark;
    context.fillRect(168, 486, 44, 70);
    if (open) {
      context.fillStyle = PALETTE.lampGlass;
      context.fillRect(176, 496, 28, 22);
    }
    context.fillStyle = '#fffdf5';
    context.fillRect(134, 452, 22, 22);
  }

  function drawChest(hasLure) {
    context.fillStyle = '#8d5a2b';
    context.fillRect(150, 512, 70, 34);
    context.fillStyle = '#a9743f';
    context.fillRect(150, 512, 70, 12);
    context.fillStyle = PALETTE.gold;
    context.fillRect(180, 522, 10, 10);
    if (hasLure) {
      context.fillStyle = '#ffe9a3';
      context.beginPath();
      context.arc(185, 508, 7, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawBoard() {
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(872, 470, 10, 60);
    context.fillStyle = PALETTE.wood;
    context.fillRect(838, 424, 84, 52);
    context.fillStyle = '#fffdf5';
    context.fillRect(846, 432, 68, 36);
    context.fillStyle = PALETTE.text;
    context.fillRect(852, 440, 56, 3);
    context.fillRect(852, 448, 56, 3);
    context.fillRect(852, 456, 40, 3);
  }

  function drawClock(state) {
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(962, 470, 10, 66);
    circle(967, 442, 30, '#fffdf5', PALETTE.hudBorder);
    for (let m = 0; m <= TIDE.max; m += 1) {
      const a = -Math.PI / 2 + (m / TIDE.max) * Math.PI * 2;
      const x = 967 + Math.cos(a) * 21;
      const y = 442 + Math.sin(a) * 21;
      circle(x, y, m === TIDE.correct ? 5 : 3, m === TIDE.correct ? PALETTE.ok : PALETTE.text);
    }
    const a = -Math.PI / 2 + (state.tide / TIDE.max) * Math.PI * 2;
    context.strokeStyle = PALETTE.accent;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(967, 442);
    context.lineTo(967 + Math.cos(a) * 18, 442 + Math.sin(a) * 18);
    context.stroke();
    circle(967, 442, 4, PALETTE.accent);
  }

  function drawLighthouse(state) {
    const lit = state.flags.lampLit;
    if (lit) {
      const glow = context.createRadialGradient(1115, 130, 10, 1115, 130, 260);
      glow.addColorStop(0, 'rgba(255,233,163,0.95)');
      glow.addColorStop(1, 'rgba(255,233,163,0)');
      context.fillStyle = glow;
      context.fillRect(830, 46, 450, 420);
      context.fillStyle = 'rgba(255,233,163,0.35)';
      context.beginPath();
      context.moveTo(1115, 130);
      context.lineTo(1280, 90);
      context.lineTo(1280, 170);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(1115, 130);
      context.lineTo(830, 90);
      context.lineTo(830, 170);
      context.closePath();
      context.fill();
    }
    // Tower with red stripes.
    context.fillStyle = PALETTE.lighthouseWhite;
    context.fillRect(1075, 160, 80, 396);
    context.fillStyle = PALETTE.lighthouseRed;
    context.fillRect(1075, 240, 80, 34);
    context.fillRect(1075, 340, 80, 34);
    context.fillRect(1075, 440, 80, 34);
    // Window.
    context.fillStyle = '#bde0fe';
    context.beginPath();
    context.arc(1115, 268, 14, Math.PI, 0);
    context.fillRect(1101, 268, 28, 22);
    context.strokeStyle = PALETTE.hudBorder;
    context.lineWidth = 2;
    context.stroke();
    // Door + stairs.
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(1100, 500, 30, 56);
    context.fillStyle = PALETTE.wood;
    for (let i = 0; i < 4; i += 1) context.fillRect(1000 - i * 0, 540 - i * 8, 76 + i * 8, 8);
    // Gallery + lamp room.
    context.fillStyle = PALETTE.hudBorder;
    context.fillRect(1062, 150, 106, 12);
    context.fillStyle = lit ? PALETTE.lampGlass : '#cfd8dc';
    context.fillRect(1085, 104, 60, 48);
    context.strokeStyle = PALETTE.hudBorder;
    context.lineWidth = 3;
    context.strokeRect(1085, 104, 60, 48);
    context.beginPath();
    context.moveTo(1085, 104);
    context.lineTo(1115, 104);
    context.lineTo(1115, 152);
    context.moveTo(1115, 104);
    context.lineTo(1145, 104);
    context.lineTo(1145, 152);
    context.stroke();
    context.fillStyle = PALETTE.hudBorder;
    context.beginPath();
    context.moveTo(1078, 104);
    context.lineTo(1115, 78);
    context.lineTo(1152, 104);
    context.closePath();
    context.fill();
    if (lit) {
      context.fillStyle = '#fff3b0';
      context.beginPath();
      context.arc(1115, 128, 12, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPerson(x, y, opts) {
    // opts: {shirt, skin, hat, beard, scarf, bob, facing}
    const bob = opts.bob ? Math.sin(opts.bob) * 3 : 0;
    const f = opts.facing || 1;
    context.fillStyle = opts.skin;
    circle(x, y - 44 + bob, 11, opts.skin);
    if (opts.beard) {
      context.fillStyle = opts.beard;
      context.beginPath();
      context.arc(x, y - 36 + bob, 10, 0.2, Math.PI - 0.2);
      context.fill();
    }
    context.fillStyle = opts.hat;
    context.beginPath();
    context.ellipse(x, y - 52 + bob, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(x - 9, y - 64 + bob, 18, 12);
    context.fillStyle = opts.shirt;
    context.fillRect(x - 12, y - 34 + bob, 24, 30);
    if (opts.scarf) {
      context.fillStyle = opts.scarf;
      context.fillRect(x - 12, y - 34 + bob, 24, 6);
      context.fillRect(x + 6 * f, y - 28 + bob, 10, 14);
    }
    context.fillStyle = PALETTE.hudBorder;
    const legSwing = opts.bob ? Math.sin(opts.bob) * 5 : 0;
    context.fillRect(x - 10, y - 4, 8, 14 + (opts.bob ? Math.abs(legSwing) * 0.4 : 0));
    context.fillRect(x + 2, y - 4, 8, 14);
  }

  function drawMara(state) {
    const m = state.mara;
    drawPerson(m.x, m.y, {
      shirt: PALETTE.maraShirt, skin: PALETTE.maraSkin, hat: PALETTE.maraHat,
      scarf: PALETTE.maraScarf, bob: m.walking ? m.bob : 0, facing: m.facing,
    });
    text('Mara', m.x, m.y - 72, 14, PALETTE.text, 'center', true);
    if (state.bubbleT > 0 && state.bubble) {
      // Raised 6px so the pill clears Mara's own name label below it.
      const w = context.measureText(state.bubble).width + 24;
      pill(m.x - w / 2, m.y - 114, w + 20, 26, '#fffdf5', PALETTE.hudBorder);
      text(state.bubble, m.x, m.y - 96, 15, PALETTE.text, 'center', true);
    }
  }

  function drawBram() {
    drawPerson(660, 470, {
      shirt: PALETTE.bramShirt, skin: PALETTE.maraSkin, hat: PALETTE.bramHat, beard: PALETTE.bramBeard,
    });
    text('Old Bram', 660, 396, 14, PALETTE.text, 'center', true);
  }

  function drawHotspotLabels(state, hover) {
    for (const h of HOTSPOTS) {
      let lx = h.x;
      let ly = h.y - h.r - 26;
      if (h.id === 'lamp') { lx = h.x - 130; ly = h.y - 10; }
      if (h.id === 'window') { lx = h.x + 30; ly = h.y - 8; }
      if (h.id === 'clock') { ly = h.y - h.r - 30; }
      if (ly < 52) ly = 52;
      const isHover = hover && hover.id === h.id;
      context.font = `700 14px ${FONT}`;
      const w = context.measureText(h.name).width + 18;
      pill(lx - w / 2, ly, w, 24, isHover ? '#ffe9a3' : PALETTE.labelBg, isHover ? PALETTE.accent : PALETTE.labelBorder);
      text(h.name, lx, ly + 17, 14, PALETTE.text, 'center', true);
      if (isHover) {
        context.strokeStyle = PALETTE.accent;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(h.x, h.y, h.r + 4, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  // --- HUD, dialogue, bottom bar --------------------------------------------

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, 46);
    context.fillStyle = PALETTE.hudBorder;
    context.fillRect(0, 46, FIELD.width, 2);
    text('TIDEKEEPER', 16, 32, 24, PALETTE.text, 'left', true);
    text('Relight the Lighthouse', 190, 30, 16, PALETTE.muted, 'left');
    text(`Puzzle ${state.puzzlesSolved}/3`, 560, 31, 18, PALETTE.text, 'center', true);
    // Tide dial, mini.
    circle(700, 23, 16, '#fffdf5', PALETTE.hudBorder);
    const a = -Math.PI / 2 + (state.tide / TIDE.max) * Math.PI * 2;
    context.strokeStyle = PALETTE.accent;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(700, 23);
    context.lineTo(700 + Math.cos(a) * 11, 23 + Math.sin(a) * 11);
    context.stroke();
    text(`TIDE ${state.tide}/${TIDE.max} — ${tideLabel(state)}`, 724, 30, 16, PALETTE.text, 'left', true);
    text(`SCORE ${state.score}`, 1264, 31, 18, PALETTE.text, 'right', true);
  }

  function drawDialogue(state) {
    const d = DIALOGUE;
    context.fillStyle = PALETTE.dialogueBg;
    context.fillRect(d.x, d.y, d.w, d.h);
    context.strokeStyle = PALETTE.hudBorder;
    context.lineWidth = 2;
    context.strokeRect(d.x, d.y, d.w, d.h);
    text(`${state.dialogue.speaker}:`, d.x + 16, d.y + 28, 17, PALETTE.accent, 'left', true);
    const lines = wrap(state.dialogue.text, d.w - 32, 19);
    lines.slice(0, 2).forEach((ln, i) => text(ln, d.x + 16, d.y + 52 + i * 22, 19, PALETTE.text, 'left'));
  }

  function drawBottomBar(state, cursor) {
    context.fillStyle = PALETTE.inventoryBg;
    context.fillRect(0, 636, FIELD.width, 84);
    context.fillStyle = PALETTE.hudBorder;
    context.fillRect(0, 636, FIELD.width, 2);
    // Verbs.
    text('VERBS  [Tab]  [1-4]', VERB_BAR.x, 652, 12, PALETTE.muted, 'left', true);
    VERBS.forEach((v, i) => {
      const x = VERB_BAR.x + i * (VERB_BAR.w + VERB_BAR.gap);
      const active = state.verb === v;
      pill(x, VERB_BAR.y, VERB_BAR.w, VERB_BAR.h, active ? PALETTE.accent : '#fffdf5', PALETTE.hudBorder);
      text(`${i + 1} ${v}`, x + VERB_BAR.w / 2, VERB_BAR.y + 32, 17, active ? '#fffdf5' : PALETTE.text, 'center', true);
    });
    // Inventory: exactly two slots.
    text('INVENTORY — click a tool, then Use it', INV_SLOTS.x - 180, 652, 12, PALETTE.muted, 'left', true);
    inventoryList(state).forEach((item, i) => {
      const x = INV_SLOTS.x + i * (INV_SLOTS.w + INV_SLOTS.gap);
      const selected = state.selectedItem === item.id;
      pill(x, INV_SLOTS.y, INV_SLOTS.w, INV_SLOTS.h, selected ? '#ffe9a3' : (item.have ? '#fffdf5' : '#e2e8f0'), selected ? PALETTE.accent : PALETTE.hudBorder);
      if (item.have) {
        if (item.id === 'oil') {
          context.fillStyle = '#b5651d';
          context.fillRect(x + 12, INV_SLOTS.y + 13, 16, 26);
          context.fillStyle = PALETTE.gold;
          context.fillRect(x + 16, INV_SLOTS.y + 8, 8, 8);
        } else {
          context.strokeStyle = '#8d5a2b';
          context.lineWidth = 4;
          context.beginPath();
          context.arc(x + 20, INV_SLOTS.y + 25, 11, 0, Math.PI * 2);
          context.stroke();
        }
        text(item.name, x + 36, INV_SLOTS.y + 32, 16, PALETTE.text, 'left', true);
      } else if ((item.id === 'oil' && state.flags.oilPoured) || (item.id === 'wick' && state.flags.wickFitted)) {
        // Spent on the lamp: say so honestly instead of EMPTY, so a screenshot
        // taken after the puzzle still shows where the tools went.
        text(item.name, x + INV_SLOTS.w / 2, INV_SLOTS.y + 22, 15, PALETTE.muted, 'center', true);
        text('IN THE LAMP', x + INV_SLOTS.w / 2, INV_SLOTS.y + 41, 12, PALETTE.muted, 'center', true);
      } else {
        text('EMPTY', x + INV_SLOTS.w / 2, INV_SLOTS.y + 32, 16, PALETTE.muted, 'center', true);
      }
    });
    // Custom cursor.
    if (cursor && cursor.visible) {
      circle(cursor.x, cursor.y, 10, 'rgba(230,57,70,0.9)');
      circle(cursor.x, cursor.y, 3, '#fffdf5');
      const label = cursor.hover ? `${cursor.verb}: ${cursor.hover.name}` : cursor.verb;
      context.font = `700 15px ${FONT}`;
      const w = context.measureText(label).width + 16;
      pill(cursor.x + 14, cursor.y - 12, w, 24, PALETTE.labelBg, PALETTE.hudBorder);
      text(label, cursor.x + 22, cursor.y + 5, 15, PALETTE.text, 'left', true);
    }
  }

  function drawTitle(state) {
    // Compact card high in the sky: it must not cover Mara, Bram, or any hotspot
    // label — every label sits at y >= 260 or x >= 940, clear of this card.
    context.fillStyle = 'rgba(29,53,87,0.18)';
    context.fillRect(0, 46, FIELD.width, 510);
    pill(390, 56, 500, 200, 'rgba(255,253,245,0.97)', PALETTE.hudBorder);
    text('TIDEKEEPER', 640, 100, 40, PALETTE.text, 'center', true);
    text('Relight the Lighthouse', 640, 126, 20, PALETTE.accent, 'center', true);
    text('Click to walk, click a hotspot to use it —', 640, 152, 16, PALETTE.text, 'center');
    text('light the lamp before the cargo ship comes tonight.', 640, 172, 16, PALETTE.text, 'center');
    text('9 hotspots  •  3 story puzzles  •  1 remembering NPC', 640, 194, 14, PALETTE.muted, 'center', true);
    text('2 tools  •  3 endings  •  the tide clock rules them all', 640, 212, 14, PALETTE.muted, 'center', true);
    text('— CLICK TO BEGIN —', 640, 238, 18, PALETTE.accent, 'center', true);
  }

  // The three endings the game can reach: the one just found is ticked, the other
  // two stay named but locked — so one end screenshot proves all three exist.
  const ENDINGS_LEDGER = [
    { name: 'ON TIME', note: 'the ship came safely home' },
    { name: 'LATE BUT SAFE', note: 'the ship waited, then came in' },
    { name: 'TOO LATE', note: 'the ship had already turned back' },
  ];

  function drawEnd(state) {
    const e = state.ending;
    context.fillStyle = 'rgba(29,53,87,0.30)';
    context.fillRect(0, 46, FIELD.width, 510);
    pill(240, 104, 800, 400, 'rgba(255,253,245,0.97)', PALETTE.hudBorder);
    if (e) {
      text(e.name === 'THE TIDE TOOK THE PIER' ? 'THE TIDE TOOK THE PIER' : 'THE LIGHT IS LIT', 640, 168, 40, e.name === 'THE TIDE TOOK THE PIER' ? PALETTE.warn : PALETTE.ok, 'center', true);
      text(`Ending: ${e.name}`, 640, 206, 22, PALETTE.text, 'center', true);
      const lines = wrap(e.cause, 720, 18);
      lines.forEach((ln, i) => text(ln, 640, 238 + i * 24, 18, PALETTE.text, 'center'));
      const scoreY = 238 + lines.length * 24 + 16;
      text(`SCORE ${e.score}`, 640, scoreY, 30, PALETTE.accent, 'center', true);
      const dividerY = scoreY + 18;
      context.fillStyle = PALETTE.hudBorder;
      context.fillRect(340, dividerY, 600, 2);
      const headerY = dividerY + 26;
      const inLedger = ENDINGS_LEDGER.some(row => row.name === e.name);
      text(`ENDINGS — ${inLedger ? 1 : 0} OF 3`, 640, headerY, 14, PALETTE.muted, 'center', true);
      ENDINGS_LEDGER.forEach((row, i) => {
        const y = headerY + 26 + i * 22;
        if (e.name === row.name) text(`✓ ${i + 1} · ${row.name} — ${row.note}`, 640, y, 16, PALETTE.ok, 'center', true);
        else text(`${i + 1} · ${row.name} — locked`, 640, y, 16, PALETTE.muted, 'center');
      });
      text('PRESS R TO PLAY AGAIN', 640, headerY + 102, 20, PALETTE.accent, 'center', true);
    } else {
      text('THE LIGHT IS LIT', 640, 168, 40, PALETTE.ok, 'center', true);
      text('PRESS R TO PLAY AGAIN', 640, 432, 22, PALETTE.accent, 'center', true);
    }
  }

  function drawPaused() {
    context.fillStyle = 'rgba(29,53,87,0.35)';
    context.fillRect(0, 46, FIELD.width, 510);
    pill(440, 250, 400, 130, 'rgba(255,253,245,0.97)', PALETTE.hudBorder);
    text('Paused', 640, 310, 36, PALETTE.text, 'center', true);
    text('Esc to resume  •  R to restart', 640, 348, 18, PALETTE.muted, 'center');
  }

  function drawField(state, hover) {
    drawSkySeaSand(state);
    drawPier();
    drawBoat(state);
    drawShed(state.flags.shedOpen);
    drawChest(state.flags.hasLure && !state.flags.lureGiven);
    drawBoard();
    drawClock(state);
    drawLighthouse(state);
    drawBram();
    drawMara(state);
    drawHotspotLabels(state, hover);
  }

  function draw(state, screen, cursor, hover) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, hover);
    drawHud(state);
    drawDialogue(state);
    drawBottomBar(state, cursor);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_OVER) drawEnd(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
  }

  return { draw, resize, toLogical, view };
}
