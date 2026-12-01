// Day, night and weather: the clock that makes the isle safe by day and hungry by night.
import { DAY_LENGTH, DAY_PHASE, DUSK_PHASE, DAWN_PHASE } from './config.js';

/** 0..1 through the current day. 0 is sunrise, DAY_PHASE sunset, DUSK_PHASE dark. */
export function phaseOf(state) {
  return (state.clock % DAY_LENGTH) / DAY_LENGTH;
}

export function isNight(state) {
  const p = phaseOf(state);
  return p >= DUSK_PHASE && p < DAWN_PHASE;
}

export function isDusk(state) {
  const p = phaseOf(state);
  return p >= DAY_PHASE && p < DUSK_PHASE;
}

export function isDay(state) {
  return !isNight(state) && !isDusk(state);
}

/** 0 in full daylight, 1 in the deep night — drives the lighting overlay and the HUD dial. */
export function darknessOf(state) {
  const p = phaseOf(state);
  if (p < DAY_PHASE) return 0;
  if (p < DUSK_PHASE) return (p - DAY_PHASE) / (DUSK_PHASE - DAY_PHASE) * 0.55;
  if (p < DAWN_PHASE) return 0.55 + ((p - DUSK_PHASE) / (DAWN_PHASE - DUSK_PHASE)) * 0.4;
  return 0.95 * (1 - (p - DAWN_PHASE) / (1 - DAWN_PHASE));
}

/** Advance the clock and weather; returns 'dusk' | 'night' | 'dawn' when the sky turns. */
export function updateSky(state, dt) {
  const before = phaseOf(state);
  state.clock += dt;
  const after = phaseOf(state);
  state.day = Math.floor(state.clock / DAY_LENGTH) + 1;

  // Ash rain thickens toward dusk and night; fog breathes in and out slowly.
  const targetAsh = isNight(state) ? 0.55 : isDusk(state) ? 0.9 : 0.25;
  const targetFog = isNight(state) ? 0.55 : 0.3;
  state.weather.ash += (targetAsh - state.weather.ash) * Math.min(1, dt * 0.2);
  state.weather.fog += (targetFog - state.weather.fog) * Math.min(1, dt * 0.1);
  state.weather.fogDrift += dt * 6;
  state.fireT += dt;

  if (before < DAY_PHASE && after >= DAY_PHASE) return 'dusk';
  if (before < DUSK_PHASE && after >= DUSK_PHASE) return 'night';
  if (before < DAWN_PHASE && after >= DAWN_PHASE) return 'dawn';
  return null;
}

/** How many wolves the coming night sends: the isle gets hungrier every night. */
export function wolvesForNight(day) {
  return 1 + day;
}
