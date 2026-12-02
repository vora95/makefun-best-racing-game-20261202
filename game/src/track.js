// Track "Rusthook": a closed Catmull-Rom centerline, its samples, the
// checkpoint ring, the checkered finish line and the boost pads. One file,
// one job: everything about the shape of the road.
import { CONFIG, TRACK_CONTROL_POINTS, BOOST_PAD_FRACTIONS } from './config.js';

const SAMPLES_PER_SEGMENT = 24;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the dense centerline: [{x, y, angle, curve}] where angle is the
// tangent and curve is the local turn rate (radians per sample).
export function buildCenterline() {
  const pts = TRACK_CONTROL_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, angle: 0, curve: 0 });
    }
  }
  const count = samples.length;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    let d = next.angle - prev.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = d;
  }
  return samples;
}

export function buildTrack() {
  const samples = buildCenterline();
  const count = samples.length;
  const halfW = CONFIG.trackHalfWidth;

  // Checkpoints: evenly spaced sample indices around the loop.
  const checkpoints = [];
  for (let c = 0; c < CONFIG.checkpoints; c++) {
    checkpoints.push(Math.floor((c * count) / CONFIG.checkpoints));
  }

  // Boost pads on the racing line.
  const pads = BOOST_PAD_FRACTIONS.map((f) => {
    const idx = Math.floor(f * count) % count;
    const s = samples[idx];
    return { index: idx, x: s.x, y: s.y, angle: s.angle, length: 64, width: 96, lit: 0 };
  });

  // Track bounds for the minimap.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  }

  return {
    samples,
    count,
    halfWidth: halfW,
    checkpoints,
    pads,
    bounds: { minX, minY, maxX, maxY },
    length: count, // progress is measured in samples
  };
}

// Nearest centerline sample to (x, y), searching a window around `hint`
// (cheap because a car moves only a few samples per frame). Falls back to
// a full scan when the hint is stale.
export function nearestSample(track, x, y, hint) {
  const { samples, count } = track;
  let best = hint >= 0 ? hint : 0;
  let bestD = Infinity;
  const window = 48;
  const start = hint >= 0 ? hint - window : 0;
  const end = hint >= 0 ? hint + window : count - 1;
  for (let k = start; k <= end; k++) {
    const i = ((k % count) + count) % count;
    const s = samples[i];
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // If the window search landed far from the hint, the hint was stale.
  if (hint >= 0 && Math.abs(((best - hint + count) % count)) > window - 4 && bestD > 400 * 400) {
    for (let i = 0; i < count; i++) {
      const s = samples[i];
      const dx = s.x - x;
      const dy = s.y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed lateral offset of (x, y) from the centerline at sample `index`:
// positive = left of the direction of travel.
export function lateralOffset(track, index, x, y) {
  const s = track.samples[index];
  const dx = x - s.x;
  const dy = y - s.y;
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return dx * nx + dy * ny;
}

// World position of a point `along` samples ahead of `index`, shifted
// `lateral` px sideways from the centerline.
export function pointOnTrack(track, index, along, lateral) {
  const i = (((index + along) % track.count) + track.count) % track.count;
  const s = track.samples[i];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return { x: s.x + nx * lateral, y: s.y + ny * lateral, angle: s.angle };
}

// Is sample `idx` the finish line (sample 0)?
export function isFinishSample(idx) {
  return idx === 0;
}
