// Drawing only: the world's state in, pixels out. Everything is drawn in code — flat
// vector shapes, soft light and drifting fog — so the game needs no image files at all.
// The camera follows the keeper through a 2560x1920 isle; the renderer paints the ground,
// the volcano, resources, structures, wolves and the keeper, then night, firelight and fog.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H } from './config.js';
import { darknessOf, phaseOf, isNight } from './night.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

const GRASS_A = '#5d7a4a';
const GRASS_B = '#6d8a52';
const SOIL = '#4a3d33';
const BASALT = '#3a3a42';

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const fonts = new Map();
  function font(size, serif) {
    const key = `${size}|${serif ? 's' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${serif ? SERIF : FONT}`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, serif) {
    context.font = font(size, serif);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }
  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }
  function poly(points, color) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) context.lineTo(points[i][0], points[i][1]);
    context.closePath();
    context.fill();
  }

  /** The sun/moon wash over the whole isle: warm at noon, ember at dusk, cold at night. */
  function skyWash(state) {
    const p = phaseOf(state);
    if (p < 0.55) return 'rgba(255, 244, 200, 0.05)';
    if (p < 0.7) return 'rgba(255, 140, 60, 0.13)';
    return 'rgba(40, 50, 110, 0.10)';
  }

  function drawGround(state) {
    const cam = state.camera;
    const g = context.createLinearGradient(0, 0, 0, WORLD_H);
    g.addColorStop(0, '#7d8f57');
    g.addColorStop(0.45, GRASS_B);
    g.addColorStop(1, '#54683f');
    context.fillStyle = g;
    context.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);
    // Mown patches of darker grass and volcanic soil, from the world's decor list.
    for (const d of state.decor) {
      if (d.x < cam.x - 20 || d.x > cam.x + VIEW_W + 20 || d.y < cam.y - 20 || d.y > cam.y + VIEW_H + 20) continue;
      if (d.kind === 'ashpatch') ellipse(d.x, d.y, d.r * 4, d.r * 2.6, 'rgba(58, 58, 66, 0.35)');
      else if (d.kind === 'tuft') {
        context.strokeStyle = '#4c6b3c';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(d.x - 4, d.y);
        context.lineTo(d.x - 5, d.y - 7);
        context.moveTo(d.x, d.y);
        context.lineTo(d.x, d.y - 9);
        context.moveTo(d.x + 4, d.y);
        context.lineTo(d.x + 5, d.y - 7);
        context.stroke();
      } else if (d.kind === 'flower') {
        circle(d.x, d.y, 2.6, '#e8a34c');
        circle(d.x - 3, d.y - 2, 1.8, '#f2d492');
      } else if (d.kind === 'pebble') {
        ellipse(d.x, d.y, d.r, d.r * 0.6, '#8d8578');
      }
    }
    // The volcano: a smoking cone on the northern slope, always on the horizon.
    const v = state.volcano;
    context.save();
    context.translate(v.x, v.y);
    poly([[-260, 90], [0, -150], [260, 90]], '#4b4438');
    poly([[-260, 90], [-120, -34], [120, -34], [260, 90]], '#5d5344');
    poly([[-52, -96], [0, -150], [52, -96], [18, -72], [-18, -72]], '#c65a2e');
    ellipse(0, -146, 46, 12, '#ff8c3b');
    context.restore();
    // World edge: dark treeline hemming the isle in.
    context.fillStyle = '#2e4630';
    context.fillRect(0, 0, WORLD_W, 26);
    context.fillRect(0, WORLD_H - 26, WORLD_W, 26);
    context.fillRect(0, 0, 26, WORLD_H);
    context.fillRect(WORLD_W - 26, 0, 26, WORLD_H);
  }

  function drawTree(r, t) {
    const s = r.size;
    const sway = Math.sin(t * 0.7 + r.x * 0.01) * 1.5;
    ellipse(r.x, r.y + 8, 20 * s, 7 * s, 'rgba(0,0,0,0.22)');
    context.fillStyle = '#5a4028';
    context.fillRect(r.x - 3 * s, r.y - 16 * s, 6 * s, 20 * s);
    const tiers = [
      { y: -52, w: 46 }, { y: -34, w: 56 }, { y: -14, w: 64 },
    ];
    for (const tier of tiers) {
      poly([
        [r.x - (tier.w / 2) * s + sway, r.y + tier.y * s],
        [r.x + sway, r.y + (tier.y - 34) * s],
        [r.x + (tier.w / 2) * s + sway, r.y + tier.y * s],
      ], '#3f6136');
    }
    // Ember-tipped needles near the volcano's glow.
    poly([
      [r.x - 10 * s + sway, r.y - 78 * s],
      [r.x + sway, r.y - 96 * s],
      [r.x + 10 * s + sway, r.y - 78 * s],
    ], '#c96a2e');
    if (r.hp < r.maxHp) {
      // Chop marks: pale slashes on the trunk.
      context.strokeStyle = '#e8d9b0';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(r.x - 3 * s, r.y - 8 * s);
      context.lineTo(r.x + 2 * s, r.y - 4 * s);
      context.stroke();
    }
  }

  function drawRock(r) {
    const s = r.size;
    ellipse(r.x, r.y + 8, 24 * s, 8 * s, 'rgba(0,0,0,0.22)');
    context.save();
    context.translate(r.x, r.y);
    context.rotate(r.rot);
    poly([[-22 * s, 6 * s], [-14 * s, -16 * s], [8 * s, -20 * s], [24 * s, -2 * s], [14 * s, 10 * s]], '#8d8d94');
    poly([[-14 * s, -16 * s], [8 * s, -20 * s], [14 * s, -8 * s], [-2 * s, -4 * s]], '#a9a9b0');
    context.restore();
    if (r.hp < r.maxHp) {
      context.strokeStyle = '#e8d9b0';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(r.x - 8, r.y - 10);
      context.lineTo(r.x + 6, r.y - 2);
      context.stroke();
    }
  }

  function drawBush(r) {
    const s = r.size;
    ellipse(r.x, r.y + 6, 22 * s, 7 * s, 'rgba(0,0,0,0.22)');
    circle(r.x, r.y - 4, 18 * s, '#2f5230');
    circle(r.x - 12 * s, r.y + 2, 12 * s, '#3a6338');
    circle(r.x + 12 * s, r.y + 2, 12 * s, '#35602f');
    for (let i = 0; i < r.berries; i += 1) {
      const a = (i / Math.max(1, r.berries)) * Math.PI * 2;
      circle(r.x + Math.cos(a) * 12 * s, r.y - 4 + Math.sin(a) * 7 * s, 3, '#d94f3d');
    }
  }

  function drawCampfire(s, t) {
    const flick = Math.sin(t * 9 + s.flicker) * 0.5 + Math.sin(t * 13 + s.flicker * 2) * 0.5;
    ellipse(s.x, s.y + 8, 26, 9, 'rgba(0,0,0,0.25)');
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      circle(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 5, '#7a7a82');
    }
    context.save();
    context.translate(s.x, s.y);
    context.rotate(0.5);
    context.fillStyle = '#6b4a2a';
    context.fillRect(-14, -3, 28, 6);
    context.rotate(-1);
    context.fillRect(-14, -3, 28, 6);
    context.restore();
    // Flames: three tongues that never sit still.
    const flames = [
      { h: 30 + flick * 5, w: 15, c: '#ff7a2a' },
      { h: 22 + flick * 4, w: 11, c: '#ffb13b' },
      { h: 14 + flick * 3, w: 7, c: '#ffe9a8' },
    ];
    for (const f of flames) {
      context.fillStyle = f.c;
      context.beginPath();
      context.moveTo(s.x - f.w, s.y - 2);
      context.quadraticCurveTo(s.x - f.w * 0.4, s.y - f.h, s.x + flick * 2, s.y - f.h - 6);
      context.quadraticCurveTo(s.x + f.w * 0.4, s.y - f.h, s.x + f.w, s.y - 2);
      context.closePath();
      context.fill();
    }
  }

  function drawPalisade(s) {
    ellipse(s.x, s.y + 8, 24, 7, 'rgba(0,0,0,0.22)');
    for (let i = -2; i <= 2; i += 1) {
      const x = s.x + i * 10;
      const h = 34 - Math.abs(i) * 3;
      poly([[x - 5, s.y + 8], [x - 5, s.y - h], [x, s.y - h - 8], [x + 5, s.y - h], [x + 5, s.y + 8]], i % 2 ? '#7a5a34' : '#6b4e2c');
    }
    context.fillStyle = '#4e3a20';
    context.fillRect(s.x - 26, s.y - 22, 52, 4);
    if (s.hp < 40) {
      context.strokeStyle = '#e8d9b0';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(s.x - 12, s.y - 28);
      context.lineTo(s.x + 4, s.y - 10);
      context.stroke();
    }
  }

  function drawShelter(s) {
    ellipse(s.x, s.y + 10, 44, 10, 'rgba(0,0,0,0.25)');
    poly([[s.x - 42, s.y + 10], [s.x, s.y - 52], [s.x + 42, s.y + 10]], '#8a6a3c');
    poly([[s.x - 30, s.y + 10], [s.x, s.y - 34], [s.x + 30, s.y + 10]], '#5d4023');
    poly([[s.x - 12, s.y + 10], [s.x, s.y - 18], [s.x + 12, s.y + 10]], '#2e2013');
    context.strokeStyle = '#c9a55c';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(s.x - 34, s.y - 8);
    context.lineTo(s.x + 34, s.y - 8);
    context.moveTo(s.x - 22, s.y - 26);
    context.lineTo(s.x + 22, s.y - 26);
    context.stroke();
  }

  function drawWolf(w, t) {
    const bob = Math.sin(w.stepT * 10) * 2;
    const ang = w.angle;
    const flip = Math.cos(ang) < 0 ? -1 : 1;
    context.save();
    context.translate(w.x, w.y + bob * 0.4);
    context.scale(flip, 1);
    ellipse(0, 8, 26, 8, 'rgba(0,0,0,0.3)');
    // Tail, body, head, ears — one dark shape with amber eyes.
    context.strokeStyle = '#2b2b33';
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(-22, -4);
    context.quadraticCurveTo(-34, -10 + bob, -30, 2);
    context.stroke();
    ellipse(0, -4, 24, 11, '#33333d');
    circle(20, -12, 10, '#33333d');
    poly([[14, -20], [17, -30], [22, -19]], '#33333d');
    poly([[22, -20], [27, -29], [29, -18]], '#33333d');
    circle(24, -14, 2.2, '#ffb13b');
    context.fillStyle = '#1a1a20';
    context.beginPath();
    context.moveTo(28, -12);
    context.lineTo(34, -9);
    context.lineTo(28, -8);
    context.closePath();
    context.fill();
    // Legs, mid-stride.
    context.strokeStyle = '#2b2b33';
    context.lineWidth = 4;
    const l1 = Math.sin(w.stepT * 10) * 4;
    const l2 = Math.sin(w.stepT * 10 + Math.PI) * 4;
    context.beginPath();
    context.moveTo(-12, 4); context.lineTo(-12 + l1, 12);
    context.moveTo(10, 4); context.lineTo(10 + l2, 12);
    context.stroke();
    context.restore();
    if (w.hp < 30) {
      context.fillStyle = 'rgba(0,0,0,0.4)';
      context.fillRect(w.x - 16, w.y - 34, 32, 4);
      context.fillStyle = '#e5534b';
      context.fillRect(w.x - 16, w.y - 34, 32 * (w.hp / 30), 4);
    }
  }

  function drawPlayer(state, t) {
    const p = state.player;
    const bob = p.moving ? Math.sin(p.walkT * 12) * 2 : Math.sin(t * 2) * 1;
    const flip = Math.cos(p.facing) < 0 ? -1 : 1;
    const blink = p.hurtT > 0 && Math.floor(p.hurtT * 12) % 2 === 0;
    context.save();
    context.translate(p.x, p.y + bob * 0.3);
    if (blink) context.globalAlpha = 0.45;
    ellipse(0, 12, 18, 6, 'rgba(0,0,0,0.3)');
    context.scale(flip, 1);
    // Cloak, hood and the lantern that never leaves the keeper's hand.
    poly([[-12, 12], [-8, -14], [8, -14], [12, 12]], '#7a4a2e');
    poly([[-8, -14], [0, -22], [8, -14]], '#5d3822');
    circle(0, -16, 7, '#2e2013');
    circle(2, -15, 2.4, '#f2d492');
    // The axe, mid-swing when the keeper strikes.
    const swingA = p.swing > 0 ? -1.9 + (1 - p.swing / 0.28) * 2.6 : -0.5;
    context.save();
    context.translate(10, -4);
    context.rotate(swingA);
    context.strokeStyle = '#6b4a2a';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(16, 0);
    context.stroke();
    poly([[14, -6], [24, 0], [14, 6]], '#c8c8d0');
    context.restore();
    // Lantern glow in the off hand.
    circle(-14, 2, 4.5, '#3a2c1a');
    circle(-14, 2, 2.6, '#ffcf6e');
    context.restore();
    // Gathering progress ring over the keeper's work.
    if (p.gatherTarget && p.gatherProg > 0) {
      context.strokeStyle = 'rgba(255,233,168,0.9)';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(p.x, p.y - 34, 12, -Math.PI / 2, -Math.PI / 2 + p.gatherProg * Math.PI * 2);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      if (pt.kind === 'ember') {
        context.globalAlpha = Math.min(1, pt.life);
        circle(pt.x, pt.y, pt.size, '#ff8c3b');
      } else if (pt.kind === 'spark') {
        context.globalAlpha = Math.min(1, pt.life * 1.6);
        circle(pt.x, pt.y, pt.size, '#ffd27a');
      } else {
        context.globalAlpha = 0.35;
        circle(pt.x, pt.y, pt.size, '#cfc8bd');
      }
    }
    context.globalAlpha = 1;
  }

  function drawFloats(state) {
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 15, f.color, 'center');
    }
    context.globalAlpha = 1;
  }

  /** Night falls over the isle; firelight and the lantern cut holes in it. */
  function drawLighting(state) {
    const dark = darknessOf(state);
    if (dark <= 0.01) return;
    context.fillStyle = `rgba(8, 10, 34, ${dark * 0.62})`;
    context.fillRect(state.camera.x, state.camera.y, VIEW_W, VIEW_H);
    context.save();
    context.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, color, a) => {
      const g = context.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color.replace('A', String(a)));
      g.addColorStop(1, color.replace('A', '0'));
      context.fillStyle = g;
      context.beginPath();
      context.arc(x, y, r, 0, Math.PI * 2);
      context.fill();
    };
    for (const s of state.structures) {
      if (s.kind === 'campfire' && s.lit) {
        const fl = 1 + Math.sin(state.fireT * 9 + s.flicker) * 0.08;
        glow(s.x, s.y - 8, 280 * fl, 'rgba(255, 140, 50, A)', 0.5);
        glow(s.x, s.y - 8, 130 * fl, 'rgba(255, 210, 120, A)', 0.55);
      }
    }
    glow(state.player.x, state.player.y, 150, 'rgba(255, 200, 110, A)', 0.34);
    glow(state.volcano.x, state.volcano.y - 120, 260, 'rgba(255, 90, 40, A)', 0.16);
    context.restore();
  }

  function drawFog(state) {
    const fog = state.weather.fog;
    if (fog <= 0.02) return;
    context.save();
    context.globalAlpha = fog * 0.16;
    for (let i = 0; i < 7; i += 1) {
      const fx = ((i * 397 + state.weather.fogDrift * (1 + (i % 3) * 0.4)) % (WORLD_W + 500)) - 250;
      const fy = 260 + ((i * 311) % (WORLD_H - 500));
      const g = context.createRadialGradient(fx, fy, 0, fx, fy, 300);
      g.addColorStop(0, '#dfe4ea');
      g.addColorStop(1, 'rgba(223,228,234,0)');
      context.fillStyle = g;
      context.beginPath();
      context.arc(fx, fy, 300, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawBuildGhost(state) {
    const ui = state.ui;
    if (!ui.buildOpen) return;
    const cam = state.camera;
    const wx = cam.x + ui.ghost.x;
    const wy = cam.y + ui.ghost.y;
    context.save();
    context.globalAlpha = 0.75;
    context.strokeStyle = ui.ghost.valid ? '#8fd07a' : '#e5534b';
    context.lineWidth = 2;
    context.setLineDash([6, 5]);
    context.beginPath();
    context.arc(wx, wy, 30, 0, Math.PI * 2);
    context.stroke();
    context.restore();
    text(ui.ghost.valid ? 'Click to build' : 'No room here', wx, wy - 40, 14, ui.ghost.valid ? '#cfe8c0' : '#ffb3a0', 'center');
  }

  /** Paint one frame of the world (no HUD, no panels — hud.js owns those). */
  function drawWorld(state, t) {
    const cam = state.camera;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#10131a';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(1, 0, 0, 1, -cam.x, -cam.y);
    drawGround(state);
    context.fillStyle = skyWash(state);
    context.fillRect(cam.x, cam.y, VIEW_W, VIEW_H);
    const inView = (x, y, m) => x > cam.x - m && x < cam.x + VIEW_W + m && y > cam.y - m && y < cam.y + VIEW_H + m;
    // Paint in depth order: structures and resources sorted by their feet.
    const drawables = [];
    for (const r of state.resources) {
      if (r.hp > 0 && inView(r.x, r.y, 90)) drawables.push({ y: r.y, fn: () => (r.kind === 'tree' ? drawTree(r, t) : r.kind === 'rock' ? drawRock(r) : drawBush(r)) });
    }
    for (const s of state.structures) {
      if (inView(s.x, s.y, 90)) {
        drawables.push({ y: s.y, fn: () => (s.kind === 'campfire' ? drawCampfire(s, t) : s.kind === 'palisade' ? drawPalisade(s) : drawShelter(s)) });
      }
    }
    for (const w of state.wolves) {
      if (inView(w.x, w.y, 90)) drawables.push({ y: w.y, fn: () => drawWolf(w, t) });
    }
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state, t) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state);
    drawFloats(state);
    drawLighting(state);
    drawFog(state);
    drawBuildGhost(state);
    // A soft vignette, so the frame feels like a place, not a spreadsheet.
    const vg = context.createRadialGradient(640, 400, 320, 640, 400, 780);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.22)');
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = vg;
    context.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  return { drawWorld, text, circle, font };
}
