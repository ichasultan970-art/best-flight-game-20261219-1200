// Langit Lentera — render.js
// Everything the eye sees: sky, sun and clouds, the valley floor in
// perspective, the gold rings, the balloons and spires, the aircraft
// in chase view, and the lit instruments of the HUD. All drawing is
// procedural canvas work; the game ships no image or font files.

import { CONFIG, RUNWAY, FAR_RUNWAY } from './config.js';
import { groundHeightAt, riverCenterX, nextRing, onRunway } from './world.js';

// Camera basis from the plane: forward along its heading and pitch,
// right and up from that, with a little of the plane's own bank so
// the horizon tilts when the pilot banks.
function cameraBasis(plane) {
  const h = plane.heading;
  const p = plane.pitch * 0.6;
  const fwd = { x: Math.sin(h) * Math.cos(p), y: Math.sin(p), z: Math.cos(h) * Math.cos(p) };
  const right = { x: Math.cos(h), y: 0, z: -Math.sin(h) };
  const up = {
    x: -Math.sin(h) * Math.sin(p),
    y: Math.cos(p),
    z: -Math.cos(h) * Math.sin(p),
  };
  // Roll the up/right pair around forward by the plane's bank.
  const roll = plane.roll * 0.55;
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const r2 = {
    x: right.x * c + up.x * s,
    y: right.y * c + up.y * s,
    z: right.z * c + up.z * s,
  };
  const u2 = {
    x: up.x * c - right.x * s,
    y: up.y * c - right.y * s,
    z: up.z * c - right.z * s,
  };
  return { fwd, right: r2, up: u2 };
}

function project(cam, basis, f, cx, cy, p) {
  const dx = p.x - cam.x;
  const dy = p.y - cam.y;
  const dz = p.z - cam.z;
  const z = dx * basis.fwd.x + dy * basis.fwd.y + dz * basis.fwd.z;
  if (z < 2) return null;
  const x = dx * basis.right.x + dy * basis.right.y + dz * basis.right.z;
  const y = dx * basis.up.x + dy * basis.up.y + dz * basis.up.z;
  const scale = f / z;
  return { sx: cx + x * scale, sy: cy - y * scale, z, scale };
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function shade(base, light) {
  const [r, g, b] = base;
  const f = Math.max(0.35, Math.min(1.25, light));
  return `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`;
}

// Terrain colour: meadow green by height, sand by the river, grey
// tarmac on the runways, pale rock high up.
function terrainColour(world, x, z, h) {
  if (onRunway(x, z, RUNWAY) || onRunway(x, z, FAR_RUNWAY)) return [96, 96, 104];
  const river = Math.abs(x - riverCenterX(world, z));
  if (river < 14) return [64, 140, 190];
  if (river < 26) return [214, 196, 150];
  if (h > 55) return [150, 138, 122];
  const t = Math.max(0, Math.min(1, (h + 4) / 60));
  return [lerp(96, 58, t), lerp(168, 118, t), lerp(84, 66, t)];
}

export function render(ctx, world, plane, ui) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const cx = W / 2;
  const horizon = H * 0.42 - plane.pitch * 160;
  const f = CONFIG.focal * (W / CONFIG.viewWidth);

  drawSky(ctx, W, H, horizon, plane);
  drawClouds(ctx, world, plane, f, cx, horizon);

  // Chase camera: behind and above the plane, looking ahead.
  const h = plane.heading;
  const cam = {
    x: plane.x - Math.sin(h) * CONFIG.cameraBack,
    y: plane.y + CONFIG.cameraUp,
    z: plane.z - Math.cos(h) * CONFIG.cameraBack,
  };
  const basis = cameraBasis(plane);
  const look = {
    x: plane.x + Math.sin(h) * CONFIG.cameraLookAhead,
    y: plane.y + 2,
    z: plane.z + Math.cos(h) * CONFIG.cameraLookAhead,
  };
  // Re-aim the basis at the look point so the plane sits low-centre.
  const aim = norm({ x: look.x - cam.x, y: look.y - cam.y, z: look.z - cam.z });
  basis.fwd = aim;
  basis.right = norm(cross(aim, { x: 0, y: 1, z: 0 }));
  basis.up = cross(basis.right, aim);
  const roll = plane.roll * 0.5;
  const c = Math.cos(roll);
  const s = Math.sin(roll);
  const r2 = {
    x: basis.right.x * c + basis.up.x * s,
    y: basis.right.y * c + basis.up.y * s,
    z: basis.right.z * c + basis.up.z * s,
  };
  const u2 = {
    x: basis.up.x * c - basis.right.x * s,
    y: basis.up.y * c - basis.right.y * s,
    z: basis.up.z * c - basis.right.z * s,
  };
  basis.right = r2;
  basis.up = u2;

  drawTerrain(ctx, world, cam, basis, f, cx, horizon, H);
  drawRings(ctx, world, cam, basis, f, cx, horizon);
  drawObstacles(ctx, world, cam, basis, f, cx, horizon, plane.time);
  drawAircraft(ctx, W, H, plane);
  drawHud(ctx, world, plane, ui, W, H);
}

function norm(v) {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function drawSky(ctx, W, H, horizon, plane) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1d3a6e');
  g.addColorStop(0.35, '#5f8fd0');
  g.addColorStop(0.55, '#f2b879');
  g.addColorStop(0.62, '#e8906a');
  g.addColorStop(1, '#3d2b33');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Low sun, the "senja" of the game's name.
  const sunX = W * 0.72;
  const sunY = horizon - 26;
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
  sg.addColorStop(0, 'rgba(255,236,180,0.95)');
  sg.addColorStop(0.35, 'rgba(255,190,110,0.55)');
  sg.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sunX - 100, sunY - 100, 200, 200);
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();
  // A few early stars above.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 14; i++) {
    const sx = (i * 173 + 41) % W;
    const sy = (i * 97 + 13) % Math.max(40, horizon - 90);
    ctx.fillRect(sx, sy, 2, 2);
  }
}

function drawClouds(ctx, world, plane, f, cx, horizon) {
  ctx.fillStyle = 'rgba(255,244,228,0.85)';
  for (const cl of world.clouds) {
    const dx = cl.x - plane.x;
    const dz = cl.z - plane.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1200) continue;
    // Clouds sit high; place them by angle, not full projection.
    const ang = Math.atan2(dx, dz) - plane.heading;
    let a = ang;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    if (Math.abs(a) > 1.1) continue;
    const sx = cx + (a / 1.1) * (ctx.canvas.width / 2);
    const sy = horizon - 60 - (cl.y - plane.y) * 0.35 - dist * 0.02;
    const s = Math.max(8, cl.s * (1 - dist / 1400));
    ctx.beginPath();
    ctx.ellipse(sx, sy, s, s * 0.32, 0, 0, Math.PI * 2);
    ctx.ellipse(sx + s * 0.5, sy + 4, s * 0.6, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTerrain(ctx, world, cam, basis, f, cx, horizon, H) {
  const step = CONFIG.terrainStep;
  const zStart = Math.max(-160, Math.floor((cam.z - 40) / step) * step);
  const zEnd = cam.z + CONFIG.viewDistance;
  // Rows far to near; inside a row, draw a strip of quads.
  for (let z = zEnd; z >= zStart; z -= step) {
    const z2 = z + step;
    for (let x = -CONFIG.worldHalf; x < CONFIG.worldHalf; x += step) {
      const x2 = x + step;
      const h00 = groundHeightAt(world, x, z);
      const h10 = groundHeightAt(world, x2, z);
      const h01 = groundHeightAt(world, x, z2);
      const h11 = groundHeightAt(world, x2, z2);
      const p00 = project(cam, basis, f, cx, horizon, { x, y: h00, z });
      const p10 = project(cam, basis, f, cx, horizon, { x: x2, y: h10, z });
      const p01 = project(cam, basis, f, cx, horizon, { x, y: h01, z: z2 });
      const p11 = project(cam, basis, f, cx, horizon, { x: x2, y: h11, z: z2 });
      if (!p00 || !p10 || !p01 || !p11) continue;
      const midH = (h00 + h10 + h01 + h11) / 4;
      const light = 0.75 + Math.min(0.45, Math.max(0, (h11 - h00) / step) * 4 + 0.15);
      ctx.fillStyle = shade(terrainColour(world, x + step / 2, z + step / 2, midH), light);
      ctx.beginPath();
      ctx.moveTo(p00.sx, p00.sy);
      ctx.lineTo(p10.sx, p10.sy);
      ctx.lineTo(p11.sx, p11.sy);
      ctx.lineTo(p01.sx, p01.sy);
      ctx.closePath();
      ctx.fill();
    }
    // Runway centre line, drawn on the strip the runway crosses.
    for (const r of [RUNWAY, FAR_RUNWAY]) {
      if (z >= r.zStart - step && z <= r.zEnd) {
        const a = project(cam, basis, f, cx, horizon, { x: r.x, y: 0.4, z: Math.max(z, r.zStart) });
        const b = project(cam, basis, f, cx, horizon, { x: r.x, y: 0.4, z: Math.min(z2, r.zEnd) });
        if (a && b) {
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = Math.max(1, 3 * a.scale / 40);
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
        }
      }
    }
  }
  // Ground haze where the terrain meets the sky.
  const hg = ctx.createLinearGradient(0, horizon - 30, 0, horizon + 40);
  hg.addColorStop(0, 'rgba(242,184,121,0)');
  hg.addColorStop(1, 'rgba(242,184,121,0.25)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, horizon - 30, ctx.canvas.width, 70);
}

function drawRings(ctx, world, cam, basis, f, cx, horizon) {
  const sorted = [...world.rings].sort((a, b) => {
    const da = Math.hypot(a.x - cam.x, a.z - cam.z);
    const db = Math.hypot(b.x - cam.x, b.z - cam.z);
    return db - da;
  });
  const target = nextRing(world);
  for (const ring of sorted) {
    const p = project(cam, basis, f, cx, horizon, ring);
    if (!p) continue;
    const r = CONFIG.ringRadius * p.scale;
    if (r < 2 || r > 900) continue;
    const isTarget = ring === target;
    ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.strokeStyle = ring.passed ? 'rgba(120,220,140,0.9)' : isTarget ? '#ffd34d' : 'rgba(255,211,77,0.55)';
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    if (isTarget) {
      ctx.fillStyle = '#fff2c0';
      ctx.font = `bold ${Math.max(11, Math.min(20, r * 0.5))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`CINCIN ${ring.index + 1}`, p.sx, p.sy - r - 8);
    }
  }
}

function drawObstacles(ctx, world, cam, basis, f, cx, horizon, time) {
  for (const b of world.balloons) {
    const bobY = b.y + Math.sin(time * 0.7 + b.bob) * 3;
    const p = project(cam, basis, f, cx, horizon, { x: b.x, y: bobY, z: b.z });
    if (!p) continue;
    const r = b.r * p.scale;
    if (r < 2 || r > 400) continue;
    ctx.fillStyle = `hsl(${b.hue},70%,55%)`;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.sx - r * 0.3, p.sy - r * 0.35, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,20,0.8)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(p.sx - r * 0.5, p.sy + r * 0.8);
    ctx.lineTo(p.sx, p.sy + r * 1.5);
    ctx.lineTo(p.sx + r * 0.5, p.sy + r * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(p.sx - r * 0.28, p.sy + r * 1.4, r * 0.56, r * 0.5);
  }
  for (const s of world.spires) {
    const base = project(cam, basis, f, cx, horizon, { x: s.x, y: s.base, z: s.z });
    const top = project(cam, basis, f, cx, horizon, { x: s.x, y: s.top, z: s.z });
    if (!base || !top) continue;
    const w = s.r * base.scale;
    if (w < 1) continue;
    ctx.fillStyle = '#8d7d6b';
    ctx.beginPath();
    ctx.moveTo(base.sx - w, base.sy);
    ctx.lineTo(top.sx, top.sy);
    ctx.lineTo(base.sx + w, base.sy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.moveTo(top.sx - w * 0.25, top.sy + (base.sy - top.sy) * 0.18);
    ctx.lineTo(top.sx, top.sy);
    ctx.lineTo(top.sx + w * 0.25, top.sy + (base.sy - top.sy) * 0.18);
    ctx.closePath();
    ctx.fill();
  }
}

// The aircraft, drawn in the chase view: fuselage from behind, wings
// banked with the stick, a lit cockpit and blinking nav lights.
function drawAircraft(ctx, W, H, plane) {
  const cx = W / 2;
  const cy = H * 0.62;
  const s = (W / 1280) * 1.15;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.55);
  ctx.scale(s, s);
  // Wings, wider chord so they read as wings from behind.
  ctx.fillStyle = '#c94f2e';
  ctx.beginPath();
  ctx.moveTo(-14, -4);
  ctx.lineTo(-150, 16);
  ctx.lineTo(-150, 44);
  ctx.lineTo(-10, 22);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -4);
  ctx.lineTo(150, 16);
  ctx.lineTo(150, 44);
  ctx.lineTo(10, 22);
  ctx.closePath();
  ctx.fill();
  // Tail fins.
  ctx.fillStyle = '#a83d22';
  ctx.beginPath();
  ctx.moveTo(-8, -6);
  ctx.lineTo(-52, -42);
  ctx.lineTo(-38, -46);
  ctx.lineTo(0, -14);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -6);
  ctx.lineTo(52, -42);
  ctx.lineTo(38, -46);
  ctx.lineTo(0, -14);
  ctx.closePath();
  ctx.fill();
  // Fuselage, seen from behind and slightly above.
  const fg = ctx.createLinearGradient(0, -26, 0, 26);
  fg.addColorStop(0, '#e8b64c');
  fg.addColorStop(0.55, '#d98a2b');
  fg.addColorStop(1, '#8a4d16');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lit cockpit canopy.
  ctx.fillStyle = '#bfe8ff';
  ctx.beginPath();
  ctx.ellipse(0, -12, 12, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-4, -18, 4, 6, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // Engine glow.
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.ellipse(-9, 24, 6, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(9, 24, 6, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.ellipse(-9, 24, 3, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(9, 24, 3, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Nav lights: red left, green right, blinking white tail.
  const blink = Math.floor(plane.time * 2) % 2 === 0;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(-150, 40, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#34d17b';
  ctx.beginPath();
  ctx.arc(150, 40, 4, 0, Math.PI * 2);
  ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -44, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHud(ctx, world, plane, ui, W, H) {
  const s = W / 1280;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Top bar: mission + score.
  ctx.fillStyle = 'rgba(10,16,32,0.55)';
  ctx.fillRect(0, 0, W, 34 * s + 10);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold ${Math.round(17 * s + 4)}px sans-serif`;
  ctx.fillText(`LANGIT LENTERA — ${world.mission.name}`, 14, 24 * s + 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.round(15 * s + 4)}px sans-serif`;
  const right = `SKOR ${plane.score}   CINCIN ${plane.rings}/${world.mission.rings}   WAKTU ${Math.max(0, Math.ceil(world.mission.timeLimit - plane.time))} dtk`;
  ctx.textAlign = 'right';
  ctx.fillText(right, W - 14, 24 * s + 4);
  ctx.textAlign = 'left';

  // Instrument cluster, bottom left: altitude, speed, heading.
  // On the title screen the menu covers the bottom, so the cluster
  // and the bars stay hidden there; the top bar still shows.
  if (ui.screen !== 'play') return;
  const ix = 16;
  const iy = H - 108 * s;
  ctx.fillStyle = 'rgba(10,16,32,0.62)';
  roundRect(ctx, ix - 6, iy - 26, 330 * s + 12, 102 * s, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 1.5;
  roundRect(ctx, ix - 6, iy - 26, 330 * s + 12, 102 * s, 10);
  ctx.stroke();
  ctx.fillStyle = '#8fd0ff';
  ctx.font = `bold ${Math.round(11 * s + 3)}px sans-serif`;
  ctx.fillText('ALT', ix, iy - 8);
  ctx.fillText('SPD', ix + 108 * s, iy - 8);
  ctx.fillText('HDG', ix + 220 * s, iy - 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(20 * s + 6)}px sans-serif`;
  ctx.fillText(`${Math.round(plane.y * 3)} m`, ix, iy + 22);
  ctx.fillText(`${Math.round(plane.speed * 3.6)} km/j`, ix + 108 * s, iy + 22);
  ctx.fillText(`${headingText(plane.heading)}`, ix + 220 * s, iy + 22);
  // Attitude mini-dial: horizon line tilts with bank and pitch.
  const dx = ix + 46 * s;
  const dy = iy + 58 * s;
  ctx.save();
  ctx.beginPath();
  ctx.arc(dx, dy, 24 * s, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#2f6db3';
  ctx.fillRect(dx - 26 * s, dy - 26 * s, 52 * s, 26 * s);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(dx - 26 * s, dy, 52 * s, 26 * s);
  ctx.translate(dx, dy);
  ctx.rotate(-plane.roll * 0.5);
  ctx.translate(0, plane.pitch * 40 * s);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26 * s, 0);
  ctx.lineTo(26 * s, 0);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(dx, dy, 24 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.round(10 * s + 3)}px sans-serif`;
  ctx.fillText('SIKAP', dx + 34 * s, dy + 4);

  // Fuel + throttle + damage, bottom right.
  const bx = W - 316 * s;
  const by = H - 108 * s;
  ctx.fillStyle = 'rgba(10,16,32,0.62)';
  roundRect(ctx, bx - 6, by - 26, 300 * s + 12, 102 * s, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  roundRect(ctx, bx - 6, by - 26, 300 * s + 12, 102 * s, 10);
  ctx.stroke();
  bar(ctx, bx, by - 6, 288 * s, 12, plane.fuel / 100, plane.fuel < 25 ? '#ff5a4a' : '#ffb02e', 'BAHAN BAKAR');
  bar(ctx, bx, by + 26, 288 * s, 12, plane.throttle, '#7fd0ff', 'THROTTLE');
  bar(ctx, bx, by + 58, 288 * s, 12, plane.damage / 100, '#ff5a4a', 'KERUSAKAN');
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.round(11 * s + 3)}px sans-serif`;
  ctx.fillText(`${Math.round(plane.fuel)}%`, bx + 292 * s, by + 4);
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, bx + 292 * s, by + 36);
  ctx.fillText(`${Math.round(plane.damage)}%`, bx + 292 * s, by + 68);

  // Centre message.
  if (plane.message && plane.messageTimer > 0) {
    ctx.font = `bold ${Math.round(18 * s + 5)}px sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(plane.message).width;
    ctx.fillStyle = 'rgba(10,16,32,0.65)';
    roundRect(ctx, W / 2 - tw / 2 - 14, H * 0.30 - 26, tw + 28, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(plane.message, W / 2, H * 0.30);
    ctx.textAlign = 'left';
  }

  // Next-ring pointer: a chevron at the screen edge toward the ring.
  const ring = nextRing(world);
  if (ring && !plane.won && !plane.crashed) {
    const dxr = ring.x - plane.x;
    const dzr = ring.z - plane.z;
    const ang = Math.atan2(dxr, dzr) - plane.heading;
    let a = ang;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    const dist = Math.hypot(dxr, dzr);
    ctx.save();
    ctx.translate(W / 2, H * 0.52);
    ctx.rotate(Math.max(-1.2, Math.min(1.2, a)));
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(12, -40);
    ctx.lineTo(-12, -40);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold ${Math.round(12 * s + 3)}px sans-serif`;
    ctx.textAlign = 'center';
    // Above the chevron: clear of the aircraft below it and of the
    // centre message box above it.
    ctx.fillText(`CINCIN BERIKUTNYA ${Math.round(dist)} m`, W / 2, H * 0.52 - 66);
    ctx.textAlign = 'left';
  }

  // Controls hint, first seconds of flight.
  if (plane.time < 9 && !plane.crashed && !plane.won) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `${Math.round(13 * s + 3)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('← → belok   ↑ ↓ naik / turun   Shift gas   Ctrl rem   Mouse ikut mengemudi   P jeda   R ulang', W / 2, H - 12);
    ctx.textAlign = 'left';
  }
  if (ui.paused) {
    ctx.fillStyle = 'rgba(8,12,24,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(26 * s + 8)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('JEDA — tekan P untuk lanjut', W / 2, H / 2);
    ctx.textAlign = 'left';
  }
}

function bar(ctx, x, y, w, h, frac, colour, label) {
  ctx.fillStyle = '#8fd0ff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, Math.max(0, w * Math.max(0, Math.min(1, frac))), h);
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

function headingText(h) {
  let deg = Math.round(((h * 180) / Math.PI) % 360);
  if (deg < 0) deg += 360;
  const names = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const name = names[Math.round(deg / 45) % 8];
  return `${String(deg).padStart(3, '0')}° ${name}`;
}
