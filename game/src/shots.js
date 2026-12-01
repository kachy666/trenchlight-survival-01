// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the
// real rules forward from a fresh world, steered by an autopilot that swims to
// the nearest kelp, harvests it, flees the fish and breathes at the vents —
// so the frame is what a real game looks like, and the same seed always gives
// the same frame. A couple of fields are then nudged to states the game
// genuinely produces (a fish closing in, a half-empty tank), so the cover
// shows the game at its best, not an empty stretch of water.
import { STEP, VIEW } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;

/** Steer toward a target point; returns the input shape world.step takes. */
function steerTo(state, tx, ty) {
  const d = state.diver;
  const dx = tx - d.x;
  const dy = ty - d.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    steer: { x: Math.abs(dx) > 24 ? dx / len : 0, y: Math.abs(dy) > 24 ? dy / len : 0 },
    harvest: false,
    flare: false,
    dash: false,
    craft: null,
    useTank: false,
    eat: false,
    refuel: false,
    placeBeacon: false,
  };
}

/** The autopilot's read of the world: kelp first, vents when breathless, home when full. */
function autopilot(state) {
  const d = state.diver;
  // Flee a lunging fish: dash away from it.
  for (const f of state.fish) {
    if (f.mode === 'lunge' && Math.hypot(f.x - d.x, f.y - d.y) < 220) {
      const away = { x: d.x - f.x, y: d.y - f.y };
      const len = Math.hypot(away.x, away.y) || 1;
      return { steer: { x: away.x / len, y: away.y / len }, harvest: false, flare: d.fuel > 20, dash: true, craft: null, useTank: false, eat: false, refuel: false, placeBeacon: false };
    }
  }
  // Breathless: swim to the nearest vent.
  if (state.o2 < 32) {
    let vent = null;
    let best = Infinity;
    for (const v of state.vents) {
      const dd = Math.hypot(v.x - d.x, v.y - 40 - d.y);
      if (dd < best) {
        best = dd;
        vent = v;
      }
    }
    if (vent) return steerTo(state, vent.x, vent.y - 50);
  }
  // Quota in hand: swim home to the great lamp and feed it.
  if (state.inv.kelp >= state.quota - state.delivered) {
    const home = steerTo(state, 200, 260);
    if (Math.hypot(d.x - 200, d.y - 260) < 110) home.harvest = true;
    return home;
  }
  // Otherwise: the nearest kelp with fronds left.
  let kelp = null;
  let best = Infinity;
  for (const k of state.kelp) {
    if (k.fronds <= 0) continue;
    const dd = Math.hypot(k.x - d.x, k.y - 30 - d.y);
    if (dd < best) {
      best = dd;
      kelp = k;
    }
  }
  if (kelp) {
    const go = steerTo(state, kelp.x, kelp.y - 30);
    if (best < 70) go.harvest = true;
    return go;
  }
  // Nothing to cut: drift toward the middle of the kelp forest.
  return steerTo(state, 1400, 400);
}

function runSteps(world, seconds, stopOnOver) {
  const limit = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < limit; i += 1) {
    const events = world.step(SAMPLE, autopilot(world.state), true);
    if (stopOnOver && (events & EVENT_OVER)) break;
  }
}

/**
 * Set `world` to the named scene (start, play, night or end) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    // Title: barely swim, so the station and its great lamp stay in frame.
    runSteps(world, 1.5, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // Play for real until the station is relit: the autopilot dives seven
    // times. If it ever dies on the way, the run is still a genuine game
    // over — but the autopilot is built to finish, so expect the win screen.
    for (let dive = 0; dive < 7; dive += 1) {
      runSteps(world, 240, true);
      if (s.over) break;
    }
    if (s.over === 'win') return { screen: SCREEN_WIN, best: s.score };
    return { screen: s.over ? SCREEN_OVER : SCREEN_PLAY, best: s.score };
  }
  if (name === 'night') {
    // Dive into the dark: play a little first so the frame is a real game in
    // progress, then force the abyss-dark phase (a dive that runs long meets
    // it on its own) with fish closing in, and keep swimming while they
    // stalk — so the frame shows the lure-glow and the lamp cone in
    // near-black water.
    runSteps(world, 20, false);
    s.phase = 'dark';
    s.phaseT = 25;
    // No dive can complete in the last few seconds of this scene: empty the
    // diver's hands, so the dark phase survives to the photo.
    s.delivered = 0;
    s.inv.kelp = 0;
    const d = s.diver;
    const names = ['Maw', 'Gnasher', 'Lurejaw'];
    for (let i = 0; i < 3; i += 1) {
      s.fish.push({
        x: d.x + 260 + i * 90,
        y: d.y - 60 + i * 70,
        vx: 0,
        vy: 0,
        mode: 'stalk',
        t: 3,
        biteCd: 0,
        name: names[i],
        wob: i,
      });
    }
    runSteps(world, 4, false);
    return { screen: SCREEN_PLAY, best: s.score };
  }
  // Play: swim out, cut kelp, come back busy — a beacon planted, a fish
  // stalking, the lamp lit, the HUD full.
  runSteps(world, 26, false);
  // Plant a beacon for the photo if the autopilot earned the scrap for one.
  if (s.inv.beacon > 0 && s.beacons.length === 0) {
    s.beacons.push({ x: s.diver.x + 180, y: s.diver.y + 40 });
    s.inv.beacon -= 1;
  }
  // Keep stepping a few seconds at most until the frame is busy: a kelp
  // cluster close to the diver, and a fish or a beacon on screen.
  for (let extra = 0; extra < 12 / SAMPLE; extra += 1) {
    const kelpNear = s.kelp.some((k) => k.fronds > 0 && Math.hypot(k.x - s.diver.x, k.y - 30 - s.diver.y) < 300);
    const fishOnScreen = s.fish.some((f) => Math.abs(f.x - s.diver.x) < VIEW.width / 2);
    if (kelpNear && (fishOnScreen || s.beacons.length > 0 || s.phase === 'light')) break;
    if (world.step(SAMPLE, autopilot(s), true) & EVENT_OVER) break;
  }
  return { screen: SCREEN_PLAY, best: s.score };
}
