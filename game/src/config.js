// TRENCHLIGHT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. The world is a
// 3200-unit slice of trench wall: the drowned research station on the left,
// open water and a glow-kelp forest to the right, the seabed below.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3200, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seven dives to relight the station's great lamp. One dive = one quota of kelp. */
export const DIVES_TO_WIN = 7;
export const QUOTA_PER_DIVE = 6;

/** The dive clock: surface light filters down, then the abyss goes dark. */
export const PHASE = { light: 45, dark: 30 };

export const DIVER = {
  radius: 16,
  accel: 1500,
  maxSpeed: 250,
  dashSpeed: 520,
  dashCostO2: 2,
  dashCooldown: 1.2,
};

export const VITALS = {
  o2Max: 100,
  o2Drain: 0.5, // per second, at shallow depth
  o2DeepDrain: 0.45, // extra per second below 350 m
  o2LightBonus: 0.5, // drain multiplier inside lamp/beacon light
  o2VentRate: 45, // per second inside a vent's bubble column
  o2Tank: 55,
  healthMax: 100,
  hungerMax: 100,
  hungerDrain: 0.45,
  starveDrain: 4, // health per second at hunger 0
  suffocateDrain: 8, // health per second at oxygen 0
  fuelMax: 100,
  fuelDrain: 0.7,
  flareFuel: 6,
  biteDamage: 18,
  urchinDamage: 8,
};

export const CRAFT = {
  // [kelp, scrap] — pressed at the station workbench, keys 1-4.
  tank: { kelp: 2, scrap: 1, name: 'O2 tank' },
  beacon: { kelp: 2, scrap: 2, name: 'Light beacon' },
  oil: { kelp: 3, scrap: 0, name: 'Lamp oil' },
  meal: { kelp: 2, scrap: 0, name: 'Kelp meal' },
};

export const SCORE = { kelp: 25, scrap: 15, pearl: 250, scared: 40, dive: 500, win: 2000 };

export const STATION = { x0: 40, x1: 360, lampX: 200, lampY: 250, workbenchX: 300 };

export const PALETTE = {
  abyssTop: '#06263e',
  abyssMid: '#031525',
  abyssDeep: '#00060f',
  water: '#0a2f4a',
  rock: '#0d1b28',
  rockEdge: '#1d3a52',
  kelp: '#2ee6a8',
  kelpGlow: '#37f2d4',
  lamp: '#ffc46b',
  lampGlow: 'rgba(255,196,107,0.35)',
  o2: '#4fd8ff',
  health: '#ff6b6b',
  hunger: '#ffb454',
  fuel: '#ffd94d',
  diver: '#d7e8ff',
  suit: '#3f6d8e',
  fish: '#0a0f16',
  lure: '#ff5d8f',
  teeth: '#e8f4ff',
  pearl: '#f4ecff',
  text: '#eaf6ff',
  muted: '#8fb3cc',
  panel: 'rgba(2,12,24,0.72)',
  panelEdge: 'rgba(120,200,255,0.25)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'trenchlight.best';
