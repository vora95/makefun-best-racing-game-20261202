// RUSTLINE RALLY — game loop and state machine.
// One file, one job: wire everything together. Title -> countdown ->
// racing -> paused -> finished, one frame at a time.
import { CONFIG } from './config.js';
import { clamp, lerp, makeRng } from './random.js';
import { createInput } from './input.js';
import { buildTrack } from './track.js';
import { createCar, placeOnGrid, resetCar } from './car.js';
import { RIVAL_DEFS, PLAYER_DEF } from './config.js';
import { updateCarPhysics, applyBoostPad } from './physics.js';
import { createRival, updateRival } from './rivals.js';
import {
  createRace, resetRace, updateRace, updateStandings,
  loadStoredBestLap, saveStoredBestLap,
} from './race.js';
import { createAudio } from './audio.js';
import { drawHud, drawCountdown, drawGoFlash, drawTitle, drawPause, drawResults } from './hud.js';
import { drawWorld, drawSpeedLines } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.canvasWidth;
canvas.height = CONFIG.canvasHeight;

const input = createInput(canvas);
const track = buildTrack();
const audio = createAudio();
const race = createRace(track);
race.storedBestLap = loadStoredBestLap();

const player = createCar(PLAYER_DEF, 0, 0, 0);
player.isPlayer = true;
const rivals = RIVAL_DEFS.map((def) => createRival(def, 0, 0, 0));

const game = {
  track,
  race,
  player,
  rivals,
  time: 0,
  particles: [],
  camera: { x: 0, y: 0, zoom: 1 },
  shotMode: false,
  frameRng: makeRng(7),
};

// Put all three cars on the grid and show the title screen.
function showTitle() {
  resetCar(player);
  rivals.forEach((r) => resetCar(r));
  placeOnGrid(rivals[0], track, 6, -34);
  placeOnGrid(rivals[1], track, 6, 34);
  placeOnGrid(player, track, 26, 0);
  player.isPlayer = true;
  race.phase = 'title';
  race.cars = [player, ...rivals];
  updateStandings(race); // grid order: player starts last, POS 3/3
  race.raceTime = 0;
  race.lapMessage = '';
  race.lapMessageTime = 0;
  game.camera.x = player.x;
  game.camera.y = player.y;
  game.particles.length = 0;
}

function startRace() {
  audio.resume();
  resetRace(race, track, [player, ...rivals]);
  placeOnGrid(rivals[0], track, 6, -34);
  placeOnGrid(rivals[1], track, 6, 34);
  placeOnGrid(player, track, 26, 0);
  player.isPlayer = true;
  game.particles.length = 0;
}

function finishRace() {
  audio.finishJingle();
  const best = player.bestLapTime;
  if (best !== null && (race.storedBestLap === null || best < race.storedBestLap)) {
    race.storedBestLap = best;
    saveStoredBestLap(best);
  }
}

// Turn physics events into particles / sounds / floating text.
function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'skid') {
      game.particles.push({ kind: 'skid', x: e.x, y: e.y, angle: e.angle || 0, life: 0.9, size: 4 });
    } else if (e.type === 'dust') {
      game.particles.push({ kind: 'dust', x: e.x, y: e.y, life: 0.7, size: 8 + game.frameRng() * 10 });
    } else if (e.type === 'spark') {
      game.particles.push({ kind: 'spark', x: e.x, y: e.y, life: 0.5, size: 3 });
      audio.driftScrape();
    } else if (e.type === 'boost') {
      game.particles.push({ kind: 'float', x: e.x, y: e.y - 50, text: 'BOOST!', life: 1.0, size: 0 });
      audio.boostChime();
    } else if (e.type === 'driftBonus') {
      game.particles.push({ kind: 'float', x: e.x, y: e.y - 60, text: e.text, life: 1.4, size: 0 });
    }
  }
  if (game.particles.length > 400) {
    game.particles.splice(0, game.particles.length - 400);
  }
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.life -= dt * 0.55;
    if (p.kind === 'dust') {
      p.size += dt * 14;
      p.y -= dt * 8;
    }
    if (p.kind === 'float') p.y -= dt * 26;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

// Camera follows the player, zooming out slightly at speed.
function updateCamera(dt) {
  const targetZoom = lerp(CONFIG.zoomNear, CONFIG.zoomFar, clamp(Math.abs(player.speed) / CONFIG.playerMaxSpeed, 0, 1));
  game.camera.zoom = lerp(game.camera.zoom, targetZoom, Math.min(1, dt * 2));
  game.camera.x = lerp(game.camera.x, player.x, Math.min(1, dt * 5));
  game.camera.y = lerp(game.camera.y, player.y, Math.min(1, dt * 5));
}

function update(dt) {
  game.time += dt;

  // Boost pads glow down over time.
  for (const pad of track.pads) pad.lit = Math.max(0, pad.lit - dt * 2);

  const phase = race.phase;

  if (phase === 'title') {
    if (input.wasPressed(' ', 'Space', 'Enter')) {
      startRace();
    }
    for (const c of input.consumeClicks()) {
      if (c.y > 380 && c.y < 470) startRace(); // PRESS SPACE banner area
    }
    updateCamera(dt);
    return;
  }

  if (phase === 'countdown') {
    const before = race.countStep;
    updateRace(race, track, dt);
    if (race.countStep !== before) audio.countBeep(race.countStep >= 3);
    if (race.phase === 'racing') audio.countBeep(true);
    updateCamera(dt);
    return;
  }

  if (phase === 'paused') {
    if (input.wasPressed('p', 'P')) race.phase = 'racing';
    if (input.wasPressed('r', 'R')) showTitle();
    return;
  }

  if (phase === 'finished') {
    if (input.wasPressed('r', 'R')) {
      startRace();
    }
    for (const c of input.consumeClicks()) {
      if (c.y > 460 && c.y < 530) startRace(); // RACE AGAIN banner area
    }
    updateCamera(dt);
    updateParticles(dt);
    return;
  }

  // Racing.
  if (input.wasPressed('p', 'P')) {
    race.phase = 'paused';
    return;
  }
  if (input.wasPressed('m', 'M')) audio.toggleMute();
  if (input.wasPressed('r', 'R')) {
    startRace();
    return;
  }

  const steer = (input.down('ArrowLeft', 'a', 'A') ? -1 : 0) + (input.down('ArrowRight', 'd', 'D') ? 1 : 0);
  const throttle = input.down('ArrowUp', 'w', 'W') ? 1 : 0;
  const brake = input.down('ArrowDown', 's', 'S') ? 1 : 0;
  const drift = input.down(' ', 'Space');

  const events = [];
  updateCarPhysics(player, track, dt, steer, throttle, brake, drift, events);
  applyBoostPad(player, track, events);
  for (const rival of rivals) {
    updateRival(rival, track, dt, race.raceTime, player.progress, events);
  }
  const wasFinished = race.phase === 'finished';
  updateRace(race, track, dt);
  if (race.phase === 'finished' && !wasFinished) finishRace();
  handleEvents(events);
  updateParticles(dt);
  updateCamera(dt);
  audio.setEngine(Math.abs(player.speed) / CONFIG.playerMaxSpeed, true);
}

function render() {
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  const zoom = game.camera.zoom;
  const viewW = W / zoom;
  const viewH = H / zoom;

  ctx.save();
  ctx.fillStyle = CONFIG.colors.ground;
  ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-game.camera.x, -game.camera.y);
  const view = {
    x: game.camera.x - viewW / 2,
    y: game.camera.y - viewH / 2,
    w: viewW,
    h: viewH,
  };
  drawWorld(ctx, game, view);
  ctx.restore();

  // Screen-space overlays.
  ctx.save();
  drawSpeedLines(ctx, player, game.frameRng);
  ctx.restore();

  drawHud(ctx, race, player, track);
  if (race.phase === 'title') {
    drawTitle(ctx, race);
    drawCountdown(ctx, race, 545);
  } else if (race.phase === 'countdown') {
    drawCountdown(ctx, race);
  } else if (race.phase === 'paused') {
    drawPause(ctx);
  } else if (race.phase === 'finished') {
    drawResults(ctx, race, player);
  }
  drawGoFlash(ctx, race);
}

let last = performance.now();
let firstFrame = true;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.shotMode) update(dt);
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// Shot mode: freeze the game in the requested state and render it.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  showTitle();
  game.shotMode = applyShot(game, shot, parseInt(params.get('seed') || '1', 10));
  if (game.shotMode) {
    // One deterministic render pass; the loop keeps repainting the same frame.
    render();
  }
} else {
  showTitle();
}

requestAnimationFrame(frame);
