// TRENCHLIGHT — the simulation. Pure logic, no DOM: the same step runs in the
// browser, in the screenshot stager and in a headless test.
//
// You are the last lamp-keeper of a drowned research station, 600 metres down.
// Each dive: swim out, cut glow-kelp, dodge anglerfish, and bring the quota
// back to the station's great lamp before your oxygen runs out. Seven dives
// relight the station. Light is life: inside lamp or beacon light your oxygen
// drains half as fast and the fish will not enter.
import { CRAFT, DIVER, DIVES_TO_WIN, PHASE, QUOTA_PER_DIVE, SCORE, STATION, VITALS, WORLD } from './config.js';
import { int, pick } from './random.js';

export const EVENT_HARVEST = 1;
export const EVENT_HIT = 2;
export const EVENT_DIVE = 4;
export const EVENT_OVER = 8;
export const EVENT_CRAFT = 16;
export const EVENT_WIN = 32;
export const EVENT_FLARE = 64;
export const EVENT_SCARED = 128;

/** Seabed height at world x: rolling rock, never flat, never a wall. */
export function groundY(x) {
  return 648 + 16 * Math.sin(x * 0.004) + 9 * Math.sin(x * 0.011 + 2);
}

/** Depth in metres at a screen y: the station lamp sits near 100 m, the seabed near 600 m. */
export function depthAt(y) {
  return Math.round(100 + (y / 720) * 500);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

const FISH_NAMES = ['Maw', 'Gnasher', 'Lurejaw', 'Vex', 'Gloomfin', 'Snaggle'];

/**
 * A fresh world. Kelp, scrap, clams, vents and urchins are scattered by the
 * seeded random; the station and its great lamp are always on the left.
 */
export function createWorld(random) {
  const kelp = [];
  for (let i = 0; i < 24; i += 1) {
    const x = 420 + random() * (WORLD.width - 560);
    kelp.push({ x, y: groundY(x) - 8, fronds: 3, regrowT: 0, sway: random() * Math.PI * 2 });
  }
  const scrap = [];
  for (let i = 0; i < 9; i += 1) {
    const x = 420 + random() * (WORLD.width - 520);
    scrap.push({ x, y: groundY(x) - 6, taken: false });
  }
  const clams = [];
  for (let i = 0; i < 4; i += 1) {
    const x = 600 + random() * (WORLD.width - 800);
    clams.push({ x, y: groundY(x) - 4, open: true, reopenT: 0 });
  }
  const vents = [];
  for (let i = 0; i < 4; i += 1) {
    const x = 500 + i * 700 + random() * 260;
    vents.push({ x, y: groundY(x), r: 70 });
  }
  const urchins = [];
  for (let i = 0; i < 10; i += 1) {
    const x = 500 + random() * (WORLD.width - 640);
    urchins.push({ x, y: groundY(x) - 6, r: 14 });
  }
  const plankton = [];
  for (let i = 0; i < 90; i += 1) {
    plankton.push({ x: random() * WORLD.width, y: 80 + random() * 580, r: 1 + random() * 2, tw: random() * Math.PI * 2 });
  }

  const state = {
    time: 0,
    dive: 1,
    phase: 'light',
    phaseT: PHASE.light,
    diver: { x: STATION.lampX + 60, y: 300, vx: 0, vy: 0, face: 1, dashT: 0, dashCd: 0, invulnT: 0, flareT: 0 },
    o2: VITALS.o2Max,
    health: VITALS.healthMax,
    hunger: VITALS.hungerMax,
    fuel: VITALS.fuelMax,
    lampOn: true,
    inv: { kelp: 0, scrap: 0, pearl: 0, tank: 0, oil: 0, meal: 0, beacon: 0 },
    delivered: 0,
    quota: QUOTA_PER_DIVE,
    kelp,
    scrap,
    clams,
    vents,
    urchins,
    plankton,
    beacons: [],
    fish: [],
    fishSpawned: 0,
    score: 0,
    best: 0,
    over: null,
    win: false,
    toast: '',
    toastT: 0,
    flash: 0,
    bubbles: [],
    random,
  };
  return {
    state,
    reset() {
      const fresh = createWorld(state.random).state;
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, fresh);
    },
    step,
  };

  // ---- the step -----------------------------------------------------------
  function step(dt, input, silent) {
    const s = state;
    if (s.over) return 0;
    let events = 0;
    s.time += dt;
    if (s.toastT > 0) s.toastT -= dt;
    if (s.flash > 0) s.flash -= dt;

    // Phase clock: light, then dark, then light again. Dark spawns anglerfish.
    s.phaseT -= dt;
    if (s.phaseT <= 0) {
      if (s.phase === 'light') {
        s.phase = 'dark';
        s.phaseT = PHASE.dark;
        if (!silent) s.toast = 'The abyss goes dark — the anglerfish are hunting';
        s.toastT = 3;
      } else {
        s.phase = 'light';
        s.phaseT = PHASE.light;
        for (const f of s.fish) f.mode = 'flee';
        if (!silent) s.toast = 'Faint light returns from above';
        s.toastT = 2.5;
      }
    }

    const d = s.diver;
    const depth = depthAt(d.y);
    const nearStation = d.x < STATION.x1 + 40 && d.y > 120;
    const inLight = s.lampOn && s.fuel > 0 && (dist(d.x, d.y, STATION.lampX, STATION.lampY) < 280 || s.beacons.some((b) => dist(d.x, d.y, b.x, b.y) < 190));

    // ---- steering ----
    const steer = input.steer || { x: 0, y: 0 };
    const len = Math.hypot(steer.x, steer.y) || 1;
    d.vx += (steer.x / len) * DIVER.accel * dt * (steer.x || steer.y ? 1 : 0);
    d.vy += (steer.y / len) * DIVER.accel * dt * (steer.x || steer.y ? 1 : 0);
    d.vx *= Math.pow(0.12, dt);
    d.vy *= Math.pow(0.12, dt);
    const speed = Math.hypot(d.vx, d.vy);
    const max = DIVER.maxSpeed;
    if (speed > max) {
      d.vx = (d.vx / speed) * max;
      d.vy = (d.vy / speed) * max;
    }
    if (steer.x !== 0) d.face = steer.x > 0 ? 1 : -1;

    // Dash: a burst of speed for a sip of oxygen.
    if (input.dash && d.dashCd <= 0 && s.o2 > DIVER.dashCostO2) {
      d.dashCd = DIVER.dashCooldown;
      d.dashT = 0.28;
      s.o2 -= DIVER.dashCostO2;
      const dx = steer.x !== 0 || steer.y !== 0 ? steer.x / len : d.face;
      const dy = steer.x !== 0 || steer.y !== 0 ? steer.y / len : 0;
      d.vx = dx * DIVER.dashSpeed;
      d.vy = dy * DIVER.dashSpeed;
    }
    if (d.dashCd > 0) d.dashCd -= dt;
    if (d.dashT > 0) d.dashT -= dt;
    if (d.invulnT > 0) d.invulnT -= dt;
    if (d.flareT > 0) d.flareT -= dt;

    d.x = clamp(d.x + d.vx * dt, 24, WORLD.width - 24);
    d.y = clamp(d.y + d.vy * dt, 56, groundY(d.x) - 18);

    // ---- vitals ----
    let drain = VITALS.o2Drain + (depth > 350 ? VITALS.o2DeepDrain : 0);
    if (inLight) drain *= VITALS.o2LightBonus;
    s.o2 -= drain * dt;
    const inVent = s.vents.some((v) => dist(d.x, d.y, v.x, v.y - 40) < v.r);
    if (inVent) s.o2 = Math.min(VITALS.o2Max, s.o2 + VITALS.o2VentRate * dt);
    if (s.o2 <= 0) {
      s.o2 = 0;
      s.health -= VITALS.suffocateDrain * dt;
    }
    s.hunger -= VITALS.hungerDrain * dt;
    if (s.hunger <= 0) {
      s.hunger = 0;
      s.health -= VITALS.starveDrain * dt;
    }
    if (s.lampOn && s.fuel > 0) s.fuel -= VITALS.fuelDrain * dt;
    if (s.fuel <= 0) {
      s.fuel = 0;
      s.lampOn = false;
    }

    // ---- harvest / deliver (E) ----
    if (input.harvest) {
      if (nearStation && s.inv.kelp > 0 && s.delivered < s.quota) {
        const give = Math.min(s.inv.kelp, s.quota - s.delivered);
        s.delivered += give;
        s.inv.kelp -= give;
        s.score += give * SCORE.kelp;
        events |= EVENT_HARVEST;
        if (!silent) {
          s.toast = give > 1 ? `Fed ${give} glow-kelp to the great lamp` : 'Fed glow-kelp to the great lamp';
          s.toastT = 2;
        }
        if (s.delivered >= s.quota) events |= completeDive(s, silent);
      } else {
        const got = harvestNear(s, silent);
        if (got) events |= EVENT_HARVEST;
        else if (!silent && nearStation && s.inv.kelp === 0) {
          s.toast = 'The great lamp is hungry — bring glow-kelp';
          s.toastT = 2;
        }
      }
    }

    // ---- crafting at the workbench (keys 1-4) ----
    const craftKey = input.craft;
    if (craftKey) {
      const atBench = Math.abs(d.x - STATION.workbenchX) < 90 && d.y > 380;
      if (!atBench) {
        if (!silent) {
          s.toast = 'Crafting happens at the station workbench';
          s.toastT = 2;
        }
      } else {
        const made = craft(s, craftKey, silent);
        if (made) events |= EVENT_CRAFT;
      }
    }

    // ---- use items ----
    if (input.useTank) {
      if (s.inv.tank > 0 && s.o2 < VITALS.o2Max) {
        s.inv.tank -= 1;
        s.o2 = Math.min(VITALS.o2Max, s.o2 + VITALS.o2Tank);
        if (!silent) {
          s.toast = 'O2 tank opened — lungs full';
          s.toastT = 2;
        }
      } else if (!silent) {
        s.toast = s.inv.tank > 0 ? 'Oxygen already full' : 'No O2 tank — craft one at the workbench (key 1)';
        s.toastT = 2;
      }
    }
    if (input.eat) {
      if (s.inv.meal > 0) {
        s.inv.meal -= 1;
        s.hunger = Math.min(VITALS.hungerMax, s.hunger + 35);
        s.health = Math.min(VITALS.healthMax, s.health + 8);
        if (!silent) {
          s.toast = 'Kelp meal — warm, salty, alive';
          s.toastT = 2;
        }
      } else if (s.inv.kelp > 0) {
        s.inv.kelp -= 1;
        s.hunger = Math.min(VITALS.hungerMax, s.hunger + 10);
        if (!silent) {
          s.toast = 'Ate raw glow-kelp — it tingles';
          s.toastT = 2;
        }
      } else if (!silent) {
        s.toast = 'Nothing to eat — harvest glow-kelp first';
        s.toastT = 2;
      }
    }
    if (input.refuel) {
      if (s.inv.oil > 0) {
        s.inv.oil -= 1;
        s.fuel = VITALS.fuelMax;
        s.lampOn = true;
        if (!silent) {
          s.toast = 'Lamp refuelled — the light holds';
          s.toastT = 2;
        }
      } else if (!silent) {
        s.toast = 'No lamp oil — craft some at the workbench (key 3)';
        s.toastT = 2;
      }
    }
    if (input.placeBeacon) {
      if (s.inv.beacon > 0 && s.beacons.length < 4) {
        s.inv.beacon -= 1;
        s.beacons.push({ x: d.x, y: d.y });
        if (!silent) {
          s.toast = 'Light beacon planted — the dark keeps its distance here';
          s.toastT = 2;
        }
      } else if (!silent) {
        s.toast = s.beacons.length >= 4 ? 'Four beacons already burning' : 'No beacon — craft one at the workbench (key 2)';
        s.toastT = 2;
      }
    }

    // ---- lamp flare (Space / click): scares the fish, costs fuel ----
    if (input.flare && s.fuel > VITALS.flareFuel && s.lampOn) {
      s.fuel -= VITALS.flareFuel;
      d.flareT = 0.5;
      s.flash = 0.25;
      let scared = 0;
      for (const f of s.fish) {
        if (dist(d.x, d.y, f.x, f.y) < 260) {
          f.mode = 'flee';
          f.t = 3;
          scared += 1;
        }
      }
      if (scared > 0) {
        s.score += scared * SCORE.scared;
        events |= EVENT_SCARED;
      }
      events |= EVENT_FLARE;
    }

    // ---- kelp regrowth, clam reopening ----
    for (const k of s.kelp) {
      if (k.fronds < 3) {
        k.regrowT -= dt;
        if (k.regrowT <= 0) {
          k.fronds = 3;
        }
      }
    }
    for (const c of s.clams) {
      if (!c.open) {
        c.reopenT -= dt;
        if (c.reopenT <= 0) c.open = true;
      }
    }

    // ---- urchins: spiky, stationary, rude ----
    if (d.invulnT <= 0) {
      for (const u of s.urchins) {
        if (dist(d.x, d.y, u.x, u.y) < u.r + DIVER.radius - 4) {
          s.health -= VITALS.urchinDamage;
          d.invulnT = 1;
          d.vy = -160;
          d.vx = d.x < u.x ? -180 : 180;
          events |= EVENT_HIT;
          if (!silent) {
            s.toast = 'Urchin spines!';
            s.toastT = 1.5;
          }
          break;
        }
      }
    }

    // ---- anglerfish ----
    updateFish(s, dt, silent);
    if (d.invulnT <= 0) {
      for (const f of s.fish) {
        if (f.mode === 'lunge' && f.biteCd <= 0 && dist(d.x, d.y, f.x, f.y) < 36) {
          s.health -= VITALS.biteDamage;
          d.invulnT = 1.2;
          f.biteCd = 1.5;
          f.mode = 'stalk';
          d.vx = d.x < f.x ? -260 : 260;
          d.vy = -140;
          events |= EVENT_HIT;
          if (!silent) {
            s.toast = `${f.name} bit you!`;
            s.toastT = 1.5;
          }
        }
      }
    }

    // ---- bubbles from vents (visual, deterministic) ----
    if (s.bubbles.length < 40 && s.random() < 0.25) {
      const v = pick(s.random, s.vents);
      s.bubbles.push({ x: v.x + (s.random() - 0.5) * 30, y: v.y - 6, vy: -(30 + s.random() * 50), r: 1 + s.random() * 2.5, life: 3 });
    }
    for (let i = s.bubbles.length - 1; i >= 0; i -= 1) {
      const b = s.bubbles[i];
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y < 60) s.bubbles.splice(i, 1);
    }

    // ---- death / win ----
    if (s.health <= 0) {
      s.health = 0;
      s.over = s.o2 <= 0 ? 'o2' : 'health';
      events |= EVENT_OVER;
    }
    return events;
  }

  function harvestNear(s, silent) {
    const d = s.diver;
    let best = null;
    let bestD = 78;
    for (const k of s.kelp) {
      if (k.fronds <= 0) continue;
      const dd = dist(d.x, d.y, k.x, k.y - 30);
      if (dd < bestD) {
        bestD = dd;
        best = { kind: 'kelp', item: k };
      }
    }
    for (const p of s.scrap) {
      if (p.taken) continue;
      const dd = dist(d.x, d.y, p.x, p.y);
      if (dd < bestD) {
        bestD = dd;
        best = { kind: 'scrap', item: p };
      }
    }
    for (const c of s.clams) {
      if (!c.open) continue;
      const dd = dist(d.x, d.y, c.x, c.y);
      if (dd < bestD) {
        bestD = dd;
        best = { kind: 'clam', item: c };
      }
    }
    if (!best) return false;
    if (best.kind === 'kelp') {
      best.item.fronds -= 1;
      best.item.regrowT = 30;
      s.inv.kelp += 1;
      s.score += SCORE.kelp;
      if (!silent) {
        s.toast = 'Glow-kelp cut — it hums in your hand';
        s.toastT = 1.5;
      }
    } else if (best.kind === 'scrap') {
      best.item.taken = true;
      s.inv.scrap += 1;
      s.score += SCORE.scrap;
      if (!silent) {
        s.toast = 'Salvaged station scrap';
        s.toastT = 1.5;
      }
    } else {
      best.item.open = false;
      best.item.reopenT = 60;
      s.inv.pearl += 1;
      s.score += SCORE.pearl;
      if (!silent) {
        s.toast = 'A pearl! The trench pays its rent';
        s.toastT = 2;
      }
    }
    return true;
  }

  function craft(s, kind, silent) {
    const recipe = CRAFT[kind];
    if (!recipe) return false;
    if (s.inv.kelp < recipe.kelp || s.inv.scrap < recipe.scrap) {
      if (!silent) {
        const need = [];
        if (recipe.kelp) need.push(`${recipe.kelp} kelp`);
        if (recipe.scrap) need.push(`${recipe.scrap} scrap`);
        s.toast = `${recipe.name} needs ${need.join(' + ')}`;
        s.toastT = 2;
      }
      return false;
    }
    s.inv.kelp -= recipe.kelp;
    s.inv.scrap -= recipe.scrap;
    if (kind === 'tank') s.inv.tank += 1;
    if (kind === 'beacon') s.inv.beacon += 1;
    if (kind === 'oil') s.inv.oil += 1;
    if (kind === 'meal') s.inv.meal += 1;
    if (!silent) {
      s.toast = `${recipe.name} crafted`;
      s.toastT = 1.5;
    }
    return true;
  }

  function completeDive(s, silent) {
    s.score += SCORE.dive;
    if (s.dive >= DIVES_TO_WIN) {
      s.win = true;
      s.over = 'win';
      s.score += SCORE.win;
      if (!silent) {
        s.toast = 'The great lamp burns again!';
        s.toastT = 4;
      }
      return EVENT_WIN | EVENT_OVER;
    }
    s.dive += 1;
    s.delivered = 0;
    s.o2 = VITALS.o2Max;
    s.fuel = VITALS.fuelMax;
    s.lampOn = true;
    s.hunger = VITALS.hungerMax;
    s.phase = 'light';
    s.phaseT = PHASE.light;
    for (const f of s.fish) f.mode = 'flee';
    if (!silent) {
      s.toast = `Dive ${s.dive} of ${DIVES_TO_WIN} — the lamp burns brighter`;
      s.toastT = 3;
    }
    return EVENT_DIVE;
  }

  function updateFish(s, dt, silent) {
    const d = s.diver;
    // Spawn during the dark, up to 2 + dive fish, never more than 6.
    if (s.phase === 'dark') {
      const want = Math.min(6, 2 + s.dive);
      if (s.fish.length < want && s.random() < 0.02) {
        const side = s.random() < 0.5 ? 0 : 1;
        const x = side ? clamp(d.x + 500 + s.random() * 300, 60, WORLD.width - 60) : clamp(d.x - 500 - s.random() * 300, 60, WORLD.width - 60);
        s.fish.push({
          x,
          y: clamp(d.y + (s.random() - 0.5) * 300, 90, 660),
          vx: 0,
          vy: 0,
          mode: 'lurk',
          t: 2 + s.random() * 2,
          biteCd: 0,
          name: FISH_NAMES[int(s.random, 0, FISH_NAMES.length - 1)],
          wob: s.random() * Math.PI * 2,
        });
        s.fishSpawned += 1;
      }
    }
    for (let i = s.fish.length - 1; i >= 0; i -= 1) {
      const f = s.fish[i];
      f.wob += dt * 3;
      if (f.biteCd > 0) f.biteCd -= dt;
      const dd = dist(d.x, d.y, f.x, f.y);
      const diverLit = s.lampOn && s.fuel > 0;
      const nearBeacon = s.beacons.some((b) => dist(f.x, f.y, b.x, b.y) < 200);
      const nearStationLight = dist(f.x, f.y, STATION.lampX, STATION.lampY) < 260;

      if (f.mode === 'flee') {
        f.t -= dt;
        const away = Math.atan2(f.y - d.y, f.x - d.x);
        f.vx += Math.cos(away) * 300 * dt;
        f.vy += Math.sin(away) * 300 * dt;
        if (f.t <= 0) f.mode = 'lurk';
      } else if (nearBeacon || nearStationLight) {
        // Fish will not enter lit water.
        f.mode = 'lurk';
        f.t = 1;
      } else if (f.mode === 'lurk') {
        f.t -= dt;
        f.vx += Math.sin(f.wob) * 20 * dt;
        f.vy += Math.cos(f.wob * 0.7) * 14 * dt;
        if (f.t <= 0 && dd < 340 && diverLit) f.mode = 'stalk';
        else if (f.t <= 0) f.t = 1 + s.random() * 2;
      } else if (f.mode === 'stalk') {
        const a = Math.atan2(d.y - f.y, d.x - f.x);
        const sp = 110 + s.dive * 8;
        f.vx += Math.cos(a) * sp * dt * 2;
        f.vy += Math.sin(a) * sp * dt * 2;
        if (dd < 150) f.mode = 'lunge';
        if (dd > 420 || !diverLit) f.mode = 'lurk';
      } else if (f.mode === 'lunge') {
        const a = Math.atan2(d.y - f.y, d.x - f.x);
        f.vx += Math.cos(a) * 520 * dt;
        f.vy += Math.sin(a) * 520 * dt;
        if (dd > 260) f.mode = 'stalk';
      }
      f.vx *= Math.pow(0.2, dt);
      f.vy *= Math.pow(0.2, dt);
      const fs = Math.hypot(f.vx, f.vy);
      const fmax = f.mode === 'lunge' ? 380 : 170;
      if (fs > fmax) {
        f.vx = (f.vx / fs) * fmax;
        f.vy = (f.vy / fs) * fmax;
      }
      f.x = clamp(f.x + f.vx * dt, 30, WORLD.width - 30);
      f.y = clamp(f.y + f.vy * dt, 70, groundY(f.x) - 14);
      // At dawn the fish melt back into the dark.
      if (s.phase === 'light' && f.mode !== 'flee' && s.random() < 0.002) {
        s.fish.splice(i, 1);
      }
    }
    void silent;
  }
}
