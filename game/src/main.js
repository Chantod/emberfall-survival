// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between title, play,
// paused, game over and win.
//
// ?seed=N fixes the isle. ?shot=day|night|build|dusk (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { STEP, RECIPES, RECIPE_ORDER } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld } from './world.js';
import { createInput, blankIntent } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createHud, hitBuildCard } from './hud.js';
import { buildStructure, canAfford, placementOk, nearestStructure } from './craft.js';
import { unlockAudio, playEvent, toggleMute, updateFireSound } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;
const BEST_KEY = 'emberfall.best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const hud = createHud(canvas);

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
    // Storage can be off: the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.drawWorld(world.state, performance.now() / 1000);
    hud.draw(world.state, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.ui.screen = 'play';
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before dusk.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.stats.nightsSurvived > best) {
      best = world.state.stats.nightsSurvived;
      saveBest(best);
    }
    announce(won ? 'You survived three nights. The isle is yours.' : 'Game over.');
  }

  /** The build menu's clicks: a card selects a recipe, open ground raises it. */
  function handleBuildClick(intent) {
    const state = world.state;
    if (!state.ui.buildOpen) return false;
    const kind = hitBuildCard(intent.clickX, intent.clickY);
    if (kind) {
      state.ui.selected = kind;
      return true;
    }
    const wx = state.camera.x + intent.clickX;
    const wy = state.camera.y + intent.clickY;
    const selected = state.ui.selected;
    if (!canAfford(state, selected)) {
      state.ui.message = `Not enough for a ${RECIPES[selected].name} — gather more.`;
      state.ui.messageT = 2;
      return true;
    }
    if (!placementOk(state, selected, wx, wy)) {
      state.ui.message = 'No room here — find open ground.';
      state.ui.messageT = 2;
      return true;
    }
    const built = buildStructure(state, selected, wx, wy);
    if (built) {
      state.events.push('build');
      state.ui.message = `${RECIPES[selected].name} raised.`;
      state.ui.messageT = 2;
    }
    return true;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const intent = input.read();
    if (intent.mute) {
      const muted = toggleMute();
      world.state.ui.message = muted ? 'Sound off.' : 'Sound on.';
      world.state.ui.messageT = 1.2;
    }
    if (intent.build && screen === SCREEN_PLAY) {
      world.state.ui.buildOpen = !world.state.ui.buildOpen;
    }
    // The ghost follows the mouse while the menu is open.
    if (world.state.ui.buildOpen && screen === SCREEN_PLAY) {
      const wx = world.state.camera.x + intent.mouseX;
      const wy = world.state.camera.y + intent.mouseY;
      world.state.ui.ghost = {
        x: intent.mouseX,
        y: intent.mouseY,
        valid: canAfford(world.state, world.state.ui.selected) && placementOk(world.state, world.state.ui.selected, wx, wy),
      };
    }
    if (intent.click) {
      unlockAudio();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
      else if (screen === SCREEN_PLAY) handleBuildClick(intent);
    }
    if (intent.attack && screen === SCREEN_TITLE) startGame();
    if (intent.restart && (screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    if (intent.pause && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (intent.pause && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }

    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        stepWorld(world.state, STEP, blankIntent(), true);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        stepWorld(world.state, STEP, intent, false);
        accumulator -= STEP;
        if (world.state.over) { endGame(false); break; }
        if (world.state.won) { endGame(true); break; }
      }
    } else {
      accumulator = 0;
    }

    // Sound: one play per event, then the fire's crackle follows the keeper.
    const events = world.state.events;
    while (events.length > 0) playEvent(events.shift());
    const nearFire = nearestStructure(world.state, 'campfire', 280) !== null;
    updateFireSound(nearFire && screen === SCREEN_PLAY);

    renderer.drawWorld(world.state, now / 1000);
    hud.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // For play-testing and screenshots: the live state, reachable from the console.
  window.__game = { state: world.state, world };
  announce('Emberfall Isle. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
