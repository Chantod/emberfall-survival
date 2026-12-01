// Emberfall Isle — tuning constants, recipes and key bindings.
// One place for every number the rest of the game reads, so balancing is a one-file job.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2560;
export const WORLD_H = 1920;
export const STEP = 1 / 60;

export const DAY_LENGTH = 150; // seconds per full day
export const DAY_PHASE = 0.6; // phase < this: daylight
export const DUSK_PHASE = 0.7; // DAY_PHASE..DUSK_PHASE: dusk
export const DAWN_PHASE = 0.97; // DUSK_PHASE..DAWN_PHASE: night, then dawn
export const NIGHTS_TO_WIN = 3;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 16;

export const GATHER_RANGE = 82;
export const CHOP_SECONDS = 0.7;
export const PICK_SECONDS = 0.5;
export const SWING_SECONDS = 0.28;
export const SWING_COOLDOWN = 0.45;
export const AXE_DAMAGE = 12;
export const AXE_RANGE = 88;

export const WOLF_HP = 30;
export const WOLF_SPEED = 122;
export const WOLF_BITE_DAMAGE = 8;
export const WOLF_BITE_COOLDOWN = 1.1;
export const WOLF_MEAT_DROP = 2;
export const FIRE_REPEL_RADIUS = 240;

export const CAMPFIRE_LIGHT = 280;
export const LANTERN_LIGHT = 150;

export const HUNGER_DRAIN = 100 / (DAY_LENGTH * 1.6); // ~0.42/s: a full belly lasts most of a day
export const STARVE_DAMAGE = 2; // hp per second while hunger is 0
export const SHELTER_HEAL = 2; // hp per second near a shelter while fed
export const FIRE_HEAL = 0.6; // hp per second near a lit campfire while fed

export const BERRY_FOOD = 25;
export const MEAT_FOOD = 40;

export const RECIPES = {
  campfire: { name: 'Campfire', key: '1', wood: 5, stone: 3, berry: 0, meat: 0, desc: 'Warm light that holds the ash-wolves back.' },
  palisade: { name: 'Palisade', key: '2', wood: 4, stone: 0, berry: 0, meat: 0, desc: 'A stout stake wall. Wolves must chew through it.' },
  shelter: { name: 'Shelter', key: '3', wood: 8, stone: 4, berry: 0, meat: 0, desc: 'Rest inside to heal — or sleep through the night.' },
};
export const RECIPE_ORDER = ['campfire', 'palisade', 'shelter'];

export const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  gather: ['KeyE'],
  attack: ['Space'],
  build: ['KeyB'],
  eatBerry: ['Digit1'],
  eatMeat: ['Digit2'],
  sleep: ['KeyR'],
  pause: ['KeyP', 'Escape'],
  mute: ['KeyM'],
  restart: ['KeyR'],
};
