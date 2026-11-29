// config.js — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600, toolbarY: 624 };
export const STEP = 1 / 60; // fixed simulation step, 60 updates a second
export const GRID = 20; // snap-to-grid spacing in build mode
export const GRAVITY = 1500;

export const PALETTE = {
  skyTop: '#232c3d',
  skyBottom: '#141a26',
  ground: '#3a2f22',
  groundTop: '#5b4a33',
  cliff: '#4a4038',
  cliffTop: '#6b5a44',
  wood: '#c98f2e', // amber timber
  woodDark: '#8a5f16',
  steel: '#7d94a8', // blue-grey steel
  steelDark: '#4a5f73',
  rope: '#e8dcc0', // cream rope
  hazard: '#f5c518', // hazard yellow
  hazardDark: '#8a6d00',
  toolbar: '#20242e',
  toolbarEdge: '#f5c518',
  text: '#f4f6f8',
  muted: '#9aa4b2',
  score: '#ffd94a',
  goal: '#7ee081',
  danger: '#ff5a4e',
  dust: '#b8a88a',
  panel: '#262c39',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Beam / rope tuning. breakStrain is the strain (stretch / rest length) at
// which a link snaps; stress shown to the player is strain / breakStrain.
export const LINK = {
  wood: { stiff: 1.0, breakStrain: 0.10, maxLen: 340 },
  steel: { stiff: 1.0, breakStrain: 0.16, maxLen: 300 },
  rope: { stiff: 0.9, breakStrain: 0.30, maxLen: 420 },
};

export const WHEEL = { radius: 20, drive: 260 };
export const THRUSTER = { force: 2600, fuel: Infinity };
export const CRATE = { size: 34, heavy: 0.32 }; // invMass scale: crates are heavy
export const KEG = { radius: 170, impulse: 1150 };

export const CHALLENGES = {
  bridge: {
    name: 'BRIDGE THE GAP',
    goal: 'Span the gap, then survive the crate load test. Hold 2 of 3 crates to win.',
    hint: 'Wood beams + triangle trusses. Press TEST to drop the crates.',
  },
  tower: {
    name: 'TOWER SHAKE',
    goal: 'Build the tallest tower on the pad, then survive the shake test.',
    hint: 'Wide base, cross-bracing, steel at the bottom. Press TEST to shake it.',
  },
  rover: {
    name: 'ROVER RUN',
    goal: 'Build a wheeled rover, drive it to the yellow flag on the far cliff.',
    hint: 'Wheels + beams + a thruster for the jump. Press PLAY to drive.',
  },
};

export const BEST_KEY = 'yardworks.best';
