// Race state: countdown, laps, checkpoints, positions, timer, finish.
// One file, one job: the RULES of the race. No drawing, no physics.
import { CONFIG } from './config.js';
import { formatTime } from './random.js';

export const RACE_PHASES = ['title', 'countdown', 'racing', 'paused', 'finished'];

export function createRace(track) {
  return {
    phase: 'title',
    countStep: 0, // 0..2 during countdown (3, 2, 1), then GO
    countTimer: 0,
    raceTime: 0,
    goFlash: 0,
    cars: [], // set by resetRace: [player, ...rivals]
    standings: [], // car refs sorted by progress, best first
    winner: null,
    lapMessage: '',
    lapMessageTime: 0,
    storedBestLap: null, // from localStorage, best lap ever
  };
}

// (Re)start a race: cars to the grid, lap 1, clock zeroed.
export function resetRace(race, track, cars) {
  race.cars = cars;
  race.phase = 'countdown';
  race.countStep = 0;
  race.countTimer = 0;
  race.raceTime = 0;
  race.goFlash = 0;
  race.winner = null;
  race.lapMessage = '';
  race.lapMessageTime = 0;
  for (const car of cars) {
    car.lap = 1;
    car.nextCheckpoint = 1;
    car.lapStartTime = 0;
    car.lastLapTime = null;
    car.bestLapTime = null;
    car.finished = false;
    car.finishTime = null;
    car.score = 0;
  }
  updateStandings(race);
}

// Sort cars by total progress; the leader is standings[0].
export function updateStandings(race) {
  race.standings = [...race.cars].sort((a, b) => b.progress - a.progress);
}

// Race position of a car, 1-based.
export function racePosition(race, car) {
  return race.standings.indexOf(car) + 1;
}

// Advance the race clock and the countdown. Called every frame with dt.
export function updateRace(race, track, dt) {
  if (race.phase === 'countdown') {
    race.countTimer += dt;
    const step = Math.floor(race.countTimer / CONFIG.countStepSeconds);
    if (step !== race.countStep) {
      race.countStep = step;
    }
    if (race.countTimer >= CONFIG.countStepSeconds * 3) {
      race.phase = 'racing';
      race.goFlash = 1.2;
      race.countTimer = 0;
      for (const car of race.cars) car.lapStartTime = 0;
    }
    return;
  }
  if (race.phase !== 'racing') return;
  race.raceTime += dt;
  if (race.goFlash > 0) race.goFlash -= dt;
  if (race.lapMessageTime > 0) race.lapMessageTime -= dt;
  for (const car of race.cars) {
    checkLapProgress(race, track, car);
  }
  updateStandings(race);
  // When every car has finished, the race is over.
  if (race.cars.every((c) => c.finished)) {
    race.phase = 'finished';
    race.winner = race.standings[0];
  }
}

// Checkpoint + finish-line logic. A lap counts only after every checkpoint
// has been passed in order, so cutting the track never helps.
export function checkLapProgress(race, track, car) {
  if (car.finished) return;
  // Progress in samples, unwrapped across the finish line.
  const prevIndex = car.lastTrackIndex;
  let delta = car.trackIndex - prevIndex;
  if (delta < -track.count / 2) delta += track.count;
  if (delta > track.count / 2) delta -= track.count;
  car.progress += delta;
  car.lastTrackIndex = car.trackIndex;

  const cp = track.checkpoints[car.nextCheckpoint];
  // Did the car just cross its next checkpoint?
  const rel = ((car.trackIndex - cp) % track.count + track.count) % track.count;
  const prevRel = ((prevIndex - cp) % track.count + track.count) % track.count;
  if (prevRel > track.count / 2 && rel < track.count / 2 && rel < 40) {
    car.nextCheckpoint++;
  }

  // Crossed the finish line (sample 0) with all checkpoints done?
  if (car.nextCheckpoint >= track.checkpoints.length) {
    const finishRel = car.trackIndex;
    const finishPrev = prevIndex;
    const crossed = finishPrev > track.count - 30 && finishRel < 30;
    if (crossed) {
      completeLap(race, car);
    }
  }
}

// A car crossed the finish line after all checkpoints.
export function completeLap(race, car) {
  const lapTime = race.raceTime - car.lapStartTime;
  car.lastLapTime = lapTime;
  if (car.bestLapTime === null || lapTime < car.bestLapTime) {
    car.bestLapTime = lapTime;
  }
  if (car.lap >= CONFIG.totalLaps) {
    car.finished = true;
    car.finishTime = race.raceTime;
    if (car.isPlayer) {
      race.lapMessage = 'FINISH!';
      race.lapMessageTime = 2.5;
    }
  } else {
    car.lap++;
    car.lapStartTime = race.raceTime;
    car.nextCheckpoint = 1;
    if (car.isPlayer) {
      race.lapMessage = 'LAP ' + car.lap + '/' + CONFIG.totalLaps;
      race.lapMessageTime = 2.0;
    }
  }
}

// Load the stored best lap (localStorage may be blocked on the host).
export function loadStoredBestLap() {
  try {
    const v = window.localStorage.getItem('rustline.bestLap');
    return v === null ? null : parseFloat(v);
  } catch (e) {
    return null;
  }
}

// Save a best lap; never throws.
export function saveStoredBestLap(seconds) {
  try {
    window.localStorage.setItem('rustline.bestLap', String(seconds));
  } catch (e) {
    // Storage blocked (hosted page) — the race still works.
  }
}

export { formatTime };
