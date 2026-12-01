// The screenshot scenes behind ?shot=day|night|build|dusk. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot,
// so every frame is what a short game really looks like and the same seed always gives
// the same frame. Nothing here draws: the renderer paints the staged world.
import { STEP, DAY_LENGTH, WOLF_HP } from './config.js';
import { stepWorld } from './world.js';
import { buildStructure } from './craft.js';
import { blankIntent } from './input.js';
import { SCREEN_PLAY } from './render.js';

/** Steer toward (tx, ty); gather when close to a resource, swing when a wolf is near. */
function pilot(state, tx, ty, gather) {
  const p = state.player;
  const intent = blankIntent();
  let dx = tx - p.x;
  let dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  let nearestWolf = null;
  let wolfD = 110;
  for (const w of state.wolves) {
    const wd = Math.hypot(w.x - p.x, w.y - p.y);
    if (wd < wolfD) {
      wolfD = wd;
      nearestWolf = w;
    }
  }
  if (nearestWolf && wolfD < 95) {
    dx = nearestWolf.x - p.x;
    dy = nearestWolf.y - p.y;
    intent.attack = true;
  }
  if (d > 26) {
    intent.mx = dx / Math.max(1, d);
    intent.my = dy / Math.max(1, d);
  }
  if (gather) intent.gather = true;
  return intent;
}

function nearestOf(state, kind) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (r.kind !== kind || r.hp <= 0) continue;
    const d = Math.hypot(r.x - state.player.x, r.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

function stepFor(state, seconds, intentFn) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(state, STEP, intentFn(state, i), false);
    if (state.over || state.won) break;
  }
}

function makeWolf(state, x, y) {
  return { x, y, hp: WOLF_HP, biteCd: 0, chewT: 0, chewTarget: null, fleeing: false, angle: 0, stepT: 0 };
}

/** Day: a bright morning, the keeper already chopping at a pine. */
function stageDay(world) {
  const { state } = world;
  world.reset();
  state.clock = DAY_LENGTH * 0.15;
  state.player.inv.wood = 6;
  state.player.inv.stone = 2;
  const tree = nearestOf(state, 'tree');
  // Walk the keeper to a clearing with a pine and a berry bush in frame.
  state.player.x = tree.x - 120;
  state.player.y = tree.y + 90;
  // Play until the keeper is mid-chop on a living tree, so the gather ring shows.
  let elapsed = 0;
  for (let i = 0; i < Math.round(14 / STEP); i += 1) {
    const t = nearestOf(state, 'tree');
    stepWorld(state, STEP, pilot(state, t.x, t.y, true), false);
    elapsed += STEP;
    if (elapsed > 6 && state.player.gatherProg > 0.25) break;
    if (state.over || state.won) break;
  }
  return { screen: SCREEN_PLAY };
}

/** Night: the campfire is lit, three ash-wolves circle its light. */
function stageNight(world) {
  const { state } = world;
  world.reset();
  state.clock = DAY_LENGTH * 0.8;
  state.player.inv.wood = 12;
  state.player.inv.stone = 8;
  state.player.inv.berry = 4;
  state.player.x = 1280;
  state.player.y = 960;
  state.player.hp = 82;
  const fire = buildStructure(state, 'campfire', 1280, 900);
  if (fire) fire.lit = true;
  const px = state.player.x;
  const py = state.player.y;
  state.wolves.push(makeWolf(state, px + 330, py - 190));
  state.wolves.push(makeWolf(state, px - 360, py - 60));
  state.wolves.push(makeWolf(state, px + 120, py + 330));
  state.nightSpawnedForDay = state.day;
  stepFor(state, 4.5, () => pilot(state, 1280, 930, false));
  return { screen: SCREEN_PLAY };
}

/** Build: palisades half-raised around the fire, the build menu open on a third. */
function stageBuild(world) {
  const { state } = world;
  world.reset();
  state.clock = DAY_LENGTH * 0.32;
  state.player.inv.wood = 14;
  state.player.inv.stone = 9;
  state.player.x = 1280;
  state.player.y = 1000;
  buildStructure(state, 'campfire', 1280, 920);
  buildStructure(state, 'palisade', 1200, 880);
  buildStructure(state, 'palisade', 1360, 880);
  state.ui.buildOpen = true;
  state.ui.selected = 'palisade';
  // One more step so the camera settles, then park the ghost on open ground.
  stepFor(state, 0.5, () => blankIntent());
  const gx = state.player.x - state.camera.x + 150;
  const gy = state.player.y - state.camera.y - 60;
  state.ui.ghost = { x: gx, y: gy, valid: true };
  return { screen: SCREEN_PLAY };
}

/** Dusk: ash rain and fog, the keeper coming home with berries and stone. */
function stageDusk(world) {
  const { state } = world;
  world.reset();
  state.clock = DAY_LENGTH * 0.65;
  state.weather.ash = 0.9;
  state.weather.fog = 0.6;
  state.player.inv.berry = 8;
  state.player.inv.stone = 6;
  state.player.inv.wood = 4;
  const bush = nearestOf(state, 'bush');
  state.player.x = bush.x - 200;
  state.player.y = bush.y + 120;
  // Play until the keeper is mid-pick on a berry bush, berries in hand.
  let elapsed = 0;
  for (let i = 0; i < Math.round(9 / STEP); i += 1) {
    const b = nearestOf(state, 'bush');
    stepWorld(state, STEP, pilot(state, b.x, b.y, true), false);
    elapsed += STEP;
    if (elapsed > 3 && state.player.gatherProg > 0.25) break;
    if (state.over || state.won) break;
  }
  return { screen: SCREEN_PLAY };
}

const SCENES = { day: stageDay, night: stageNight, build: stageBuild, dusk: stageDusk };

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  const stage = SCENES[name] || stageDay;
  return stage(world);
}
