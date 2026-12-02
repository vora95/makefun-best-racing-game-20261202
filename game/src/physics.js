// Arcade car physics: acceleration, steering, drift, off-track drag and
// wall scrapes. One file, one job: how a car MOVES. No rendering here.
import { CONFIG } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { nearestSample, lateralOffset } from './track.js';

// Advance one car by dt seconds. `steer` is -1..1, `throttle` 0..1,
// `brake` 0..1, `drift` true while the handbrake is held. `events` collects
// {type, x, y} for the render/audio layer: 'skid', 'dust', 'spark', 'boost'.
export function updateCarPhysics(car, track, dt, steer, throttle, brake, drift, events) {
  const wasDrifting = car.drifting;
  car.steer = steer;

  // --- longitudinal: gas, brake, reverse, drag ---
  let maxSpeed = CONFIG.playerMaxSpeed;
  if (car.boostTime > 0) {
    maxSpeed += CONFIG.boostKick;
    car.boostTime -= dt;
  }
  if (car.boostCooldown > 0) car.boostCooldown -= dt;

  if (throttle > 0) {
    car.speed += CONFIG.playerAccel * throttle * dt;
  }
  if (brake > 0) {
    if (car.speed > 5) {
      car.speed -= CONFIG.playerBrake * brake * dt;
    } else {
      car.speed -= CONFIG.playerAccel * 0.45 * brake * dt; // reverse
    }
  }
  // Rolling drag + stronger drag off the asphalt.
  car.speed -= car.speed * (car.offTrack ? 1.6 : 0.25) * dt;
  if (car.offTrack) {
    car.speed = clamp(car.speed, -CONFIG.playerReverseMax, maxSpeed * CONFIG.offTrackDrag);
  } else {
    car.speed = clamp(car.speed, -CONFIG.playerReverseMax, maxSpeed);
  }
  if (Math.abs(car.speed) < 2 && throttle === 0 && brake === 0) car.speed = 0;

  // --- steering: sharper when slow, duller when flat out ---
  const speedFactor = clamp(Math.abs(car.speed) / 260, 0, 1);
  const steerRate = CONFIG.steerRate * (0.55 + 0.45 * (1 - speedFactor));
  const direction = car.speed >= 0 ? 1 : -1;
  const wantDrift = drift && Math.abs(car.speed) > 150 && steer !== 0;
  car.drifting = wantDrift;
  const turn = steer * steerRate * (wantDrift ? CONFIG.driftSteerBoost : 1) * direction * dt;
  car.angle = wrapAngle(car.angle + turn);

  // --- drift slide: travel direction lags the heading ---
  if (car.drifting) {
    const lag = wrapAngle(car.angle - car.velAngle);
    car.velAngle = wrapAngle(car.velAngle + lag * Math.min(1, dt * 3.2));
    car.driftTime += dt;
    if (events) events.push({ type: 'skid', x: car.x, y: car.y, angle: car.angle });
    // A clean drift (no wall scrape) pays off when it ends.
    if (car.wallHit) car.driftClean = false;
  } else {
    if (wasDrifting) {
      if (car.driftTime >= CONFIG.cleanDriftMinTime && car.driftClean) {
        car.score += CONFIG.cleanDriftBonus;
        if (events) {
          events.push({ type: 'driftBonus', x: car.x, y: car.y, text: '+' + CONFIG.cleanDriftBonus + ' CLEAN DRIFT' });
        }
      }
      car.driftTime = 0;
      car.driftClean = true;
    }
    car.velAngle = car.angle;
  }

  // --- integrate position along the travel direction ---
  car.x += Math.cos(car.velAngle) * car.speed * dt;
  car.y += Math.sin(car.velAngle) * car.speed * dt;

  // --- track position: nearest sample + lateral offset ---
  const near = nearestSample(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  const lateral = lateralOffset(track, near.index, car.x, car.y);
  car.offTrack = Math.abs(lateral) > track.halfWidth;

  if (car.offTrack && Math.abs(car.speed) > 60 && events) {
    events.push({ type: 'dust', x: car.x, y: car.y });
  }

  // --- wall: clamp to the edge, cut speed, throw sparks ---
  const wallLimit = track.halfWidth + CONFIG.wallMargin;
  if (Math.abs(lateral) > wallLimit) {
    const s = track.samples[near.index];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const sign = lateral > 0 ? 1 : -1;
    car.x = s.x + nx * wallLimit * sign;
    car.y = s.y + ny * wallLimit * sign;
    if (Math.abs(car.speed) > 80) {
      car.speed *= CONFIG.wallSpeedKeep;
      car.wallHit = true;
      if (events) events.push({ type: 'spark', x: car.x, y: car.y });
      // Scrub the slide: a wall hit kills the drift line.
      car.velAngle = car.angle;
    }
  } else {
    car.wallHit = false;
  }
}

// Check boost pads: a car crossing one gets a kick. Returns true on trigger.
export function applyBoostPad(car, track, events) {
  if (car.boostCooldown > 0 || car.boostTime > 0) return false;
  for (const pad of track.pads) {
    const dIndex = Math.abs(car.trackIndex - pad.index);
    const wrapped = Math.min(dIndex, track.count - dIndex);
    if (wrapped > 3) continue;
    const lateral = lateralOffset(track, pad.index, car.x, car.y);
    if (Math.abs(lateral) < pad.width / 2) {
      car.boostTime = CONFIG.boostTime;
      car.boostCooldown = CONFIG.boostCooldown;
      pad.lit = 1;
      if (events) events.push({ type: 'boost', x: car.x, y: car.y, text: 'BOOST!' });
      return true;
    }
  }
  return false;
}
