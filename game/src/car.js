// The player car: position, heading, speed and drift state. One file,
// one job: what a car IS. How it moves lives in physics.js.
import { CONFIG } from './config.js';

export function createCar(def, x, y, angle) {
  return {
    name: def.name,
    color: def.color,
    x,
    y,
    angle, // heading, radians
    velAngle: angle, // direction of travel; lags heading while drifting
    speed: 0, // px/s along velAngle
    steer: 0, // -1..1, current steering input
    drifting: false,
    driftTime: 0,
    driftClean: true, // false once the car scrapes a wall mid-drift
    boostTime: 0, // seconds of boost remaining
    boostCooldown: 0,
    offTrack: false,
    wallHit: false,
    trackIndex: 0, // nearest centerline sample
    lastTrackIndex: 0, // previous frame's sample, for progress unwrapping
    lap: 1,
    nextCheckpoint: 1, // index into track.checkpoints (0 is the finish)
    progress: 0, // total progress in samples, for race position
    lapStartTime: 0,
    lastLapTime: null,
    bestLapTime: null,
    finished: false,
    finishTime: null,
    score: 0,
    isPlayer: false,
  };
}

// Place a car on the starting grid: `behind` samples before the finish
// line, `lateral` px sideways, facing the track tangent.
export function placeOnGrid(car, track, behind, lateral) {
  const idx = (((-behind) % track.count) + track.count) % track.count;
  const s = track.samples[idx];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  car.x = s.x + nx * lateral;
  car.y = s.y + ny * lateral;
  car.angle = s.angle;
  car.velAngle = s.angle;
  car.speed = 0;
  car.trackIndex = idx;
  car.lastTrackIndex = idx;
  car.lap = 1;
  car.nextCheckpoint = 1;
  car.progress = -behind;
  car.drifting = false;
  car.driftTime = 0;
  car.boostTime = 0;
  car.boostCooldown = 0;
  car.finished = false;
  car.finishTime = null;
}

// Reset a car for a fresh race (keeps name/color).
export function resetCar(car) {
  car.speed = 0;
  car.steer = 0;
  car.drifting = false;
  car.driftTime = 0;
  car.driftClean = true;
  car.boostTime = 0;
  car.boostCooldown = 0;
  car.offTrack = false;
  car.wallHit = false;
  car.lapStartTime = 0;
  car.lastLapTime = null;
  car.bestLapTime = null;
  car.finished = false;
  car.finishTime = null;
  car.score = 0;
  car.isPlayer = car.isPlayer;
}

// Speed shown on the HUD, in km/h.
export function displaySpeedKmh(car) {
  return Math.round(Math.abs(car.speed) * CONFIG.speedToKmh);
}
