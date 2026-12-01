// Orbit Sling — everything the player sees: the deep-space field, the wells
// and their gravity rings, shards, mines, the comet-craft and its trail, the
// sling aim preview, the HUD and the title / pause / game-over screens.
import { FIELD, MINE, SHARD, SHIP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Fixed nebulae, so the backdrop is the same every run. */
const NEBULAE = [
  { x: 210, y: 140, r: 260, color: 'rgba(88,60,180,0.20)' },
  { x: 1050, y: 560, r: 300, color: 'rgba(20,120,160,0.18)' },
  { x: 1080, y: 120, r: 200, color: 'rgba(190,60,120,0.14)' },
  { x: 320, y: 600, r: 220, color: 'rgba(30,90,140,0.16)' },
];

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#070b1e');
    grad.addColorStop(0.55, '#0a1030');
    grad.addColorStop(1, '#12082b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const neb of NEBULAE) {
      const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
      g.addColorStop(0, neb.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
    }
    for (const star of state.stars) {
      const tw = 0.55 + 0.45 * Math.sin(state.time * star.twinkle + star.phase);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe9ff';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawWell(well) {
    // Gravity reach: a faint ring so the player reads the danger zone.
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius * 2.6, 0, Math.PI * 2);
    ctx.strokeStyle = well.skin.glow;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius * 3.4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.stroke();

    if (well.skin.ring) {
      ctx.save();
      ctx.translate(well.x, well.y);
      ctx.rotate(-0.45);
      ctx.beginPath();
      ctx.ellipse(0, 0, well.radius * 1.7, well.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,220,160,0.55)';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }

    const g = ctx.createRadialGradient(
      well.x - well.radius * 0.35, well.y - well.radius * 0.4, well.radius * 0.1,
      well.x, well.y, well.radius,
    );
    g.addColorStop(0, well.skin.core);
    g.addColorStop(0.75, well.skin.core);
    g.addColorStop(1, well.skin.rim);
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    // Craters, fixed per well by its spin seed.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 4; i += 1) {
      const a = well.angle + i * 1.7;
      const d = well.radius * (0.25 + 0.14 * i);
      ctx.beginPath();
      ctx.arc(well.x + Math.cos(a) * d, well.y + Math.sin(a) * d, well.radius * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawShard(shard, time) {
    if (shard.taken) return;
    const pulse = 1 + 0.18 * Math.sin(time * 3 + shard.phase);
    const r = SHARD.radius * pulse;
    const x = shard.x;
    const y = shard.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 1.4 + shard.phase) * 0.4);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
    glow.addColorStop(0, 'rgba(255,214,102,0.55)');
    glow.addColorStop(1, 'rgba(255,214,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.5);
    ctx.quadraticCurveTo(r * 0.28, -r * 0.28, r * 1.5, 0);
    ctx.quadraticCurveTo(r * 0.28, r * 0.28, 0, r * 1.5);
    ctx.quadraticCurveTo(-r * 0.28, r * 0.28, -r * 1.5, 0);
    ctx.quadraticCurveTo(-r * 0.28, -r * 0.28, 0, -r * 1.5);
    ctx.fillStyle = '#ffe9a8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8dd';
    ctx.fill();
    ctx.restore();
  }

  function drawMine(mine, time) {
    const pulse = 1 + 0.1 * Math.sin(time * 5 + mine.x);
    const r = MINE.radius * pulse;
    ctx.save();
    ctx.translate(mine.x, mine.y);
    ctx.rotate(mine.angle);
    ctx.fillStyle = '#ff4d6d';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
      ctx.lineTo(Math.cos(a + 0.12) * r * 0.7, Math.sin(a + 0.12) * r * 0.7);
      ctx.lineTo(Math.cos(a + 0.06) * r * 1.75, Math.sin(a + 0.06) * r * 1.75);
      ctx.closePath();
      ctx.fill();
    }
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#5a5f73');
    g.addColorStop(1, '#14161f');
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#ff4d6d';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,77,109,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawTrail(ship) {
    const trail = ship.trail;
    if (trail.length < 2) return;
    for (let i = 1; i < trail.length; i += 1) {
      const f = i / trail.length;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.strokeStyle = `rgba(120,220,255,${(f * 0.7).toFixed(3)})`;
      ctx.lineWidth = 1.5 + f * 6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function drawShip(ship, thrusting, invuln, time) {
    if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) return; // blink while safe
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    ctx.scale(1.3, 1.3); // read clearly even shrunk to a thumbnail
    if (thrusting) {
      const flame = 16 + 6 * Math.sin(time * 37);
      const g = ctx.createLinearGradient(-10, 0, -10 - flame, 0);
      g.addColorStop(0, 'rgba(255,200,90,0.95)');
      g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - flame, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Comet-craft: a sleek dart with a glowing core.
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    const body = ctx.createLinearGradient(-12, 0, 20, 0);
    body.addColorStop(0, '#3d7ea6');
    body.addColorStop(1, '#bfefff');
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = '#eafcff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe9a8';
    ctx.fill();
    ctx.restore();
  }

  function drawAim(ship, drag, predictPath) {
    if (!drag) return;
    const dx = drag.x - drag.startX;
    const dy = drag.y - drag.startY;
    const len = Math.hypot(dx, dy);
    if (len < 10) return;
    // Rubber band back to the ship, then the predicted flight after release.
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(drag.x, drag.y);
    ctx.strokeStyle = 'rgba(255,209,102,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    const sim = { ...ship, vx: ship.vx + (-dx / len) * 320 * Math.min(len, 170) / 170, vy: ship.vy + (-dy / len) * 320 * Math.min(len, 170) / 170 };
    const points = predictPath(sim);
    ctx.fillStyle = '#8ef7ff';
    for (let i = 0; i < points.length; i += 3) {
      ctx.globalAlpha = Math.max(0.15, 0.9 - (i / points.length) * 0.8);
      ctx.beginPath();
      ctx.arc(points[i].x, points[i].y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px system-ui, sans-serif';
    for (const popup of state.popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, popup.life));
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, popup.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state, screen) {
    // Top bar.
    ctx.fillStyle = 'rgba(5,8,22,0.55)';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillStyle = 'rgba(142,247,255,0.25)';
    ctx.fillRect(0, 64, FIELD.width, 2);

    // Hull credits, top-left corner.
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('HULL', 24, 24);
    for (let i = 0; i < 3; i += 1) {
      const x = 30 + i * 30;
      const y = 44;
      ctx.beginPath();
      ctx.moveTo(x + 9, y - 6);
      ctx.lineTo(x + 18, y + 8);
      ctx.lineTo(x, y + 8);
      ctx.closePath();
      ctx.fillStyle = i < state.hull ? '#ff5d73' : 'rgba(255,93,115,0.18)';
      ctx.fill();
      ctx.strokeStyle = i < state.hull ? '#ffb3bd' : 'rgba(255,179,189,0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Score, top centre.
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('SCORE', FIELD.width / 2, 22);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 52);
    const remaining = state.shards.filter((s) => !s.taken).length;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`◆ ${remaining} SHARD${remaining === 1 ? '' : 'S'} LEFT`, FIELD.width / 2, 84);

    // Wave, top-right corner.
    ctx.textAlign = 'right';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('WAVE', FIELD.width - 24, 22);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#8ef7ff';
    ctx.fillText(String(state.wave), FIELD.width - 24, 52);

    // Speed gauge, bottom-left.
    if (screen === SCREEN_PLAY) {
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      const frac = Math.min(1, speed / 540);
      ctx.textAlign = 'left';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillStyle = '#9fb4d8';
      ctx.fillText('VELOCITY', 24, FIELD.height - 34);
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      roundedRect(ctx, 24, FIELD.height - 26, 150, 10, 5);
      ctx.fill();
      ctx.fillStyle = frac > 0.75 ? '#ff8fa3' : '#8ef7ff';
      roundedRect(ctx, 24, FIELD.height - 26, 150 * frac, 10, 5);
      ctx.fill();
      // Controls reminder, bottom-right so it never collides with the gauge.
      ctx.textAlign = 'right';
      ctx.fillStyle = '#9fb4d8';
      ctx.fillText('ARROWS nudge · SPACE brake · DRAG to sling', FIELD.width - 24, FIELD.height - 16);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(5,8,22,0.78)';
    roundedRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(142,247,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    panel(290, 150, 700, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8ef7ff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('A GRAVITY-SLINGSHOT ARCADE', 640, 200);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('ORBIT SLING', 640, 282);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Ride the gravity wells. Steal the star shards.', 640, 322);
    ctx.fillStyle = '#cdd8ee';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Your comet-craft cannot thrust freely — sling around planets,', 640, 372);
    ctx.fillText('dodge the drifting mines, and clear every shard to warp on.', 640, 398);
    ctx.fillStyle = '#8ef7ff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('ARROWS nudge thrust  ·  SPACE brake  ·  DRAG BACK + RELEASE to sling', 640, 448);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', 640, 498);
    if (best > 0) {
      ctx.fillStyle = '#9fb4d8';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText(`BEST SCORE  ${best}`, 640, 530);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4,6,16,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(440, 280, 400, 150);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press P or Space to keep flying', 640, 378);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(20,4,10,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 150, 600, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d73';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('LOST TO THE VOID', 640, 232);
    ctx.fillStyle = '#cdd8ee';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Your comet-craft broke apart among the wells.', 640, 272);
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', 640, 330);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(String(state.score), 640, 398);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`WAVE ${state.wave}  ·  BEST ${best}`, 640, 438);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('PRESS R TO FLY AGAIN', 640, 498);
  }

  function draw(state, screen, best, ui) {
    drawBackground(state);
    for (const well of state.wells) drawWell(well);
    for (const shard of state.shards) drawShard(shard, state.time);
    for (const mine of state.mines) drawMine(mine, state.time);
    drawTrail(state.ship);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      const thrusting = ui.thrusting;
      drawShip(state.ship, thrusting, screen === SCREEN_PLAY ? state.invuln : 0, state.time);
    }
    if (screen === SCREEN_PLAY) drawAim(state.ship, ui.drag, (sim) => predict(state, sim));
    drawPopups(state);
    drawHud(state, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255,60,80,${(state.flash * 1.4).toFixed(3)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  /** Aim preview: integrate a copy of the ship forward under gravity only. */
  function predict(state, sim) {
    const points = [];
    let { x, y, vx, vy } = sim;
    const step = 1 / 30;
    for (let t = 0; t < 2.2; t += step) {
      let ax = 0;
      let ay = 0;
      for (const well of state.wells) {
        const dx = well.x - x;
        const dy = well.y - y;
        const d2 = Math.max(dx * dx + dy * dy, (well.radius + 6) * (well.radius + 6));
        const pull = well.mu / d2;
        const d = Math.sqrt(d2);
        ax += (dx / d) * pull;
        ay += (dy / d) * pull;
      }
      vx += ax * step;
      vy += ay * step;
      x += vx * step;
      y += vy * step;
      if (x < 0 || x > FIELD.width || y < 0 || y > FIELD.height) break;
      let hit = false;
      for (const well of state.wells) {
        const ddx = x - well.x;
        const ddy = y - well.y;
        if (ddx * ddx + ddy * ddy < well.radius * well.radius) { hit = true; break; }
      }
      if (hit) break;
      points.push({ x, y });
    }
    return points;
  }

  return { draw };
}
