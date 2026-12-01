// Keyboard and pointer input. Held keys steer the diver; one-shot presses
// (start, pause, harvest, craft, use, flare) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted twice.
//
// Keys: WASD / arrows swim · E harvest / deliver · 1-4 craft at the workbench
// (1 O2 tank, 2 beacon, 3 lamp oil, 4 kelp meal) · T use O2 tank · F eat ·
// R refuel lamp · G place beacon · Space lamp flare · Shift dash · P pause ·
// M sound · Enter start/restart · click: flare at the pointer.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_HARVEST = 4;
export const ACTION_FLARE = 8;
export const ACTION_DASH = 16;
export const ACTION_CRAFT_TANK = 32;
export const ACTION_CRAFT_BEACON = 64;
export const ACTION_CRAFT_OIL = 128;
export const ACTION_CRAFT_MEAL = 256;
export const ACTION_USE_TANK = 512;
export const ACTION_EAT = 1024;
export const ACTION_REFUEL = 2048;
export const ACTION_PLACE_BEACON = 4096;
export const ACTION_MUTE = 8192;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

const PRESS = new Map([
  ['KeyE', ACTION_HARVEST],
  ['Space', ACTION_FLARE],
  ['ShiftLeft', ACTION_DASH],
  ['ShiftRight', ACTION_DASH],
  ['Digit1', ACTION_CRAFT_TANK],
  ['Digit2', ACTION_CRAFT_BEACON],
  ['Digit3', ACTION_CRAFT_OIL],
  ['Digit4', ACTION_CRAFT_MEAL],
  ['KeyT', ACTION_USE_TANK],
  ['KeyF', ACTION_EAT],
  ['KeyR', ACTION_REFUEL],
  ['KeyG', ACTION_PLACE_BEACON],
  ['KeyM', ACTION_MUTE],
]);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let pointer = { x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (PRESS.has(event.code)) {
      if (!event.repeat) actions |= PRESS.get(event.code);
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_FLARE;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    /** Steering as {x, y}, each -1, 0 or 1, normalised by the caller. */
    steer() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Last pointer position in canvas CSS pixels (for the flare). */
    pointer() {
      return pointer;
    },
  };
}
