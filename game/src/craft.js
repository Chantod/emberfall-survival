// Crafting and building: recipes, costs, and where a structure may stand.
import { RECIPES } from './config.js';

export function canAfford(state, kind) {
  const r = RECIPES[kind];
  const inv = state.player.inv;
  return inv.wood >= r.wood && inv.stone >= r.stone && inv.berry >= r.berry && inv.meat >= r.meat;
}

export function payFor(state, kind) {
  const r = RECIPES[kind];
  const inv = state.player.inv;
  inv.wood -= r.wood;
  inv.stone -= r.stone;
  inv.berry -= r.berry;
  inv.meat -= r.meat;
}

/** A structure may stand on open ground: not on a resource, not on another structure. */
export function placementOk(state, kind, x, y) {
  if (x < 60 || y < 60 || x > 2500 || y > 1860) return false;
  for (const res of state.resources) {
    if (Math.hypot(res.x - x, res.y - y) < 70) return false;
  }
  for (const s of state.structures) {
    if (Math.hypot(s.x - x, s.y - y) < (kind === 'palisade' ? 52 : 84)) return false;
  }
  if (Math.hypot(state.player.x - x, state.player.y - y) < 46) return false;
  return true;
}

/** Spend the cost and raise the structure. Returns the structure, or null when it cannot stand. */
export function buildStructure(state, kind, x, y) {
  if (!canAfford(state, kind) || !placementOk(state, kind, x, y)) return null;
  payFor(state, kind);
  const s = { kind, x, y, hp: kind === 'palisade' ? 40 : 100, lit: kind === 'campfire', flicker: Math.random() * 10 };
  state.structures.push(s);
  state.stats.built += 1;
  return s;
}

/** Nearest structure of a kind within `range` of the player, or null. */
export function nearestStructure(state, kind, range) {
  let best = null;
  let bestD = range;
  for (const s of state.structures) {
    if (kind && s.kind !== kind) continue;
    const d = Math.hypot(s.x - state.player.x, s.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}
