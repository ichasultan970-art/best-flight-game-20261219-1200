// Langit Lentera — main.js
// Wires the game together: title screen with three sorties, the play
// loop, pause and restart, win and crash screens, and the ?shot=
// scenes the screenshots are taken from. The loop is fixed-step so a
// seeded run always plays the same way.

import { CONFIG, MISSIONS } from './config.js';
import { createWorld } from './world.js';
import { createPlane, stepFlight } from './flight.js';
import { render } from './render.js';
import { createInput, attachInput, readStick, pressed } from './input.js';
import { createAudio, ensureAudio, setEngine, playRing, playHit, playCrash, playWin, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
attachInput(input, canvas);
const audio = createAudio();

function fitCanvas() {
  const w = Math.min(window.innerWidth, 1600);
  const h = Math.min(window.innerHeight, Math.round((w * 480) / 1280));
  canvas.width = Math.max(640, w);
  canvas.height = Math.max(240, h);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const game = {
  screen: 'title', // title | play | over
  missionIndex: 0,
  world: null,
  plane: null,
  paused: false,
  lastTime: 0,
  accumulator: 0,
};

function startMission(index) {
  const mission = MISSIONS[index];
  game.missionIndex = index;
  game.world = createWorld(seed, mission);
  game.plane = createPlane(mission);
  game.screen = 'play';
  game.paused = false;
  ensureAudio(audio);
}

function restart() {
  startMission(game.missionIndex);
}

function toTitle() {
  game.screen = 'title';
  game.world = createWorld(seed, MISSIONS[game.missionIndex]);
  game.plane = createPlane(MISSIONS[game.missionIndex]);
}

// A staged screenshot scene: build the world, run the autopilot, then
// hold that one frame still.
if (shotName) {
  // The landing shot flies the 'Pendaratan Fajar' sortie, whose goal
  // is the far runway; the other shots fly 'Cincin Senja'.
  const mission = shotName === 'land' ? MISSIONS[2] : MISSIONS[0];
  game.world = createWorld(seed, mission);
  game.plane = createPlane(mission);
  const staged = stageShot(shotName, game.plane, game.world);
  game.screen = staged.screen;
  game.paused = true;
  render(ctx, game.world, game.plane, { paused: false, screen: game.screen });
  if (game.screen === 'title') drawTitle(ctx, game);
  if (game.plane.won || game.plane.crashed) drawOver(ctx, game);
} else {
  toTitle();
  requestAnimationFrame(frame);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(100, now - (game.lastTime || now));
  game.lastTime = now;
  if (game.screen === 'title') {
    if (pressed(input, 'Digit1')) startMission(0);
    if (pressed(input, 'Digit2')) startMission(1);
    if (pressed(input, 'Digit3')) startMission(2);
    if (pressed(input, 'Enter', 'Space')) startMission(game.missionIndex);
    if (pressed(input, 'ArrowUp', 'KeyW')) {
      game.missionIndex = (game.missionIndex + MISSIONS.length - 1) % MISSIONS.length;
      input.keys.delete('ArrowUp');
      input.keys.delete('KeyW');
    }
    if (pressed(input, 'ArrowDown', 'KeyS')) {
      game.missionIndex = (game.missionIndex + 1) % MISSIONS.length;
      input.keys.delete('ArrowDown');
      input.keys.delete('KeyS');
    }
    render(ctx, game.world, game.plane, { paused: false, screen: 'title' });
    drawTitle(ctx, game);
    return;
  }
  if (game.screen === 'over') {
    if (pressed(input, 'KeyR', 'Enter', 'Space')) restart();
    if (pressed(input, 'Escape')) toTitle();
    render(ctx, game.world, game.plane, { paused: false, screen: 'over' });
    drawOver(ctx, game);
    return;
  }
  // Play screen.
  if (pressed(input, 'KeyP')) {
    game.paused = !game.paused;
    input.keys.delete('KeyP');
  }
  if (pressed(input, 'KeyM')) {
    toggleMute(audio);
    input.keys.delete('KeyM');
  }
  if (pressed(input, 'KeyR')) {
    restart();
    input.keys.delete('KeyR');
  }
  if (!game.paused) {
    game.accumulator += dtMs / 1000;
    const step = 1 / 60;
    let n = 0;
    while (game.accumulator >= step && n < 5) {
      const events = stepFlight(game.plane, game.world, readStick(input), step);
      for (const ev of events) {
        if (ev.type === 'ring') playRing(audio);
        if (ev.type === 'hit') playHit(audio);
        if (ev.type === 'crash') playCrash(audio);
        if (ev.type === 'landed') playWin(audio);
      }
      if (game.plane.crashed || game.plane.won) {
        game.screen = 'over';
        break;
      }
      game.accumulator -= step;
      n++;
    }
    setEngine(audio, game.plane.throttle, game.plane.speed);
  }
  render(ctx, game.world, game.plane, { paused: game.paused, screen: 'play' });
}

function drawTitle(ctx, game) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const s = W / 1280;
  ctx.fillStyle = 'rgba(8,12,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = `bold ${Math.round(44 * s + 10)}px sans-serif`;
  ctx.fillText('LANGIT LENTERA', W / 2, H * 0.20);
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.round(16 * s + 4)}px sans-serif`;
  ctx.fillText('Terbang di atas lembah senja — lewati cincin emas, hindari balon dan menara batu,', W / 2, H * 0.20 + 30);
  ctx.fillText('lalu mendarat mulus di landasan. Tiga sortie, satu langit.', W / 2, H * 0.20 + 54);
  MISSIONS.forEach((m, i) => {
    const y = H * 0.40 + i * 62 * s + i * 14;
    const selected = i === game.missionIndex;
    ctx.fillStyle = selected ? 'rgba(255,211,77,0.92)' : 'rgba(10,16,32,0.7)';
    roundRect(ctx, W / 2 - 330 * s, y - 26, 660 * s, 52, 10);
    ctx.fill();
    ctx.fillStyle = selected ? '#1d2438' : '#ffffff';
    ctx.font = `bold ${Math.round(16 * s + 4)}px sans-serif`;
    ctx.fillText(`${i + 1}. ${m.name} — ${m.short}`, W / 2, y - 4);
    ctx.font = `${Math.round(12 * s + 3)}px sans-serif`;
    ctx.fillStyle = selected ? '#4a3410' : '#c8d4e8';
    ctx.fillText(m.goal, W / 2, y + 16);
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.round(13 * s + 3)}px sans-serif`;
  ctx.fillText('Pilih sortie: 1 / 2 / 3 atau ↑ ↓ lalu Enter —  ← → belok · ↑ ↓ naik/turun · Shift gas · Mouse ikut mengemudi', W / 2, H - 18);
  ctx.textAlign = 'left';
}

function drawOver(ctx, game) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const s = W / 1280;
  const plane = game.plane;
  ctx.fillStyle = 'rgba(8,12,24,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = plane.won ? '#ffd34d' : '#ff7a6a';
  ctx.font = `bold ${Math.round(36 * s + 8)}px sans-serif`;
  ctx.fillText(plane.won ? 'SORTIE SELESAI!' : 'PESAWAT JATUH', W / 2, H * 0.34);
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.round(16 * s + 4)}px sans-serif`;
  ctx.fillText(plane.message || (plane.won ? 'Mendarat mulus di landasan.' : 'Penerbangan berakhir.'), W / 2, H * 0.34 + 32);
  ctx.font = `${Math.round(15 * s + 4)}px sans-serif`;
  ctx.fillText(
    `Skor ${plane.score}  ·  Cincin ${plane.rings}/${game.world.mission.rings}  ·  Nyaris ${plane.nearMiss}  ·  Waktu ${Math.round(plane.time)} dtk  ·  Bahan bakar ${Math.round(plane.fuel)}%`,
    W / 2, H * 0.34 + 62,
  );
  ctx.fillText('R — terbang lagi      Esc — kembali ke menu', W / 2, H * 0.34 + 92);
  ctx.textAlign = 'left';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
