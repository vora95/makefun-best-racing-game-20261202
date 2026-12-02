// RUSTLINE RALLY — tuning constants. One file, one job: every number the
// game balances on lives here so a tune never touches game logic.
export const CONFIG = {
  // World + canvas
  worldWidth: 3200,
  worldHeight: 2200,
  canvasWidth: 1280,
  canvasHeight: 720,

  // Track "Rusthook"
  trackHalfWidth: 76,
  wallMargin: 20,
  checkpoints: 8,
  totalLaps: 3,

  // Player car
  playerAccel: 470,
  playerMaxSpeed: 525,
  playerBrake: 760,
  playerReverseMax: 150,
  steerRate: 2.7,
  driftSteerBoost: 1.75,
  offTrackDrag: 0.42,
  wallSpeedKeep: 0.55,

  // Speed readout: px/s -> km/h shown on the HUD
  speedToKmh: 0.36,

  // Boost pads
  boostKick: 270,
  boostTime: 1.2,
  boostCooldown: 2.0,

  // Drift scoring
  cleanDriftMinTime: 0.8,
  cleanDriftBonus: 50,

  // Countdown
  countStepSeconds: 0.8,

  // Camera
  zoomNear: 1.0,
  zoomFar: 0.8,

  // Palette: dusty dusk — dark slate asphalt, rust orange, dusty red ground
  colors: {
    ground: '#6b4a38',
    groundDark: '#5d3f30',
    asphalt: '#23262e',
    asphaltEdge: '#f2ede4',
    rustLine: '#e85d1f',
    player: '#19d3ff',
    amber: '#ff9f1c',
    magenta: '#ff3da6',
    boostPad: '#ff7a1a',
    hudBg: 'rgba(12, 14, 20, 0.78)',
    hudText: '#f5f1e8',
    hudAccent: '#e85d1f',
  },
};

// The "Rusthook" centerline, as control points for a closed Catmull-Rom
// loop. Long bottom straight, a tight hairpin top-right, an S in the
// middle, a wide sweeper top-left. Y grows downwards.
export const TRACK_CONTROL_POINTS = [
  [600, 1750],
  [2300, 1750],
  [2750, 1650],
  [2900, 1200],
  [2750, 800],
  [2300, 700],
  [1950, 950],
  [1550, 750],
  [1100, 700],
  [650, 850],
  [450, 1200],
  [500, 1550],
];

// Boost pads sit on the racing line: sample fractions along the loop.
export const BOOST_PAD_FRACTIONS = [0.12, 0.45, 0.78];

// Rival definitions: same track, different handling. Amber is quick on the
// straights and wide in the corners; Magenta is slower on the straights
// and tight in the corners.
export const RIVAL_DEFS = [
  { name: 'AMBER', color: '#ff9f1c', maxSpeed: 500, accel: 400, cornerFactor: 0.78, lane: -26 },
  { name: 'MAGENTA', color: '#ff3da6', maxSpeed: 462, accel: 435, cornerFactor: 0.95, lane: 26 },
];

export const PLAYER_DEF = { name: 'YOU', color: '#19d3ff' };
