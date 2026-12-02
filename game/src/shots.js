// Deterministic screenshot states: ?shot=start|play|play2|end&seed=1.
// One file, one job: pin the whole game into the exact frame each
// screenshot needs, so a screenshot is reproducible from the code alone.
// Live play never calls this; it only runs when the URL carries ?shot=.
import { CONFIG, RIVAL_DEFS } from './config.js';
import { placeOnGrid, resetCar } from './car.js';
import { createRival } from './rivals.js';
import { resetRace, updateStandings } from './race.js';
import { pointOnTrack } from './track.js';

// Pre-seed a drift trail behind a car: skid marks + dust, as if it has
// been sliding through the corner for a while.
function seedDriftTrail(game, car, samples) {
  for (let k = samples; k > 0; k--) {
    const behind = pointOnTrack(game.track, car.trackIndex, -k * 2, (k % 2 === 0 ? -14 : 14));
    game.particles.push({
      kind: 'skid',
      x: behind.x,
      y: behind.y,
      angle: behind.angle,
      life: 0.85,
      size: 4,
    });
  }
  for (let k = 0; k < 8; k++) {
    game.particles.push({
      kind: 'dust',
      x: car.x + (k - 4) * 9,
      y: car.y + (k % 3) * 12 - 12,
      life: 0.6,
      size: 10 + k,
    });
  }
}

// Set up the three cars on the grid for the title shot.
function setupGrid(game) {
  const track = game.track;
  const player = game.player;
  const rivals = game.rivals;
  resetCar(player);
  rivals.forEach((r) => resetCar(r));
  placeOnGrid(rivals[0], track, 6, -34);
  placeOnGrid(rivals[1], track, 6, 34);
  placeOnGrid(player, track, 26, 0);
  player.isPlayer = true;
  game.race.cars = [player, ...rivals];
  updateStandings(game.race); // grid order: player starts last, POS 3/3
  game.camera.x = player.x;
  game.camera.y = player.y;
}

// Apply a named shot. Returns true when a shot was applied.
export function applyShot(game, name, seed) {
  const track = game.track;
  const player = game.player;
  const rivals = game.rivals;
  void seed;

  if (name === 'start') {
    setupGrid(game);
    game.race.phase = 'title';
    game.race.countStep = 0;
    game.race.countTimer = 0;
    game.race.raceTime = 0;
    player.lap = 1;
    player.speed = 0;
    return true;
  }

  if (name === 'play') {
    // Lap 2, mid-drift through the hairpin (top-right, sample ~0.30).
    setupGrid(game);
    const hairpin = Math.floor(track.count * 0.30);
    const spot = pointOnTrack(track, hairpin, 0, 0);
    player.x = spot.x;
    player.y = spot.y;
    player.angle = spot.angle + 0.55; // slid sideways: drifting
    player.velAngle = spot.angle;
    player.speed = 320;
    player.trackIndex = hairpin;
    player.lastTrackIndex = hairpin;
    player.lap = 2;
    player.lapStartTime = 0;
    player.drifting = true;
    player.driftTime = 1.1;
    player.score = 50;
    // Amber just ahead on the racing line, Magenta a little behind.
    const ahead = pointOnTrack(track, hairpin, 46, -10);
    rivals[0].x = ahead.x;
    rivals[0].y = ahead.y;
    rivals[0].angle = ahead.angle;
    rivals[0].velAngle = ahead.angle;
    rivals[0].speed = 330;
    rivals[0].trackIndex = (hairpin + 46) % track.count;
    rivals[0].lastTrackIndex = rivals[0].trackIndex;
    rivals[0].lap = 2;
    const behind = pointOnTrack(track, hairpin, -70, 22);
    rivals[1].x = behind.x;
    rivals[1].y = behind.y;
    rivals[1].angle = behind.angle;
    rivals[1].velAngle = behind.angle;
    rivals[1].speed = 300;
    rivals[1].trackIndex = (hairpin - 70 + track.count) % track.count;
    rivals[1].lastTrackIndex = rivals[1].trackIndex;
    rivals[1].lap = 2;
    game.race.phase = 'racing';
    game.race.raceTime = 74.6;
    game.race.lapMessage = '';
    game.race.lapMessageTime = 0;
    game.race.cars = [player, ...rivals];
    game.particles.length = 0;
    seedDriftTrail(game, player, 14);
    game.particles.push({ kind: 'float', x: player.x, y: player.y - 60, text: '+50 CLEAN DRIFT', life: 0.9, size: 0 });
    game.camera.x = player.x;
    game.camera.y = player.y;
    game.race.standings = [rivals[0], player, rivals[1]];
    return true;
  }

  if (name === 'play2') {
    // Lap 3, just off a boost pad on the long straight, overtaking for P1.
    setupGrid(game);
    const straight = Math.floor(track.count * 0.14);
    const spot = pointOnTrack(track, straight, 0, -6);
    player.x = spot.x;
    player.y = spot.y;
    player.angle = spot.angle;
    player.velAngle = spot.angle;
    player.speed = 760; // boost kick still on
    player.boostTime = 0.7;
    player.trackIndex = straight;
    player.lastTrackIndex = straight;
    player.lap = 3;
    player.score = 110;
    const amberSpot = pointOnTrack(track, straight, 18, 30);
    rivals[0].x = amberSpot.x;
    rivals[0].y = amberSpot.y;
    rivals[0].angle = amberSpot.angle;
    rivals[0].velAngle = amberSpot.angle;
    rivals[0].speed = 480;
    rivals[0].trackIndex = (straight + 18) % track.count;
    rivals[0].lastTrackIndex = rivals[0].trackIndex;
    rivals[0].lap = 3;
    const magSpot = pointOnTrack(track, straight, -90, -20);
    rivals[1].x = magSpot.x;
    rivals[1].y = magSpot.y;
    rivals[1].angle = magSpot.angle;
    rivals[1].velAngle = magSpot.angle;
    rivals[1].speed = 420;
    rivals[1].trackIndex = (straight - 90 + track.count) % track.count;
    rivals[1].lastTrackIndex = rivals[1].trackIndex;
    rivals[1].lap = 3;
    game.race.phase = 'racing';
    game.race.raceTime = 128.3;
    game.race.lapMessage = '';
    game.race.lapMessageTime = 0;
    game.race.cars = [player, ...rivals];
    game.particles.length = 0;
    game.particles.push({ kind: 'float', x: player.x, y: player.y - 60, text: 'BOOST!', life: 0.9, size: 0 });
    game.camera.x = player.x;
    game.camera.y = player.y;
    game.race.standings = [player, rivals[0], rivals[1]];
    return true;
  }

  if (name === 'end') {
    // Race over: player won, results screen up.
    setupGrid(game);
    const finish = pointOnTrack(track, 6, 0, 0);
    player.x = finish.x;
    player.y = finish.y;
    player.angle = finish.angle;
    player.velAngle = finish.angle;
    player.speed = 0;
    player.trackIndex = 6;
    player.lastTrackIndex = 6;
    player.lap = 3;
    player.finished = true;
    player.finishTime = 152.4;
    player.bestLapTime = 48.2;
    player.score = 160;
    rivals[0].finished = true;
    rivals[0].finishTime = 154.1;
    rivals[0].bestLapTime = 49.6;
    rivals[1].finished = true;
    rivals[1].finishTime = 156.8;
    rivals[1].bestLapTime = 50.3;
    game.race.phase = 'finished';
    game.race.raceTime = 156.8;
    game.race.cars = [player, ...rivals];
    game.race.standings = [player, rivals[0], rivals[1]];
    game.race.winner = player;
    game.camera.x = player.x;
    game.camera.y = player.y;
    return true;
  }

  return false;
}

export { RIVAL_DEFS, resetRace };
