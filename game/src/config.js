// Lantern Bay Drift: every tuning number, colour and car definition in one place.
// The world is a fixed 2600 x 1800 coastal circuit; the renderer scales the view to
// the window, so no rule below depends on the screen size.
export const WORLD = { width: 2600, height: 1800 };

export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 210;
export const COUNTDOWN_SECONDS = 3;

// Control points of the Lantern Bay Circuit, in world order. track.js smooths them
// with a Catmull-Rom spline into the closed centreline the cars actually follow.
export const TRACK_POINTS = [
  { x: 420, y: 1420 },
  { x: 420, y: 620 },
  { x: 660, y: 360 },
  { x: 1120, y: 300 },
  { x: 1520, y: 390 },
  { x: 1920, y: 310 },
  { x: 2260, y: 560 },
  { x: 2310, y: 1010 },
  { x: 2060, y: 1310 },
  { x: 2110, y: 1560 },
  { x: 1710, y: 1660 },
  { x: 1210, y: 1510 },
  { x: 910, y: 1660 },
  { x: 520, y: 1610 },
];

// Fractions of a lap where a glowing boost pad crosses the road.
export const BOOST_PADS = [0.16, 0.55, 0.86];

// Four cars, four silhouettes and four ways to drive the same circuit.
export const CARS = [
  {
    id: 'comet', name: 'Comet', driver: 'You', colour: '#22d3ee', dark: '#0e7490',
    topSpeed: 620, accel: 430, grip: 3.4, steer: 2.5, drift: 1.0, length: 54, width: 28,
  },
  {
    id: 'ember', name: 'Ember', driver: 'Rin', colour: '#fb923c', dark: '#9a3412',
    topSpeed: 665, accel: 400, grip: 2.9, steer: 2.2, drift: 0.9, length: 58, width: 27,
  },
  {
    id: 'moss', name: 'Moss', driver: 'Sora', colour: '#4ade80', dark: '#166534',
    topSpeed: 590, accel: 460, grip: 4.1, steer: 2.9, drift: 0.8, length: 50, width: 30,
  },
  {
    id: 'violet', name: 'Violet', driver: 'Noa', colour: '#c084fc', dark: '#6b21a8',
    topSpeed: 640, accel: 415, grip: 2.6, steer: 2.7, drift: 1.5, length: 56, width: 28,
  },
];

export const PALETTE = {
  backdrop: '#0b1220',
  grass: '#14532d',
  grassLight: '#166534',
  sand: '#d9c48a',
  water: '#0c4a6e',
  waterLight: '#0369a1',
  asphalt: '#334155',
  asphaltEdge: '#e2e8f0',
  kerbRed: '#dc2626',
  kerbWhite: '#f8fafc',
  centreLine: '#facc15',
  boost: '#22d3ee',
  finishDark: '#111827',
  finishLight: '#f8fafc',
  panel: '#0f172acc',
  panelSolid: '#1e293b',
  text: '#f1f5f9',
  muted: '#94a3b8',
  gold: '#facc15',
  smoke: '#e2e8f0',
  spark: '#fbbf24',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'lantern-bay-drift.best';
export const VIEW = { width: 1280, height: 720 };
