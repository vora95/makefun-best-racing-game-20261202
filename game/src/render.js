// World rendering: dusty ground, the Rusthook asphalt, edge lines, arrows,
// the checkered finish, boost pads, skid marks, particles and the cars.
// One file, one job: everything drawn in world space. HUD lives in hud.js.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';

// Deterministic ground speckle, baked once from a fixed seed.
const speckleRng = makeRng(20261202);
const SPECKLES = [];
for (let i = 0; i < 420; i++) {
  SPECKLES.push({
    x: speckleRng() * CONFIG.worldWidth,
    y: speckleRng() * CONFIG.worldHeight,
    r: 2 + speckleRng() * 7,
    dark: speckleRng() > 0.5,
  });
}

function drawGround(ctx, view) {
  ctx.fillStyle = CONFIG.colors.ground;
  ctx.fillRect(view.x - 40, view.y - 40, view.w + 80, view.h + 80);
  for (const s of SPECKLES) {
    if (s.x < view.x - 20 || s.x > view.x + view.w + 20) continue;
    if (s.y < view.y - 20 || s.y > view.y + view.h + 20) continue;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = s.dark ? CONFIG.colors.groundDark : 'rgba(255, 220, 180, 0.06)';
    ctx.fill();
  }
}

function strokeCenterline(ctx, track, width, color) {
  ctx.beginPath();
  for (let i = 0; i <= track.count; i++) {
    const s = track.samples[i % track.count];
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawTrackSurface(ctx, track) {
  // Asphalt body.
  strokeCenterline(ctx, track, CONFIG.trackHalfWidth * 2, CONFIG.colors.asphalt);
  // Rust edge lines.
  strokeCenterline(ctx, track, CONFIG.trackHalfWidth * 2 - 10, CONFIG.colors.asphalt);
  ctx.beginPath();
  for (let i = 0; i <= track.count; i++) {
    const s = track.samples[i % track.count];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const w = CONFIG.trackHalfWidth - 4;
    if (i === 0) {
      ctx.moveTo(s.x + nx * w, s.y + ny * w);
    } else {
      ctx.lineTo(s.x + nx * w, s.y + ny * w);
    }
  }
  ctx.closePath();
  ctx.strokeStyle = CONFIG.colors.rustLine;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= track.count; i++) {
    const s = track.samples[i % track.count];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const w = CONFIG.trackHalfWidth - 4;
    if (i === 0) {
      ctx.moveTo(s.x - nx * w, s.y - ny * w);
    } else {
      ctx.lineTo(s.x - nx * w, s.y - ny * w);
    }
  }
  ctx.closePath();
  ctx.strokeStyle = CONFIG.colors.asphaltEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Centre dashes + direction arrows every ~24 samples.
  ctx.fillStyle = 'rgba(242, 237, 228, 0.5)';
  for (let i = 0; i < track.count; i += 12) {
    const s = track.samples[i];
    ctx.beginPath();
    ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < track.count; i += 48) {
    const s = track.samples[i];
    const ax = s.x;
    const ay = s.y;
    const ux = Math.cos(s.angle);
    const uy = Math.sin(s.angle);
    const px = -uy;
    const py = ux;
    ctx.beginPath();
    ctx.moveTo(ax + ux * 26, ay + uy * 26);
    ctx.lineTo(ax - ux * 14 + px * 14, ay - uy * 14 + py * 14);
    ctx.lineTo(ax - ux * 14 - px * 14, ay - uy * 14 - py * 14);
    ctx.closePath();
    ctx.fillStyle = 'rgba(232, 93, 31, 0.75)';
    ctx.fill();
  }
}

// The checkered finish line at sample 0, with FINISH painted on the road.
export function drawFinishLine(ctx, track) {
  const s = track.samples[0];
  const ux = Math.cos(s.angle);
  const uy = Math.sin(s.angle);
  const px = -uy;
  const py = ux;
  const halfW = CONFIG.trackHalfWidth;
  const cols = 12;
  const rows = 2;
  const cellW = (halfW * 2) / cols;
  const cellL = 16;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = s.x - ux * (r * cellL) + px * (-halfW + c * cellW);
      const cy = s.y - uy * (r * cellL) + py * (-halfW + c * cellW);
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f5f1e8' : '#14161c';
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);
      ctx.fillRect(0, 0, cellL + 1, cellW + 1);
      ctx.restore();
    }
  }
  // FINISH text on the asphalt just past the line.
  ctx.save();
  ctx.translate(s.x + ux * 64, s.y + uy * 64);
  ctx.rotate(s.angle);
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5f1e8';
  ctx.fillText('FINISH', 0, 10);
  ctx.restore();
}

function drawBoostPads(ctx, track, time) {
  for (const pad of track.pads) {
    const pulse = 0.55 + 0.45 * Math.sin(time * 5 + pad.index);
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.globalAlpha = 0.35 + 0.55 * pulse;
    ctx.fillStyle = CONFIG.colors.boostPad;
    ctx.fillRect(-pad.length / 2, -pad.width / 2, pad.length, pad.width);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.strokeRect(-pad.length / 2, -pad.width / 2, pad.length, pad.width);
    // Chevron pointing forward.
    ctx.beginPath();
    ctx.moveTo(-8, -22);
    ctx.lineTo(16, 0);
    ctx.lineTo(-8, 22);
    ctx.lineTo(2, 0);
    ctx.closePath();
    ctx.fillStyle = '#fff3d6';
    ctx.fill();
    ctx.restore();
  }
}

// One car, top-down: body, rear wing, nose, windshield, number.
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.roundRect(-20, -11, 46, 24, 8);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-22, -12, 46, 24, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Nose.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.moveTo(24, -9);
  ctx.lineTo(32, 0);
  ctx.lineTo(24, 9);
  ctx.closePath();
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(-26, -14, 6, 28);
  // Windshield + roof.
  ctx.fillStyle = 'rgba(10, 14, 20, 0.85)';
  ctx.beginPath();
  ctx.roundRect(2, -8, 12, 16, 4);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-6, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14161c';
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(car.isPlayer ? '1' : car.name === 'AMBER' ? '2' : '3', -6, 0.5);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

// Skid marks, dust puffs, sparks and floating texts.
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    if (p.kind === 'skid') {
      ctx.fillStyle = 'rgba(10, 10, 12, ' + p.life.toFixed(2) + ')';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillRect(-11, -3, 22, 6);
      ctx.restore();
    } else if (p.kind === 'dust') {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(190, 150, 110, ' + (p.life * 0.5).toFixed(2) + ')';
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.fillStyle = 'rgba(255, 210, 63, ' + p.life.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'float') {
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 210, 63, ' + Math.min(1, p.life * 1.4).toFixed(2) + ')';
      ctx.fillText(p.text, p.x, p.y);
      ctx.textAlign = 'left';
    }
  }
}

// Speed lines at the screen edges when the player is flat out.
export function drawSpeedLines(ctx, player, rng) {
  const ratio = Math.abs(player.speed) / CONFIG.playerMaxSpeed;
  if (ratio < 0.72) return;
  const n = Math.floor((ratio - 0.7) * 40);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) {
    const edge = rng();
    const x = edge < 0.5 ? rng() * 90 : CONFIG.canvasWidth - rng() * 90;
    const y = rng() * CONFIG.canvasHeight;
    const len = 30 + rng() * 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + len);
    ctx.stroke();
  }
  ctx.restore();
}

// Full world frame: ground, track, pads, finish, skid, cars, particles.
export function drawWorld(ctx, game, view) {
  drawGround(ctx, view);
  drawTrackSurface(ctx, game.track);
  drawFinishLine(ctx, game.track);
  drawBoostPads(ctx, game.track, game.time);
  drawParticles(ctx, game.particles);
  const ordered = [...game.race.cars].sort((a, b) => a.y - b.y);
  for (const car of ordered) drawCar(ctx, car);
}
