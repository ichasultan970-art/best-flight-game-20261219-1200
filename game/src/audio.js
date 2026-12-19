// Langit Lentera — audio.js
// Synthesised sound only: an engine hum that follows the throttle, a
// chime when a ring is passed, a thud on impact, a fanfare on landing.
// No sound files, no network requests. Silent until the player opts in.

export function createAudio() {
  return { ctx: null, engine: null, engineGain: null, muted: false, started: false };
}

export function ensureAudio(audio) {
  if (audio.started) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    const osc = audio.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0.0;
    osc.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    osc.start();
    audio.engine = osc;
    audio.engineFilter = filter;
    audio.started = true;
  } catch {
    // No audio device: the game plays silent.
  }
}

export function setEngine(audio, throttle, speed) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime;
  audio.engine.frequency.setTargetAtTime(48 + throttle * 55 + speed * 0.25, t, 0.1);
  audio.engineFilter.frequency.setTargetAtTime(280 + throttle * 500, t, 0.1);
  audio.engineGain.gain.setTargetAtTime(0.035 + throttle * 0.05, t, 0.1);
}

function blip(audio, freq, dur, type, vol, when = 0) {
  if (!audio.started || audio.muted) return;
  const t = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playRing(audio) {
  blip(audio, 880, 0.18, 'sine', 0.16);
  blip(audio, 1318, 0.3, 'sine', 0.14, 0.09);
}

export function playHit(audio) {
  blip(audio, 90, 0.35, 'square', 0.2);
  blip(audio, 55, 0.4, 'sawtooth', 0.16, 0.05);
}

export function playCrash(audio) {
  blip(audio, 70, 0.8, 'sawtooth', 0.25);
  blip(audio, 45, 1.0, 'square', 0.2, 0.1);
}

export function playWin(audio) {
  [523, 659, 784, 1046].forEach((f, i) => blip(audio, f, 0.35, 'triangle', 0.16, i * 0.12));
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.engineGain) audio.engineGain.gain.value = audio.muted ? 0 : 0.05;
  return audio.muted;
}
