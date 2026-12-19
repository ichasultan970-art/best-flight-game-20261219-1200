// Langit Lentera — shots.js
// The screenshot scenes behind ?shot=start|play|ring|land.
// Each one plays the real rules forward from a fresh world with the
// autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.

import { createPlane, stepFlight } from './flight.js';
import { nextRing } from './world.js';

// Autopilot: steer toward the next ring, or toward the far runway
// once the rings are done. Returns a stick in [-1, 1].
export function autopilotStick(plane, world) {
  const target = nextRing(world);
  let tx;
  let ty;
  let tz;
  if (target) {
    tx = target.x;
    ty = target.y;
    tz = target.z;
  } else {
    tx = 120;
    ty = 12;
    tz = 2100;
  }
  const dx = tx - plane.x;
  const dy = ty - plane.y;
  const dz = tz - plane.z;
  const wantHeading = Math.atan2(dx, dz);
  let dh = wantHeading - plane.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  const dist = Math.hypot(dx, dz);
  const wantPitch = Math.max(-0.3, Math.min(0.35, Math.atan2(dy, Math.max(40, dist))));
  // Climb out hard until safely above the hills, and bank gently
  // while low: a low turn into a hillside ends the sortie.
  let roll = Math.max(-1, Math.min(1, dh * 1.6));
  let pitch = Math.max(-1, Math.min(1, (wantPitch - plane.pitch) * 2.4));
  if (plane.y < 55) {
    pitch = Math.max(pitch, 0.65);
    roll = Math.max(-0.35, Math.min(0.35, roll));
  }
  // Slow down for the ring: a tight turn at low speed threads the
  // disc instead of sailing past it and circling back.
  let throttle = plane.speed < 70 ? 1 : plane.speed > 80 ? -1 : 0;
  if (target && dist < 200 && plane.speed > 48) throttle = -1;
  if (!target && dist < 400 && plane.speed > 45) throttle = -1;
  return { pitch, roll, throttle };
}

// Step the world with the autopilot until `done` or the limit.
function playUntil(plane, world, done, limit = 2400) {
  for (let i = 0; i < limit; i++) {
    if (plane.crashed || plane.won) return false;
    if (done(plane, world)) return true;
    stepFlight(plane, world, autopilotStick(plane, world), 1 / 30);
  }
  return false;
}

/**
 * Set `plane` and `world` to the named scene. Returns the screen the
 * frame should show: 'title' for the start scene, 'play' otherwise.
 * Any other name is the start scene.
 */
export function stageShot(name, plane, world) {
  if (name === 'start') {
    // Parked on the runway at golden hour, instruments lit.
    plane.throttle = 0.35;
    plane.speed = 0;
    return { screen: 'title' };
  }
  if (name === 'play') {
    // Mid-flight, banking toward the second ring over the river.
    playUntil(plane, world, (p) => p.rings >= 1 && p.z > 620);
    return { screen: 'play' };
  }
  if (name === 'ring') {
    // The instant the plane threads the third ring.
    playUntil(plane, world, (p) => p.rings >= 3);
    return { screen: 'play' };
  }
  if (name === 'land') {
    // Final approach to the far runway, all rings passed. This shot
    // flies the 'Pendaratan Fajar' sortie, whose goal is that runway.
    playUntil(plane, world, (p) => p.rings >= world.mission.rings);
    playUntil(plane, world, (p) => p.z > 1900, 5400);
    return { screen: 'play' };
  }
  return { screen: 'title' };
}
