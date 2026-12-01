// Ash-wolves: the night's threat. They stalk the keeper, shy from campfire light,
// chew through palisades, and flee at dawn.
import { WOLF_HP, WOLF_SPEED, WOLF_BITE_DAMAGE, WOLF_BITE_COOLDOWN, WOLF_MEAT_DROP, FIRE_REPEL_RADIUS, WORLD_W, WORLD_H } from './config.js';
import { dist } from './player.js';

function nearestFire(state, x, y) {
  let best = Infinity;
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    best = Math.min(best, dist(x, y, s.x, s.y));
  }
  return best;
}

/** Send the night's pack in from the dark edge of the isle. */
export function spawnWolves(state, count) {
  const p = state.player;
  for (let i = 0; i < count; i += 1) {
    const side = state.rng.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = state.rng.range(80, WORLD_W - 80); y = 80; }
    else if (side === 1) { x = state.rng.range(80, WORLD_W - 80); y = WORLD_H - 80; }
    else if (side === 2) { x = 80; y = state.rng.range(80, WORLD_H - 80); }
    else { x = WORLD_W - 80; y = state.rng.range(80, WORLD_H - 80); }
    // Never drop one on top of the keeper.
    if (dist(x, y, p.x, p.y) < 420) {
      x = Math.max(80, Math.min(WORLD_W - 80, p.x + (p.x < WORLD_W / 2 ? 520 : -520)));
      y = Math.max(80, Math.min(WORLD_H - 80, p.y + (p.y < WORLD_H / 2 ? 420 : -420)));
    }
    state.wolves.push({ x, y, hp: WOLF_HP, biteCd: 0, chewT: 0, chewTarget: null, fleeing: false, angle: 0, stepT: state.rng.range(0, 0.5) });
  }
  state.events.push('howl');
}

/** One step for every wolf. Returns nothing; deaths and bites go on the event list. */
export function updateWolves(state, dt, night) {
  const p = state.player;
  for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
    const w = state.wolves[i];
    if (w.hp <= 0) {
      state.wolves.splice(i, 1);
      state.stats.wolvesSlain += 1;
      p.inv.meat += WOLF_MEAT_DROP;
      state.floats.push({ x: w.x, y: w.y - 26, text: `+${WOLF_MEAT_DROP} Meat`, life: 1.6, color: '#ffb3a0' });
      state.events.push('wolfDie');
      continue;
    }
    if (w.biteCd > 0) w.biteCd -= dt;
    w.stepT += dt;
    if (w.fleeing || !night) {
      // Dawn breaks the pack: run for the treeline and vanish.
      const tx = w.x < WORLD_W / 2 ? -60 : WORLD_W + 60;
      const ang = Math.atan2(w.y - (WORLD_H / 2), tx - w.x);
      w.x += Math.cos(ang) * WOLF_SPEED * 1.5 * dt;
      w.y += Math.sin(Math.atan2(WORLD_H / 2 - w.y, tx - w.x)) * WOLF_SPEED * 1.5 * dt;
      w.angle = Math.atan2(WORLD_H / 2 - w.y, tx - w.x);
      if (w.x < -40 || w.x > WORLD_W + 40) state.wolves.splice(i, 1);
      continue;
    }
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const dFire = nearestFire(state, w.x, w.y);
    const fireBetween = nearestFire(state, p.x, p.y) < FIRE_REPEL_RADIUS;
    let tx = p.x;
    let ty = p.y;
    if (dFire < FIRE_REPEL_RADIUS && fireBetween) {
      // Circle the firelight at a wary distance, waiting for the keeper to stray.
      const ang = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.35;
      tx = p.x + Math.cos(ang) * (FIRE_REPEL_RADIUS + 30);
      ty = p.y + Math.sin(ang) * (FIRE_REPEL_RADIUS + 30);
    }
    const ang = Math.atan2(ty - w.y, tx - w.x);
    w.angle = ang;
    // Palisades block the path: chew through them.
    let blocked = null;
    for (const s of state.structures) {
      if (s.kind !== 'palisade') continue;
      if (dist(w.x + Math.cos(ang) * 20, w.y + Math.sin(ang) * 20, s.x, s.y) < 34) blocked = s;
    }
    if (blocked) {
      w.chewT += dt;
      w.chewTarget = blocked;
      if (w.chewT > 0.8) {
        w.chewT = 0;
        blocked.hp -= 5;
        state.events.push('chew');
        if (blocked.hp <= 0) {
          state.structures.splice(state.structures.indexOf(blocked), 1);
          state.events.push('break');
        }
      }
      continue;
    }
    w.chewT = 0;
    w.chewTarget = null;
    const step = WOLF_SPEED * dt;
    const d = dist(w.x, w.y, tx, ty);
    if (d > 34) {
      w.x += (Math.cos(ang) * Math.min(step, d));
      w.y += (Math.sin(ang) * Math.min(step, d));
    }
    if (dPlayer < 46 && w.biteCd <= 0) {
      w.biteCd = WOLF_BITE_COOLDOWN;
      p.hp -= WOLF_BITE_DAMAGE;
      p.hurtT = 0.5;
      state.floats.push({ x: p.x, y: p.y - 30, text: `-${WOLF_BITE_DAMAGE}`, life: 1.2, color: '#ff6b5e' });
      state.events.push('hurt');
    }
  }
}
