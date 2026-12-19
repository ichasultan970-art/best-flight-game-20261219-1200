// Langit Lentera — world.js
// The valley the game flies over: rolling hills from seeded noise, a
// winding river, two runways, gold rings to fly through, and the
// balloons and rock spires to avoid. Deterministic per seed.

import { CONFIG, RUNWAY, FAR_RUNWAY } from './config.js';
import { makeRng, makeNoise1D, range } from './random.js';

// Height of the ground at (x, z). Flat on both runways and near the
// river so the valley reads as one recognisable place.
export function groundHeightAt(world, x, z) {
  if (onRunway(x, z, RUNWAY) || onRunway(x, z, FAR_RUNWAY)) return 0;
  const hill = world.noiseX(x * 0.004) * 26 + world.noiseZ(z * 0.004) * 26;
  const ridge = Math.max(0, world.noiseRidge(x * 0.002 + z * 0.001)) * 55;
  const river = riverDistance(world, x, z);
  const dip = river < 30 ? -6 * (1 - river / 30) : 0;
  // Hills rise toward the valley walls.
  const wall = Math.max(0, (Math.abs(x) - 620) / 280) * 90;
  let h = Math.max(-4, hill + ridge + dip + wall);
  // Valley floor: flat grass around both runways so take-off and
  // landing have room and the valley reads as one place.
  const nearHome = Math.max(0, 1 - Math.abs(x) / 220) * Math.max(0, 1 - Math.max(0, z - 260) / 220);
  const nearFar = Math.max(0, 1 - Math.abs(x - FAR_RUNWAY.x) / 180) * Math.max(0, 1 - Math.max(0, 1900 - z) / 220);
  const flat = Math.max(nearHome, nearFar);
  return h * (1 - 0.94 * flat);
}

export function onRunway(x, z, r) {
  return Math.abs(x - r.x) < r.width / 2 && z >= r.zStart && z <= r.zEnd;
}

export function riverCenterX(world, z) {
  return -260 + world.noiseRiver(z * 0.0035) * 90;
}

function riverDistance(world, x, z) {
  return Math.abs(x - riverCenterX(world, z));
}

export function createWorld(seed, mission) {
  const rng = makeRng(seed);
  const world = {
    seed,
    mission,
    noiseX: makeNoise1D(rng),
    noiseZ: makeNoise1D(rng),
    noiseRidge: makeNoise1D(rng),
    noiseRiver: makeNoise1D(rng),
    rings: [],
    balloons: [],
    spires: [],
    clouds: [],
  };
  // Rings: a course up the valley, each one higher or lower than the
  // last so the pilot climbs, dives and banks through them.
  let z = 300;
  let x = 0;
  let y = 70;
  for (let i = 0; i < mission.rings; i++) {
    z += range(rng, 150, 210);
    x = Math.max(-520, Math.min(520, x + range(rng, -260, 260)));
    y = Math.max(45, Math.min(190, y + range(rng, -45, 45)));
    world.rings.push({ x, y, z, passed: false, index: i });
  }
  // Balloons drift above the valley floor; spires jut out of it.
  for (let i = 0; i < mission.balloons; i++) {
    const bx = range(rng, -560, 560);
    const bz = range(rng, 250, 2150);
    world.balloons.push({
      x: bx, z: bz,
      y: groundHeightAt(world, bx, bz) + range(rng, 55, 130),
      r: range(rng, 11, 15),
      hue: Math.floor(range(rng, 0, 360)),
      bob: range(rng, 0, Math.PI * 2),
    });
  }
  for (let i = 0; i < mission.spires; i++) {
    const sx = range(rng, -600, 600);
    const sz = range(rng, 300, 2200);
    const base = groundHeightAt(world, sx, sz);
    world.spires.push({ x: sx, z: sz, base, top: base + range(rng, 70, 130), r: range(rng, 9, 15) });
  }
  // Clouds: flat shaded puffs the camera flies under.
  for (let i = 0; i < 26; i++) {
    world.clouds.push({
      x: range(rng, -800, 800),
      y: range(rng, 210, 300),
      z: range(rng, -100, 2300),
      s: range(rng, 40, 110),
    });
  }
  return world;
}

export function nextRing(world) {
  return world.rings.find((r) => !r.passed) ?? null;
}

export function ringsLeft(world) {
  return world.rings.filter((r) => !r.passed).length;
}

// True when the aircraft is inside the ring's disc.
export function ringPassed(plane, ring) {
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const dz = plane.z - ring.z;
  if (Math.abs(dz) > 14) return false;
  return Math.hypot(dx, dy) < CONFIG.ringRadius;
}

// Nearest obstacle hit, if any: { kind, item, dist }.
export function obstacleHit(world, plane) {
  for (const b of world.balloons) {
    const d = Math.hypot(plane.x - b.x, plane.y - b.y, plane.z - b.z);
    if (d < b.r + 6) return { kind: 'balloon', item: b, dist: d };
  }
  for (const s of world.spires) {
    const dx = plane.x - s.x;
    const dz = plane.z - s.z;
    const horizontal = Math.hypot(dx, dz);
    if (horizontal < s.r + 5 && plane.y < s.top + 4 && plane.y > s.base - 10) {
      return { kind: 'spire', item: s, dist: horizontal };
    }
  }
  return null;
}
