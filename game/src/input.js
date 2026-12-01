// Keyboard + mouse, read once per frame into a plain intent object the world steps on.
// The game never reads DOM events anywhere else, so the screenshot autopilot can drive
// the same world by building the same intent object.
import { KEYS } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  const pressed = new Set(); // edge-triggered keys, consumed once per frame

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (!keys.has(event.code)) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  function held(list) {
    return list.some((code) => keys.has(code));
  }
  function hit(list) {
    return list.some((code) => pressed.has(code));
  }

  return {
    mouse,
    /** Build this frame's intent and clear the edge-triggered bits. */
    read() {
      const intent = {
        mx: (held(KEYS.right) ? 1 : 0) - (held(KEYS.left) ? 1 : 0),
        my: (held(KEYS.down) ? 1 : 0) - (held(KEYS.up) ? 1 : 0),
        gather: held(KEYS.gather),
        attack: hit(KEYS.attack),
        build: hit(KEYS.build),
        eatBerry: hit(KEYS.eatBerry),
        eatMeat: hit(KEYS.eatMeat),
        sleep: hit(KEYS.sleep),
        pause: hit(KEYS.pause),
        mute: hit(KEYS.mute),
        restart: hit(KEYS.restart),
        click: mouse.clicked,
        clickX: mouse.clickX,
        clickY: mouse.clickY,
        mouseDown: mouse.down,
        mouseX: mouse.x,
        mouseY: mouse.y,
      };
      pressed.clear();
      mouse.clicked = false;
      return intent;
    },
  };
}

/** A blank intent, for the autopilot and for frames with no input. */
export function blankIntent() {
  return {
    mx: 0, my: 0, gather: false, attack: false, build: false, eatBerry: false,
    eatMeat: false, sleep: false, pause: false, mute: false, restart: false,
    click: false, clickX: 0, clickY: 0, mouseDown: false, mouseX: 0, mouseY: 0,
  };
}
