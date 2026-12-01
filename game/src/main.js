// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, game over and win.
//
// ?seed=N fixes the layout. ?shot=start|play|night|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CRAFT, EVENT_DIVE, EVENT_FLARE, EVENT_HARVEST, EVENT_HIT, EVENT_OVER, EVENT_SCARED, EVENT_WIN } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_CRAFT_BEACON,
  ACTION_CRAFT_MEAL,
  ACTION_CRAFT_OIL,
  ACTION_CRAFT_TANK,
  ACTION_DASH,
  ACTION_EAT,
  ACTION_FLARE,
  ACTION_HARVEST,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_PLACE_BEACON,
  ACTION_REFUEL,
  ACTION_USE_TANK,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;
let best = readBest();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  best = Math.max(best, scene.best);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function announce(text) {
  if (status) status.textContent = text;
}

function playSound(events) {
  if (events & EVENT_HARVEST) audio.harvest();
  if (events & EVENT_CRAFT) audio.craft();
  if (events & EVENT_HIT) audio.hurt();
  if (events & EVENT_FLARE) audio.flare();
  if (events & EVENT_SCARED) audio.screech();
  if (events & EVENT_DIVE) audio.dive();
  if (events & EVENT_WIN) audio.win();
  if (events & EVENT_OVER && !(events & EVENT_WIN)) audio.lose();
}

function stepPlay(actions) {
  const craft = actions & ACTION_CRAFT_TANK ? 'tank'
    : actions & ACTION_CRAFT_BEACON ? 'beacon'
    : actions & ACTION_CRAFT_OIL ? 'oil'
    : actions & ACTION_CRAFT_MEAL ? 'meal'
    : null;
  const events = world.step(STEP, {
    steer: input.steer(),
    harvest: Boolean(actions & ACTION_HARVEST),
    flare: Boolean(actions & ACTION_FLARE),
    dash: Boolean(actions & ACTION_DASH),
    craft,
    useTank: Boolean(actions & ACTION_USE_TANK),
    eat: Boolean(actions & ACTION_EAT),
    refuel: Boolean(actions & ACTION_REFUEL),
    placeBeacon: Boolean(actions & ACTION_PLACE_BEACON),
  }, false);
  playSound(events);
  if (events & EVENT_OVER) {
    screen = world.state.over === 'win' ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(screen === SCREEN_WIN
      ? `The great lamp burns again. Final score ${world.state.score}.`
      : `The light went out on dive ${world.state.dive}. Score ${world.state.score}.`);
  }
}

let last = performance.now();
function frame(now) {
  const actions = input.takeActions();
  if (actions & ACTION_MUTE) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  }
  if (screen === SCREEN_TITLE) {
    if (actions & ACTION_CONFIRM) {
      audio.resume();
      audio.startDrone();
      world.reset();
      screen = SCREEN_PLAY;
      announce('Dive 1 of 7. Cut glow-kelp and feed the great lamp.');
    }
  } else if (screen === SCREEN_PLAY) {
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else {
      let elapsed = Math.min((now - last) / 1000, MAX_FRAME);
      while (elapsed >= STEP) {
        stepPlay(actions);
        elapsed -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    }
  } else if (screen === SCREEN_PAUSED) {
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PLAY;
      announce('Diving.');
    }
  } else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
    if (actions & ACTION_CONFIRM) {
      world.reset();
      screen = SCREEN_PLAY;
      announce('Dive 1 of 7. Cut glow-kelp and feed the great lamp.');
    }
  }
  last = now;
  renderer.draw(world.state, screen, best);
  requestAnimationFrame(frame);
}

// A headless probe for tests: window.__state exposes the live state, and
// ?probe=1 runs 60 seconds of autopilot-free play and reports the vitals.
window.__state = () => ({
  screen,
  score: world.state.score,
  dive: world.state.dive,
  o2: world.state.o2,
  health: world.state.health,
  over: world.state.over,
  fish: world.state.fish.length,
});

if (shot) {
  runShot(shot);
} else {
  announce('TRENCHLIGHT. Press Enter to dive.');
  requestAnimationFrame(frame);
}
