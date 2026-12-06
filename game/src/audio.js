// Tiny WebAudio synth: waves, footsteps, clicks and the lamp's chime. No audio files,
// no network; everything is generated. Silent until the first user gesture creates
// the context, and every call is guarded so a missing AudioContext never breaks play.
let ctx = null;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch { return null; }
}

function tone(freq, dur, type, vol, when = 0) {
  const ac = audio();
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ac.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(ac.currentTime + when); o.stop(ac.currentTime + when + dur);
  } catch { /* sound is garnish, never a blocker */ }
}

export function unlockAudio() { audio(); }
export function playClick() { tone(660, 0.07, 'sine', 0.08); }
export function playStep() { tone(180, 0.05, 'triangle', 0.05); }
export function playPickup() { tone(880, 0.1, 'sine', 0.1); tone(1320, 0.12, 'sine', 0.08, 0.08); }
export function playFail() { tone(220, 0.18, 'sawtooth', 0.06); }
export function playLight() { tone(523, 0.25, 'sine', 0.12); tone(659, 0.25, 'sine', 0.12, 0.12); tone(784, 0.4, 'sine', 0.12, 0.24); }
