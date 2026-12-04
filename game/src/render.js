// Canvas rendering: nebulae, starfield, worlds with lit faces and rings,
// the ship with its engine flame and trail, scan rings, course lines and
// the corner minimap. Everything is drawn from code; no image assets.

import { WORLD_W, WORLD_H } from './world.js';
import { mulberry32 } from './rng.js';

export function makeCamera(canvas) {
  return { x: 0, y: 0, zoom: 1, w: canvas.width, h: canvas.height };
}

export function followShip(cam, ship, dt) {
  const tx = ship.x - cam.w / 2 / cam.zoom;
  const ty = ship.y - cam.h / 2 / cam.zoom;
  cam.x += (tx - cam.x) * Math.min(1, dt * 4);
  cam.y += (ty - cam.y) * Math.min(1, dt * 4);
}

function toScreen(cam, x, y) {
  return [(x - cam.x) * cam.zoom, (y - cam.y) * cam.zoom];
}

export function drawScene(ctx, state, time) {
  const cam = state.cam;
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, cam.w, cam.h);
  drawNebulae(ctx, state);
  drawStarfield(ctx, state, time);
  if (state.course) drawCourseLine(ctx, state, time);
  drawBodies(ctx, state, time);
  drawRocks(ctx, state);
  if (state.scanPulse) drawScanRing(ctx, state);
  drawShipTrail(ctx, state);
  drawShip(ctx, state, time);
  if (state.survey) drawSurveyArc(ctx, state);
  drawMinimap(ctx, state);
  drawCompassHint(ctx, state);
}

function drawNebulae(ctx, state) {
  const cam = state.cam;
  for (const n of state.world.nebulae) {
    const [sx, sy] = toScreen(cam, n.x, n.y);
    const r = n.r * cam.zoom;
    if (sx < -r || sy < -r || sx > cam.w + r || sy > cam.h + r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, `hsla(${n.hue}, 80%, 55%, 0.16)`);
    g.addColorStop(0.6, `hsla(${n.hue}, 70%, 40%, 0.07)`);
    g.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStarfield(ctx, state, time) {
  const cam = state.cam;
  for (const s of state.world.stars) {
    const px = (s.x - cam.x * 0.55) * cam.zoom;
    const py = (s.y - cam.y * 0.55) * cam.zoom;
    const sx = ((px % cam.w) + cam.w) % cam.w;
    const sy = ((py % cam.h) + cam.h) % cam.h;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
    ctx.fillStyle = `rgba(220, 232, 255, ${0.35 + 0.5 * tw})`;
    ctx.fillRect(sx, sy, s.s, s.s);
  }
}

function drawCourseLine(ctx, state, time) {
  const cam = state.cam;
  const [ax, ay] = toScreen(cam, state.ship.x, state.ship.y);
  const [bx, by] = toScreen(cam, state.course.x, state.course.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 217, 122, 0.75)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([8, 7]);
  ctx.lineDashOffset = -time * 26;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(bx, by, 10 + Math.sin(time * 3) * 2, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawBodies(ctx, state, time) {
  for (const b of state.world.bodies) drawBody(ctx, state, b, time);
}

function drawBody(ctx, state, b, time) {
  const cam = state.cam;
  const [sx, sy] = toScreen(cam, b.x, b.y);
  const r = b.r * cam.zoom;
  if (sx < -160 || sy < -160 || sx > cam.w + 160 || sy > cam.h + 160) return;

  if (b.kind === 'star') {
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3.4);
    glow.addColorStop(0, 'hsla(46, 100%, 72%, 0.85)');
    glow.addColorStop(0.35, 'hsla(36, 100%, 58%, 0.35)');
    glow.addColorStop(1, 'hsla(30, 100%, 50%, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy, r * 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    drawLabel(ctx, sx, sy + r + 16, b.name, '#ffe9a8');
    return;
  }

  if (!b.detected) {
    ctx.fillStyle = 'rgba(160, 180, 220, 0.35)';
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(2, r * 0.16), 0, Math.PI * 2); ctx.fill();
    return;
  }

  if (b.dock) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#7affc4'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#bfffe4';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.fillRect(Math.cos(a) * r - 3, Math.sin(a) * r - 3, 6, 6);
    }
    ctx.restore();
    drawLabel(ctx, sx, sy + r + 16, b.name, '#7affc4');
    return;
  }

  // Orbit ring for charted worlds.
  ctx.strokeStyle = 'rgba(140, 165, 215, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(sx, sy, r + 12, 0, Math.PI * 2); ctx.stroke();

  if (b.kind === 'volcanic world') {
    const lava = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 2.1);
    lava.addColorStop(0, 'hsla(16, 100%, 55%, 0.4)');
    lava.addColorStop(1, 'hsla(16, 100%, 50%, 0)');
    ctx.fillStyle = lava;
    ctx.beginPath(); ctx.arc(sx, sy, r * 2.1, 0, Math.PI * 2); ctx.fill();
  }
  if (b.kind === 'anomaly') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.4);
    ctx.strokeStyle = 'hsla(300, 90%, 78%, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-r * 0.95, -r * 0.95, r * 1.9, r * 1.9);
    ctx.restore();
  }

  // Lit planet face: base sphere, surface blotches, terminator shadow.
  const base = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  base.addColorStop(0, `hsl(${b.hue}, 75%, 68%)`);
  base.addColorStop(0.55, `hsl(${b.hue}, 65%, 46%)`);
  base.addColorStop(1, `hsl(${b.hue}, 70%, 22%)`);
  ctx.fillStyle = base;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.clip();
  const rng = mulberry32(b.seed);
  ctx.fillStyle = `hsla(${b.hue}, 80%, 80%, 0.25)`;
  for (let i = 0; i < 7; i++) {
    const bx = sx + (rng() - 0.5) * r * 1.5;
    const by = sy + (rng() - 0.5) * r * 1.5;
    ctx.beginPath(); ctx.ellipse(bx, by, r * (0.14 + rng() * 0.2), r * 0.09, rng() * 3, 0, Math.PI * 2); ctx.fill();
  }
  const shade = ctx.createLinearGradient(sx - r, sy, sx + r, sy);
  shade.addColorStop(0.55, 'rgba(0,0,10,0)');
  shade.addColorStop(1, 'rgba(0,0,14,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();

  if (b.ringed) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.32);
    ctx.strokeStyle = 'hsla(42, 90%, 78%, 0.85)';
    ctx.lineWidth = Math.max(2, r * 0.1);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'hsla(42, 90%, 78%, 0.4)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.05, r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  if (b.surveyed) {
    ctx.fillStyle = '#7affc4';
    ctx.beginPath(); ctx.arc(sx + r * 0.72, sy - r * 0.72, 4, 0, Math.PI * 2); ctx.fill();
  }
  drawLabel(ctx, sx, sy + r + 17, b.name, b.surveyed ? '#9fe8c8' : '#ffffff');
  drawLabel(ctx, sx, sy + r + 30, b.surveyed ? 'charted' : b.kind, 'rgba(170, 190, 230, 0.85)', 10);
}

function drawLabel(ctx, x, y, text, color, size = 12) {
  ctx.font = `600 ${size}px "Segoe UI", Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(2, 4, 10, 0.55)';
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 4, y - size - 2, w + 8, size + 5);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function drawRocks(ctx, state) {
  const cam = state.cam;
  ctx.fillStyle = '#5a6480';
  for (const rock of state.world.rocks) {
    const [sx, sy] = toScreen(cam, rock.x, rock.y);
    const r = rock.r * cam.zoom;
    if (sx < -40 || sy < -40 || sx > cam.w + 40 || sy > cam.h + 40) continue;
    const rng = mulberry32(rock.seed);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = rock.a + (i / 7) * Math.PI * 2;
      const rr = r * (0.7 + rng() * 0.45);
      const px = sx + Math.cos(a) * rr, py = sy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }
}

function drawScanRing(ctx, state) {
  const [sx, sy] = toScreen(state.cam, state.scanPulse.x, state.scanPulse.y);
  const r = state.scanPulse.r * state.cam.zoom;
  ctx.strokeStyle = 'rgba(122, 255, 196, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(122, 255, 196, 0.25)';
  ctx.beginPath(); ctx.arc(sx, sy, r * 0.82, 0, Math.PI * 2); ctx.stroke();
}

function drawShipTrail(ctx, state) {
  const cam = state.cam;
  const trail = state.ship.trail;
  for (let i = 1; i < trail.length; i++) {
    const t = trail[i];
    if (!t.hot) continue;
    const [sx, sy] = toScreen(cam, t.x, t.y);
    const fade = i / trail.length;
    ctx.fillStyle = `rgba(255, 170, 80, ${fade * 0.35})`;
    ctx.beginPath(); ctx.arc(sx, sy, 2 + fade * 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawShip(ctx, state, time) {
  const ship = state.ship;
  const [sx, sy] = toScreen(state.cam, ship.x, ship.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);

  if (ship.thrusting) {
    const flicker = 12 + Math.sin(time * 40) * 3 + (ship.boosting ? 10 : 0);
    const flame = ctx.createLinearGradient(-10, 0, -10 - flicker, 0);
    flame.addColorStop(0, '#ffe9a8');
    flame.addColorStop(0.5, '#ff9d4d');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -4); ctx.lineTo(-10 - flicker, 0); ctx.lineTo(-10, 4);
    ctx.closePath(); ctx.fill();
  }
  if (ship.braking) {
    ctx.fillStyle = 'rgba(122, 220, 255, 0.8)';
    ctx.beginPath(); ctx.moveTo(12, -3); ctx.lineTo(19, 0); ctx.lineTo(12, 3); ctx.closePath(); ctx.fill();
  }

  // Hull: a bright arrowhead silhouette with a gold canopy stripe.
  ctx.fillStyle = '#e8f1ff';
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-6, -8); ctx.lineTo(-11, -12); ctx.lineTo(-9, 0); ctx.lineTo(-11, 12); ctx.lineTo(-6, 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-2, -3.4); ctx.lineTo(-2, 3.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4dd2ff';
  ctx.beginPath(); ctx.arc(4, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSurveyArc(ctx, state) {
  const s = state.survey;
  const [sx, sy] = toScreen(state.cam, s.body.x, s.body.y);
  const r = (s.body.r + 16) * state.cam.zoom;
  ctx.strokeStyle = '#ffd97a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + (s.t / 1.8) * Math.PI * 2);
  ctx.stroke();
  drawLabel(ctx, sx, sy - r - 10, 'SURVEYING ' + s.body.name.toUpperCase(), '#ffd97a', 11);
}

function drawMinimap(ctx, state) {
  const w = 168, h = 122, x0 = state.cam.w - w - 12, y0 = 12;
  ctx.fillStyle = 'rgba(6, 10, 24, 0.82)';
  ctx.strokeStyle = '#2b3f6e'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8fa6cf';
  ctx.font = '600 9px "Segoe UI", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VEYRA DRIFT CHART', x0 + 7, y0 + 13);
  for (const b of state.world.bodies) {
    if (!b.detected) continue;
    const mx = x0 + (b.x / WORLD_W) * w;
    const my = y0 + 16 + (b.y / WORLD_H) * (h - 22);
    ctx.fillStyle = b.dock ? '#7affc4' : b.kind === 'star' ? '#ffe9a8' : b.surveyed ? '#9fe8c8' : '#ffffff';
    ctx.beginPath(); ctx.arc(mx, my, b.kind === 'star' ? 3.4 : 2.4, 0, Math.PI * 2); ctx.fill();
  }
  const px = x0 + (state.ship.x / WORLD_W) * w;
  const py = y0 + 16 + (state.ship.y / WORLD_H) * (h - 22);
  ctx.strokeStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.stroke();
}

function drawCompassHint(ctx, state) {
  if (!state.course) return;
  const dx = state.course.x - state.ship.x, dy = state.course.y - state.ship.y;
  const d = Math.round(Math.hypot(dx, dy));
  ctx.font = '600 12px "Segoe UI", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 217, 122, 0.95)';
  ctx.fillText('Course: ' + state.course.name + ' · ' + d + ' km', 14, state.cam.h - 14);
}
