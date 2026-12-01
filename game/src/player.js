// The keeper: movement, gathering, the axe, eating, and sleeping by the shelter.
import {
  PLAYER_SPEED, PLAYER_RADIUS, GATHER_RANGE, CHOP_SECONDS, PICK_SECONDS,
  SWING_SECONDS, SWING_COOLDOWN, AXE_DAMAGE, AXE_RANGE,
  BERRY_FOOD, MEAT_FOOD, WORLD_W, WORLD_H,
} from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestResource(state, range) {
  let best = null;
  let bestD = range;
  for (const r of state.resources) {
    if (r.hp <= 0) continue;
    const d = dist(state.player.x, state.player.y, r.x, r.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, life: 1.4, color });
}

function yieldOf(resource) {
  if (resource.kind === 'tree') return { item: 'wood', amount: 2, label: '+2 Wood' };
  if (resource.kind === 'rock') return { item: 'stone', amount: 2, label: '+2 Stone' };
  return { item: 'berry', amount: 2, label: '+2 Berries' };
}

/** One chop/pick at the resource the player is working on. */
function workResource(state, resource, dt) {
  const p = state.player;
  const seconds = resource.kind === 'bush' ? PICK_SECONDS : CHOP_SECONDS;
  p.gatherProg += dt / seconds;
  p.gatherTarget = resource;
  if (p.gatherProg >= 1) {
    p.gatherProg = 0;
    const y = yieldOf(resource);
    if (resource.kind === 'bush') {
      resource.berries = Math.max(0, resource.berries - 2);
      if (resource.berries === 0) resource.hp = 0; // picked clean; it regrows
    } else {
      resource.hp -= 1;
    }
    p.inv[y.item] += y.amount;
    state.stats.gathered += y.amount;
    addFloat(state, resource.x, resource.y - 30, y.label, '#ffe9a8');
    state.events.push(resource.kind === 'bush' ? 'pickup' : 'chop');
    if (resource.hp <= 0 && resource.kind !== 'bush') {
      addFloat(state, resource.x, resource.y - 52, resource.kind === 'tree' ? 'Tree felled' : 'Rock broken', '#e8f0e4');
    }
  }
}

function swingAxe(state) {
  const p = state.player;
  if (p.swingCd > 0) return;
  p.swing = SWING_SECONDS;
  p.swingCd = SWING_COOLDOWN;
  state.events.push('swing');
  // The axe bites every wolf in front of the keeper, inside its reach.
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > AXE_RANGE + 14) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(ang - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.15) continue;
    w.hp -= AXE_DAMAGE;
    const kx = Math.cos(ang) * 26;
    const ky = Math.sin(ang) * 26;
    w.x += kx;
    w.y += ky;
    addFloat(state, w.x, w.y - 24, `-${AXE_DAMAGE}`, '#ffb3a0');
    state.events.push('hit');
  }
}

function eat(state, item, food) {
  const p = state.player;
  if (p.inv[item] <= 0) return;
  if (p.hunger >= 100) {
    state.ui.message = 'Already full.';
    state.ui.messageT = 1.6;
    return;
  }
  p.inv[item] -= 1;
  p.hunger = Math.min(100, p.hunger + food);
  addFloat(state, p.x, p.y - 30, `+${food} hunger`, '#ffd27a');
  state.events.push('eat');
}

/** Advance the keeper one step. `input` is the intent object from input.js (or the autopilot). */
export function updatePlayer(state, dt, input) {
  const p = state.player;
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
  if (p.swingCd > 0) p.swingCd = Math.max(0, p.swingCd - dt);
  if (p.hurtT > 0) p.hurtT = Math.max(0, p.hurtT - dt);

  // Steering: normalize diagonals, face where we walk.
  let mx = input.mx;
  let my = input.my;
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len;
    my /= len;
    p.facing = Math.atan2(my, mx);
    p.moving = true;
    p.walkT += dt;
  } else {
    p.moving = false;
  }
  let nx = p.x + mx * PLAYER_SPEED * dt;
  let ny = p.y + my * PLAYER_SPEED * dt;
  // Palisades and shelters are solid; campfires are walked around, not through.
  for (const s of state.structures) {
    const r = s.kind === 'campfire' ? 22 : 26;
    const d = dist(nx, ny, s.x, s.y);
    if (d < r + PLAYER_RADIUS && d > 0.01) {
      nx = s.x + ((nx - s.x) / d) * (r + PLAYER_RADIUS);
      ny = s.y + ((ny - s.y) / d) * (r + PLAYER_RADIUS);
    }
  }
  p.x = Math.max(PLAYER_RADIUS + 8, Math.min(WORLD_W - PLAYER_RADIUS - 8, nx));
  p.y = Math.max(PLAYER_RADIUS + 8, Math.min(WORLD_H - PLAYER_RADIUS - 8, ny));

  // Mouse click: gather a nearby resource, or swing toward the click.
  if (input.click) {
    const wx = state.camera.x + input.clickX;
    const wy = state.camera.y + input.clickY;
    let clicked = null;
    for (const r of state.resources) {
      if (r.hp > 0 && dist(wx, wy, r.x, r.y) < 46) clicked = r;
    }
    if (clicked && dist(p.x, p.y, clicked.x, clicked.y) < GATHER_RANGE + 60) {
      p.gatherTarget = clicked;
      p.facing = Math.atan2(clicked.y - p.y, clicked.x - p.x);
    } else {
      p.facing = Math.atan2(wy - p.y, wx - p.x);
      swingAxe(state);
    }
  }
  if (input.attack) swingAxe(state);

  // Gathering: hold E near a resource, or keep working the clicked one.
  const target = nearestResource(state, GATHER_RANGE);
  if (input.gather && target) {
    p.facing = Math.atan2(target.y - p.y, target.x - p.x);
    workResource(state, target, dt);
  } else if (p.gatherTarget && p.gatherTarget.hp > 0 && dist(p.x, p.y, p.gatherTarget.x, p.gatherTarget.y) < GATHER_RANGE && input.mouseDown) {
    workResource(state, p.gatherTarget, dt);
  } else {
    p.gatherProg = 0;
    if (!input.mouseDown) p.gatherTarget = null;
  }

  if (input.eatBerry) eat(state, 'berry', BERRY_FOOD);
  if (input.eatMeat) eat(state, 'meat', MEAT_FOOD);
  // Sleeping is handled in stepWorld (world.js): it jumps the clock, so it lives with the sky.
}
