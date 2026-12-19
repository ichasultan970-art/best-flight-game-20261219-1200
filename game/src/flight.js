// Langit Lentera — flight.js
// The aircraft itself: position, heading, pitch, bank, speed, fuel,
// damage and score. One step per frame; the rules for winning and
// losing live here, not in the renderer.

import { CONFIG, RUNWAY, FAR_RUNWAY } from './config.js';
import { groundHeightAt, nextRing, ringPassed, obstacleHit, onRunway } from './world.js';

export function createPlane(mission) {
  return {
    // Parked on the home runway, nose north, engine idling.
    x: 0, y: 2, z: 60,
    heading: 0, pitch: 0, roll: 0,
    speed: 0,
    throttle: 0.45,
    fuel: mission.fuel,
    damage: 0,
    score: 0,
    rings: 0,
    nearMiss: 0,
    time: 0,
    grace: 0,
    refuelledHere: false,
    landed: false,
    crashed: false,
    won: false,
    message: '',
    messageTimer: 0,
    // Last frame's stick, for the renderer to bank the wings.
    stickRoll: 0,
    stickPitch: 0,
  };
}

function say(plane, text, seconds = 2.5) {
  plane.message = text;
  plane.messageTimer = seconds;
}

// Steer the plane one frame. `stick` is { pitch, roll, throttle } in
// [-1, 1]; `dt` seconds. Returns events the game loop reacts to.
export function stepFlight(plane, world, stick, dt) {
  const events = [];
  if (plane.crashed || plane.won) return events;
  plane.time += dt;
  if (plane.messageTimer > 0) plane.messageTimer -= dt;
  if (plane.grace > 0) plane.grace -= dt;

  // Throttle and speed.
  plane.throttle = clamp(plane.throttle + stick.throttle * (CONFIG.throttleStep / 100) * dt, 0, 1);
  const targetSpeed = CONFIG.minSpeed + plane.throttle * (CONFIG.maxSpeed - CONFIG.minSpeed);
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.9);

  // Pitch and bank follow the stick; bank turns the heading.
  const pitchTarget = stick.pitch * 0.42;
  const rollTarget = stick.roll * 0.95;
  plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 2.2);
  plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 3.0);
  plane.heading += plane.roll * CONFIG.turnRate * dt * (0.5 + plane.speed / CONFIG.maxSpeed);
  plane.stickRoll = stick.roll;
  plane.stickPitch = stick.pitch;

  // Move: forward along heading, up/down with pitch, sink when slow.
  const forward = { x: Math.sin(plane.heading), z: Math.cos(plane.heading) };
  plane.x += forward.x * plane.speed * dt;
  plane.z += forward.z * plane.speed * dt;
  let vy = Math.sin(plane.pitch) * plane.speed * CONFIG.climbFactor;
  if (plane.speed < CONFIG.stallSpeed) vy -= (CONFIG.stallSpeed - plane.speed) * 0.06;
  if (plane.y <= 3 && plane.speed < 20) vy = Math.max(0, vy);
  plane.y += vy * dt;

  // Fuel: full throttle burns, idling sips.
  const burn = CONFIG.fuelBurnIdle + plane.throttle * CONFIG.fuelBurn;
  plane.fuel = Math.max(0, plane.fuel - burn * dt);
  if (plane.fuel <= 0 && plane.speed > CONFIG.minSpeed + 1) {
    plane.speed = Math.max(CONFIG.minSpeed, plane.speed - 12 * dt);
  }
  // Airborne again: the runway stop can refuel the plane once more.
  if (plane.y > groundHeightAt(world, plane.x, plane.z) + 12) plane.refuelledHere = false;

  // Valley walls push the pilot back instead of ending the flight.
  if (Math.abs(plane.x) > CONFIG.worldHalf) {
    plane.x = Math.sign(plane.x) * CONFIG.worldHalf;
    plane.heading += (plane.x > 0 ? 1 : -1) * 0.35 * dt * 10;
    say(plane, 'Putar balik — ujung lembah!');
  }
  if (plane.z > 2350) {
    plane.z = 2350;
    plane.heading = Math.PI;
    say(plane, 'Ujung lembah — putar balik!');
  }
  if (plane.z < -120) {
    plane.z = -120;
    plane.heading = 0;
  }

  // Rings: fly through the disc to score.
  const ring = nextRing(world);
  if (ring && ringPassed(plane, ring)) {
    ring.passed = true;
    plane.rings += 1;
    plane.score += CONFIG.ringScore;
    events.push({ type: 'ring', ring });
    say(plane, `Cincin ${plane.rings}/${world.mission.rings} — +${CONFIG.ringScore}!`);
  }

  // Near miss: close past a balloon or spire without touching it.
  if (plane.grace <= 0) {
    for (const b of world.balloons) {
      const d = Math.hypot(plane.x - b.x, plane.y - b.y, plane.z - b.z);
      if (d > b.r + 6 && d < b.r + 22) {
        plane.nearMiss += 1;
        plane.score += CONFIG.nearMissScore;
        plane.grace = 1.5;
        events.push({ type: 'near-miss' });
        say(plane, `Nyaris! +${CONFIG.nearMissScore}`);
        break;
      }
    }
  }

  // Obstacles: a hit damages the airframe.
  const hit = obstacleHit(world, plane);
  if (hit && plane.grace <= 0) {
    plane.damage += CONFIG.damageObstacle;
    plane.grace = CONFIG.damageGraceSeconds;
    plane.speed *= 0.6;
    events.push({ type: 'hit', kind: hit.kind });
    say(plane, hit.kind === 'balloon' ? 'Menabrak balon! Badan pesawat rusak.' : 'Menabrak menara batu! Badan pesawat rusak.');
    if (plane.damage >= 100) return crash(plane, events, 'Pesawat hancur di udara.');
  }

  // Ground: landing gently on a runway wins the sortie; anywhere
  // else, or too hard, it is a crash.
  const ground = groundHeightAt(world, plane.x, plane.z);
  if (plane.y <= ground + 1.5) {
    plane.y = ground + 1.5;
    const runway = onRunway(plane.x, plane.z, RUNWAY) ? RUNWAY
      : onRunway(plane.x, plane.z, FAR_RUNWAY) ? FAR_RUNWAY : null;
    const gentle = Math.abs(vy) < 9 && plane.speed < 70 && Math.abs(plane.pitch) < 0.25;
    const allRings = plane.rings >= world.mission.rings;
    if (runway && gentle && allRings) {
      plane.landed = true;
      plane.won = true;
      plane.score += CONFIG.landingScore;
      const bonus = Math.max(0, Math.round((world.mission.timeLimit - plane.time) * CONFIG.timeBonusPerSecond));
      plane.score += bonus;
      events.push({ type: 'landed', bonus });
      say(plane, `Mendarat mulus! +${CONFIG.landingScore} + bonus waktu ${bonus}`, 6);
      return events;
    }
    if (runway && gentle && !allRings) {
      plane.speed = Math.max(0, plane.speed - 30 * dt);
      if (plane.speed < 8) {
        // Touch-and-go: a gentle stop on a runway refuels the plane
        // and patches the airframe, so a sortie is a decision — press
        // on low on fuel, or detour to a runway and lose time.
        if (!plane.refuelledHere) {
          plane.refuelledHere = true;
          plane.fuel = Math.min(100, plane.fuel + 40);
          plane.damage = Math.max(0, plane.damage - 20);
          events.push({ type: 'refuel' });
          say(plane, 'Isi ulang di landasan: +40 bahan bakar, -20 kerusakan. Lepas landas lagi!', 3);
        } else {
          say(plane, 'Mendarat sebelum semua cincin dilewati — lepas landas lagi!', 3);
        }
        plane.y = ground + 1.6;
      }
      return events;
    }
    return crash(plane, events, runway ? 'Pendaratan terlalu keras!' : 'Menabrak tanah!');
  }

  // Out of time or out of fuel with no runway under the wheels.
  if (plane.time > world.mission.timeLimit) {
    return crash(plane, events, 'Waktu habis — bahan bakar dan waktu sortie berakhir.');
  }
  if (plane.fuel <= 0 && plane.y > ground + 40 && plane.speed <= CONFIG.minSpeed + 1) {
    say(plane, 'Bahan bakar habis! Cari landasan, segera!', 3);
  }
  return events;
}

function crash(plane, events, reason) {
  plane.crashed = true;
  plane.speed = 0;
  events.push({ type: 'crash', reason });
  say(plane, reason, 6);
  return events;
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
