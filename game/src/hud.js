// The HUD and the screens: health, hunger, the day dial, the inventory, the build menu,
// and the title / pause / game-over / win panels — all drawn in the same ink as the world.
import { VIEW_W, VIEW_H, RECIPES, RECIPE_ORDER, NIGHTS_TO_WIN } from './config.js';
import { phaseOf, darknessOf, isNight } from './night.js';
import { canAfford } from './craft.js';

const PANEL = 'rgba(16, 20, 26, 0.72)';
const PANEL_LINE = 'rgba(255, 255, 255, 0.14)';
const INK = '#f2ead8';
const MUTED = '#b9c0a8';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, Math.max(h, w * frac), h, h / 2);
    ctx.fill();
  }
}

/** Which build card, if any, sits under screen point (x, y) — the main loop's click test. */
export function hitBuildCard(x, y) {
  const bx = VIEW_W - 316;
  const by = 196;
  if (x < bx + 10 || x > bx + 290 || y < by + 48) return null;
  const i = Math.floor((y - (by + 48)) / 74);
  if (i < 0 || i >= RECIPE_ORDER.length) return null;
  if (y > by + 48 + i * 74 + 64) return null;
  return RECIPE_ORDER[i];
}

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  const fonts = new Map();
  function font(size, serif) {
    const key = `${size}|${serif ? 's' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${serif ? 'Georgia, "Times New Roman", serif' : 'system-ui, -apple-system, "Segoe UI", sans-serif'}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, serif) {
    ctx.font = font(size, serif);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }
  function panel(x, y, w, h) {
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PANEL_LINE;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawVitals(state) {
    const p = state.player;
    panel(16, 14, 268, 84);
    // Health: a heart and a bar.
    ctx.fillStyle = p.hp < 30 ? '#ff6b5e' : '#e5534b';
    ctx.beginPath();
    ctx.moveTo(36, 44);
    ctx.bezierCurveTo(28, 34, 22, 40, 28, 48);
    ctx.bezierCurveTo(32, 53, 36, 55, 36, 55);
    ctx.bezierCurveTo(36, 55, 40, 53, 44, 48);
    ctx.bezierCurveTo(50, 40, 44, 34, 36, 44);
    ctx.fill();
    bar(ctx, 54, 32, 186, 14, p.hp / 100, p.hp < 30 ? '#ff6b5e' : '#7fc96b', 'rgba(255,255,255,0.12)');
    text(`${Math.ceil(p.hp)}`, 276, 44, 13, INK, 'right');
    // Hunger: a drumstick dot and an amber bar.
    ctx.fillStyle = '#f2b544';
    ctx.beginPath();
    ctx.arc(36, 70, 6, 0, Math.PI * 2);
    ctx.fill();
    bar(ctx, 54, 62, 186, 14, p.hunger / 100, p.hunger < 25 ? '#ff9a3d' : '#f2b544', 'rgba(255,255,255,0.12)');
    text(`${Math.floor(p.hunger)}`, 276, 74, 13, INK, 'right');
    text('HEALTH', 54, 26, 10, MUTED, 'left');
    text('HUNGER', 54, 56, 10, MUTED, 'left');
  }

  function drawDayDial(state) {
    const phase = phaseOf(state);
    panel(VIEW_W - 216, 14, 200, 84);
    const cx = VIEW_W - 176;
    const cy = 56;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, Math.PI, 0);
    ctx.stroke();
    const a = Math.PI + phase * Math.PI;
    const sx = cx + Math.cos(a) * 24;
    const sy = cy + Math.sin(a) * 24;
    ctx.fillStyle = isNight(state) ? '#cfd6ff' : '#ffd27a';
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.fill();
    text(`DAY ${state.day}`, VIEW_W - 128, 44, 16, INK, 'left');
    text(isNight(state) ? 'Night — by the fire' : phaseOf(state) >= 0.6 ? 'Dusk — night soon' : 'Daylight', VIEW_W - 128, 66, 12, MUTED, 'left');
    text(`Night ${state.stats.nightsSurvived}/${NIGHTS_TO_WIN} survived`, VIEW_W - 128, 84, 11, MUTED, 'left');
  }

  function drawInventory(state) {
    const inv = state.player.inv;
    const items = [
      { label: 'Wood', n: inv.wood, color: '#b98a4e' },
      { label: 'Stone', n: inv.stone, color: '#a9a9b0' },
      { label: 'Berry', n: inv.berry, color: '#d94f3d' },
      { label: 'Meat', n: inv.meat, color: '#e08a7a' },
    ];
    let x = VIEW_W - 216;
    const y = 110;
    for (const it of items) {
      const w = 48;
      panel(x, y, w, 52);
      ctx.fillStyle = it.color;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + 16, 7, 0, Math.PI * 2);
      ctx.fill();
      text(String(it.n), x + w / 2, y + 44, 15, INK, 'center');
      x += w + 4;
    }
    text('INVENTORY', VIEW_W - 216, y + 66, 10, MUTED, 'left');
  }

  function drawObjective(state) {
    const wolves = state.wolves.length;
    const obj = state.stats.nightsSurvived >= NIGHTS_TO_WIN
      ? 'The isle is yours.'
      : `Survive ${NIGHTS_TO_WIN} nights — gather by day, hold the fire by night`;
    text(obj, VIEW_W / 2, 34, 15, 'rgba(242,234,216,0.92)', 'center');
    if (wolves > 0) {
      ctx.fillStyle = '#e5534b';
      ctx.beginPath();
      ctx.moveTo(VIEW_W / 2 - 150, 48);
      ctx.lineTo(VIEW_W / 2 - 140, 62);
      ctx.lineTo(VIEW_W / 2 - 160, 62);
      ctx.closePath();
      ctx.fill();
      text(`${wolves} ash-wolf${wolves > 1 ? 'ves' : ''} on the hunt`, VIEW_W / 2 - 132, 60, 14, '#ffb3a0', 'left');
    }
  }

  function drawHint(state) {
    const p = state.player;
    let hint = '';
    if (state.ui.buildOpen) hint = 'Click a recipe, then click the ground to build · B closes';
    else if (p.gatherTarget) hint = 'E — keep working · Space — swing the axe';
    else hint = 'WASD move · E gather · Space attack · B build · 1 eat berry · 2 eat meat';
    ctx.globalAlpha = 0.85;
    text(hint, 16, VIEW_H - 16, 13, MUTED, 'left');
    ctx.globalAlpha = 1;
    if (state.ui.message && state.ui.messageT > 0) {
      const w = ctx.measureText(state.ui.message).width + 28;
      panel((VIEW_W - w) / 2, VIEW_H - 58, w, 30);
      text(state.ui.message, VIEW_W / 2, VIEW_H - 38, 14, INK, 'center');
    }
  }

  function drawBuildMenu(state) {
    if (!state.ui.buildOpen) return;
    const x = VIEW_W - 316;
    const y = 196;
    const w = 300;
    const h = 46 + RECIPE_ORDER.length * 74;
    panel(x, y, w, h);
    text('BUILD — what the keeper raises', x + 16, y + 30, 15, INK, 'left');
    RECIPE_ORDER.forEach((kind, i) => {
      const r = RECIPES[kind];
      const cy = y + 48 + i * 74;
      const afford = canAfford(state, kind);
      const sel = state.ui.selected === kind;
      ctx.fillStyle = sel ? 'rgba(255, 210, 122, 0.16)' : 'rgba(255,255,255,0.05)';
      roundRect(ctx, x + 10, cy, w - 20, 64, 8);
      ctx.fill();
      if (sel) {
        ctx.strokeStyle = '#ffd27a';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      text(`${r.key}  ${r.name}`, x + 22, cy + 24, 15, afford ? INK : '#8b93a3', 'left');
      text(r.desc, x + 22, cy + 44, 11, MUTED, 'left');
      const cost = `${r.wood} wood · ${r.stone} stone`;
      text(cost, x + w - 22, cy + 24, 12, afford ? '#cfe8c0' : '#ff9a8a', 'right');
    });
    text('Click a card, then click open ground to place it.', x + 16, y + h - 12, 11, MUTED, 'left');
  }

  function drawOverlay(title, lines, prompt, accent) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const w = 640;
    const h = 150 + lines.length * 30 + 70;
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2;
    panel(x, y, w, h);
    text(title, VIEW_W / 2, y + 74, 44, accent || INK, 'center', true);
    lines.forEach((line, i) => {
      text(line, VIEW_W / 2, y + 118 + i * 30, 16, MUTED, 'center');
    });
    text(prompt, VIEW_W / 2, y + h - 28, 16, '#ffd27a', 'center');
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.42)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text('EMBERFALL ISLE', VIEW_W / 2, 210, 64, '#f2ead8', 'center', true);
    text('A lone keeper. A smoking mountain. Three nights to outlast.', VIEW_W / 2, 252, 19, '#e8c98a', 'center', true);
    const lines = [
      'Gather wood, stone and berries by daylight.',
      'Raise a campfire before dusk — its light holds the ash-wolves back.',
      'Build palisades and a shelter. Eat when you hunger. Survive 3 nights.',
      '',
      'WASD / arrows — move      E — gather      Space — swing the axe',
      'B — build      1 — eat a berry      2 — eat meat      R — sleep by a shelter',
    ];
    lines.forEach((line, i) => {
      text(line, VIEW_W / 2, 330 + i * 30, 16, i < 3 ? MUTED : INK, 'center');
    });
    if (best > 0) text(`Best: survived ${best} night${best > 1 ? 's' : ''}`, VIEW_W / 2, 540, 15, '#ffd27a', 'center');
    text('Press Space or click to begin', VIEW_W / 2, 590, 18, '#ffd27a', 'center');
    text('Every tree, stone and wolf is drawn in code — no images, no sound files.', VIEW_W / 2, VIEW_H - 24, 12, 'rgba(242,234,216,0.5)', 'center');
  }

  /** Paint the HUD and, when the game is not playing, its panel. */
  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (screen === 'title') {
      drawTitle(state, best);
      return;
    }
    drawVitals(state);
    drawDayDial(state);
    drawInventory(state);
    drawObjective(state);
    drawHint(state);
    drawBuildMenu(state);
    if (screen === 'paused') {
      drawOverlay('Paused', ['The isle waits for you. The wolves do not.'], 'Press P to keep going', INK);
    } else if (screen === 'over') {
      drawOverlay('The isle takes you', [
        `You fell on day ${state.day}, after ${state.stats.nightsSurvived} night${state.stats.nightsSurvived === 1 ? '' : 's'} survived.`,
        `${state.stats.gathered} gathered · ${state.stats.built} built · ${state.stats.wolvesSlain} wolves driven off.`,
      ], 'Press R or click to try again', '#ff9a8a');
    } else if (screen === 'win') {
      drawOverlay('Dawn of the fourth day', [
        `Three nights survived. The ash-wolves are gone, the fire still burns,`,
        `and the keeper of Emberfall Isle is still standing.`,
        `${state.stats.gathered} gathered · ${state.stats.built} built · ${state.stats.wolvesSlain} wolves driven off.`,
      ], 'Press R or click to play again', '#ffd27a');
    }
  }

  return { draw };
}
