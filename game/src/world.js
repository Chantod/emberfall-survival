// Emberfall Isle: the world's state and its rules, with no drawing and no browser in it.
// step() advances one fixed step from an intent object; the renderer paints what is there.
import {
  WORLD_W, WORLD_H, DAY_LENGTH, NIGHTS_TO_WIN, HUNGER_DRAIN, STARVE_DAMAGE,
  SHELTER_HEAL, FIRE_HEAL, PLAYER_RADIUS,
} from './config.js';
import { createRandom } from './random.js';
import { updatePlayer, dist } from './player.js';
import { updateWolves, spawnWolves } from './wolves.js';
import { updateSky, isNight, isDusk, wolvesForNight } from './night.js';
import { nearestStructure } from './craft.js';

export { isNight, isDusk } from './night.js';

function scatter(rng, count, margin, minGap, placed) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(margin, WORLD_W - margin);
    const y = rng.range(margin + 140, WORLD_H - margin); // keep the volcano's slope clear
    let ok = true;
    for (const p of placed) {
      if (dist(x, y, p.x, p.y) < minGap) { ok = false; break; }
    }
    if (ok) {
      out.push({ x, y });
      placed.push({ x, y });
    }
  }
  return out;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const placed = [{ x: WORLD_W / 2, y: WORLD_H / 2 }]; // the keeper's clearing
  const state = {
    seed,
    rng,
    clock: DAY_LENGTH * 0.12, // a bright morning, just after sunrise
    day: 1,
    fireT: 0,
    weather: { ash: 0.25, fog: 0.3, fogDrift: 0 },
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2 + 40, facing: -Math.PI / 2, moving: false, walkT: 0,
      hp: 100, hunger: 100, swing: 0, swingCd: 0, hurtT: 0,
      gatherProg: 0, gatherTarget: null,
      inv: { wood: 0, stone: 0, berry: 0, meat: 0 },
    },
    resources: [],
    structures: [],
    wolves: [],
    particles: [],
    floats: [],
    decor: [],
    ui: { buildOpen: false, selected: 'campfire', ghost: { x: 0, y: 0, valid: false }, message: '', messageT: 0, screen: 'title' },
    stats: { gathered: 0, built: 0, wolvesSlain: 0, nightsSurvived: 0 },
    events: [],
    camera: { x: 0, y: 0 },
    nightSpawnedForDay: 0,
    over: false,
    won: false,
  };

  for (const p of scatter(rng, 46, 90, 130, placed)) {
    state.resources.push({ kind: 'tree', x: p.x, y: p.y, hp: 3, maxHp: 3, size: rng.range(0.85, 1.2), lean: rng.range(-0.08, 0.08) });
  }
  for (const p of scatter(rng, 26, 90, 150, placed)) {
    state.resources.push({ kind: 'rock', x: p.x, y: p.y, hp: 3, maxHp: 3, size: rng.range(0.8, 1.25), rot: rng.range(0, Math.PI) });
  }
  for (const p of scatter(rng, 20, 90, 170, placed)) {
    state.resources.push({ kind: 'bush', x: p.x, y: p.y, hp: 1, maxHp: 1, berries: 6, size: rng.range(0.85, 1.15) });
  }
  for (let i = 0; i < 260; i += 1) {
    state.decor.push({
      kind: rng.pick(['tuft', 'tuft', 'tuft', 'flower', 'pebble', 'ashpatch']),
      x: rng.range(40, WORLD_W - 40), y: rng.range(180, WORLD_H - 40),
      r: rng.range(3, 9), rot: rng.range(0, Math.PI * 2),
    });
  }
  // The volcano that names the isle: a smoking cone on the northern slope.
  state.volcano = { x: WORLD_W / 2, y: 130 };

  function reset() {
    const fresh = createWorld(seed).state;
    for (const key of Object.keys(state)) state[key] = fresh[key];
    state.ui.screen = 'play';
  }

  return { state, reset };
}

/** Drift embers off the volcano and ash out of the sky. */
function spawnAmbient(state, dt) {
  const v = state.volcano;
  if (state.rng.next() < dt * 6) {
    state.particles.push({
      kind: 'ember', x: v.x + state.rng.range(-70, 70), y: v.y + state.rng.range(-20, 30),
      vx: state.rng.range(-8, 8), vy: state.rng.range(-34, -14), life: state.rng.range(2, 4), size: state.rng.range(1.5, 3.5),
    });
  }
  if (state.rng.next() < dt * 30 * state.weather.ash) {
    state.particles.push({
      kind: 'ash', x: state.camera.x + state.rng.range(0, 1280), y: state.camera.y - 10,
      vx: state.rng.range(-14, 6), vy: state.rng.range(26, 60), life: state.rng.range(3, 6), size: state.rng.range(1, 2.4),
    });
  }
  for (const s of state.structures) {
    if (s.kind === 'campfire' && state.rng.next() < dt * 14) {
      state.particles.push({
        kind: 'spark', x: s.x + state.rng.range(-8, 8), y: s.y - 4,
        vx: state.rng.range(-6, 6), vy: state.rng.range(-46, -20), life: state.rng.range(0.5, 1.1), size: state.rng.range(1.5, 3),
      });
    }
  }
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  for (let i = state.floats.length - 1; i >= 0; i -= 1) {
    const f = state.floats[i];
    f.y -= 22 * dt;
    f.life -= dt;
    if (f.life <= 0) state.floats.splice(i, 1);
  }
}

function updateNeeds(state, dt) {
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.hp -= STARVE_DAMAGE * dt;
    if (state.rng.next() < dt * 0.5) state.events.push('starve');
  }
  // A fed keeper mends by the fire, faster under a roof.
  if (p.hunger > 40 && p.hp < 100) {
    const shelter = nearestStructure(state, 'shelter', 110);
    const fire = nearestStructure(state, 'campfire', 200);
    if (shelter) p.hp = Math.min(100, p.hp + SHELTER_HEAL * dt);
    else if (fire) p.hp = Math.min(100, p.hp + FIRE_HEAL * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.over = true;
    state.events.push('lose');
  }
}

/**
 * One fixed step of the living game. `input` is the intent object; `harmless` steps the
 * backdrop behind the title screen (the clock turns, nothing can hurt the keeper).
 */
export function stepWorld(state, dt, input, harmless) {
  const turn = updateSky(state, dt);
  if (turn === 'dusk') {
    state.events.push('dusk');
    state.ui.message = 'Dusk — the ash-wolves wake soon. Get to your fire.';
    state.ui.messageT = 4;
  }
  if (turn === 'night' && !harmless) {
    state.nightSpawnedForDay = state.day;
    spawnWolves(state, wolvesForNight(state.day));
    state.ui.message = `Night ${state.day} — they are coming.`;
    state.ui.messageT = 4;
  }
  if (turn === 'dawn' && !harmless) {
    state.stats.nightsSurvived += 1;
    for (const w of state.wolves) w.fleeing = true;
    state.events.push('dawn');
    if (state.stats.nightsSurvived >= NIGHTS_TO_WIN) {
      state.won = true;
      state.events.push('win');
    } else {
      state.ui.message = `Dawn of day ${state.day} — you survived the night.`;
      state.ui.messageT = 4;
    }
  }
  // Bushes grow their berries back, one at a time.
  for (const r of state.resources) {
    if (r.kind === 'bush' && r.berries < 6) {
      r.regrow = (r.regrow ?? 0) + dt;
      if (r.regrow > 22) {
        r.regrow = 0;
        r.berries += 1;
        if (r.berries > 0) r.hp = 1;
      }
    }
  }
  spawnAmbient(state, dt);
  updateParticles(state, dt);
  if (state.ui.messageT > 0) state.ui.messageT -= dt;

  if (harmless) {
    // Title backdrop: the keeper idles by the clearing while the isle breathes.
    state.player.walkT += dt * 0.2;
    return;
  }
  if (state.over || state.won) return;

  // Sleeping through the night: jump to dawn, pay for it in hunger.
  if (input.sleep) {
    const shelter = nearestStructure(state, 'shelter', 110);
    if (!shelter) {
      state.ui.message = 'Sleep needs a shelter nearby.';
      state.ui.messageT = 1.6;
    } else if (!isNight(state) && !isDusk(state)) {
      state.ui.message = 'Sleep is for the night — the isle is safe for now.';
      state.ui.messageT = 1.6;
    } else {
      const phase = (state.clock % DAY_LENGTH) / DAY_LENGTH;
      const jump = (1 - phase + 0.02) * DAY_LENGTH;
      state.clock += jump;
      state.player.hunger = Math.max(0, state.player.hunger - 25);
      for (const w of state.wolves) w.fleeing = true;
      state.stats.nightsSurvived += 1;
      state.events.push('sleep');
      if (state.stats.nightsSurvived >= NIGHTS_TO_WIN) {
        state.won = true;
        state.events.push('win');
      } else {
        state.ui.message = 'You wake at dawn, stiff and hungry.';
        state.ui.messageT = 3;
      }
    }
  }

  updatePlayer(state, dt, input);
  updateWolves(state, dt, isNight(state));
  updateNeeds(state, dt);

  // The camera follows the keeper, clamped to the isle.
  const p = state.player;
  state.camera.x = Math.max(0, Math.min(WORLD_W - 1280, p.x - 640));
  state.camera.y = Math.max(0, Math.min(WORLD_H - 800, p.y - 400));
}
