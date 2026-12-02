// The two rival AIs. One file, one job: how the rivals drive. Each rival
// follows the racing line with its own handling, and a light rubber band
// keeps the field close for the whole race.
import { clamp, angleDelta } from './random.js';
import { pointOnTrack } from './track.js';
import { updateCarPhysics, applyBoostPad } from './physics.js';

export function createRival(def, x, y, angle) {
  return {
    name: def.name,
    color: def.color,
    maxSpeed: def.maxSpeed,
    accel: def.accel,
    cornerFactor: def.cornerFactor,
    lane: def.lane,
    wobblePhase: Math.random() * Math.PI * 2,
    x,
    y,
    angle,
    velAngle: angle,
    speed: 0,
    steer: 0,
    drifting: false,
    driftTime: 0,
    driftClean: true,
    boostTime: 0,
    boostCooldown: 0,
    offTrack: false,
    wallHit: false,
    trackIndex: 0,
    lastTrackIndex: 0,
    lap: 1,
    nextCheckpoint: 1,
    progress: 0,
    lapStartTime: 0,
    lastLapTime: null,
    bestLapTime: null,
    finished: false,
    finishTime: null,
    score: 0,
    isPlayer: false,
  };
}

// Corner speed ahead: look at how much the track turns over the next few
// samples and cap the target speed so the rival brakes early for corners.
// The rival's cornerFactor shapes how much a corner costs it: Amber
// (0.78) loses more in the turns, Magenta (0.95) keeps more speed.
function cornerSpeedCap(track, rival, lookahead) {
  let turn = 0;
  for (let k = 0; k < lookahead; k++) {
    const i = (rival.trackIndex + k) % track.count;
    turn += Math.abs(track.samples[i].curve);
  }
  const cut = Math.min(0.55, turn * 0.8);
  const handling = 1.25 - rival.cornerFactor;
  const cap = rival.maxSpeed * (1 - cut * handling);
  return Math.max(200, cap);
}

// Drive one rival for dt seconds. `playerProgress` is the player's total
// progress, used only for the light rubber band.
export function updateRival(rival, track, dt, raceTime, playerProgress, events) {
  // Aim at a point a little ahead on the racing line, on this rival's lane.
  const wobble = Math.sin(raceTime * 0.7 + rival.wobblePhase) * 14;
  const target = pointOnTrack(track, rival.trackIndex, 14, rival.lane + wobble);
  const wantAngle = Math.atan2(target.y - rival.y, target.x - rival.x);
  const turn = angleDelta(rival.angle, wantAngle);
  const steer = clamp(turn * 2.2, -1, 1);

  // Target speed: corner cap, then rubber band toward the player.
  let targetSpeed = cornerSpeedCap(track, rival, 16);
  const gap = rival.progress - playerProgress;
  if (gap > 400) targetSpeed *= 0.92; // too far ahead: ease off
  if (gap < -400) targetSpeed *= 1.12; // too far behind: catch up
  targetSpeed = Math.min(targetSpeed, rival.maxSpeed * 1.12);

  const throttle = rival.speed < targetSpeed ? 1 : 0;
  const brake = rival.speed > targetSpeed + 30 ? 1 : 0;

  // Rivals use the same physics as the player. Re-clamp the rival to its
  // own top speed so handling really differs.
  updateCarPhysics(rival, track, dt, steer, throttle, brake, false, events);
  if (rival.speed > rival.maxSpeed && rival.boostTime <= 0) {
    rival.speed = rival.maxSpeed;
  }

  applyBoostPad(rival, track, null);
}
