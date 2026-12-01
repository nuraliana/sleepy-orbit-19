// Orbit Sling — the screenshot scenes behind ?shot=start|play|end. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (nudge toward the nearest shard, brake when a
// well or mine is close ahead, sling when crawling), so the frame is what a
// short real game looks like and the same seed always gives the same frame.
import { FIELD, MINE, SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 600;

/** Danger score of the ship's real path: integrate gravity forward and take
 * the worst clearance to any well or mine. 0 is clear, 1 is a crash. */
function dangerAt(state, gravityAt, horizon) {
  const ship = state.ship;
  let x = ship.x;
  let y = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;
  let worst = 0;
  const step = 1 / 30;
  for (let t = step; t <= horizon; t += step) {
    const g = gravityAt(x, y);
    vx += g.ax * step;
    vy += g.ay * step;
    x += vx * step;
    y += vy * step;
    for (const well of state.wells) {
      const clearance = Math.hypot(x - well.x, y - well.y) - well.radius;
      if (clearance < 100) worst = Math.max(worst, 1 - clearance / 100);
    }
    for (const mine of state.mines) {
      const d = Math.hypot(x - (mine.x + mine.vx * t), y - (mine.y + mine.vy * t));
      if (d < MINE.radius + 70) worst = Math.max(worst, 1 - d / (MINE.radius + 70));
    }
  }
  return worst;
}

/**
 * Autopilot input for one step. `cautious` pilots brake and steer clear;
 * a reckless one (the end scene) chases shards and ignores danger, so it is
 * caught out once the system fills with mines.
 */
export function autopilot(state, gravityAt, cautious) {
  const ship = state.ship;
  let shard = null;
  let bestD = Infinity;
  for (const s of state.shards) {
    if (s.taken) continue;
    const d = (s.x - ship.x) ** 2 + (s.y - ship.y) ** 2;
    if (d < bestD) { bestD = d; shard = s; }
  }
  const target = shard ?? { x: FIELD.width / 2, y: FIELD.height / 2 };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.hypot(ship.vx, ship.vy);

  const danger = dangerAt(state, gravityAt, cautious ? 1.2 : 0.3);
  // Nearest well, for the escape push when danger is high.
  let nearWell = null;
  let nearD = Infinity;
  for (const well of state.wells) {
    const d = Math.hypot(ship.x - well.x, ship.y - well.y) - well.radius;
    if (d < nearD) { nearD = d; nearWell = well; }
  }
  // Proportional navigation: aim for a velocity toward the shard that
  // shrinks as the ship closes in, so it arrives instead of orbiting the
  // shard forever. Thrust is the gap between that velocity and the real one.
  const speedTarget = Math.max(40, Math.min(220, dist * 1.5));
  const wantVx = (dx / dist) * speedTarget;
  const wantVy = (dy / dist) * speedTarget;
  let sx = wantVx - ship.vx;
  let sy = wantVy - ship.vy;
  // Push away from any well that is close, blended into the steering.
  if (cautious) {
    for (const well of state.wells) {
      const wdx = ship.x - well.x;
      const wdy = ship.y - well.y;
      const d = Math.hypot(wdx, wdy);
      if (d < well.radius + 180) {
        const push = (1 - (d - well.radius) / 180) * 260;
        sx += (wdx / d) * push;
        sy += (wdy / d) * push;
      }
    }
  }
  // In danger, thrust straight away from the nearest well instead.
  if (cautious && danger > 0.55 && nearWell) {
    const ax = ship.x - nearWell.x;
    const ay = ship.y - nearWell.y;
    const al = Math.hypot(ax, ay) || 1;
    sx = (ax / al) * 300;
    sy = (ay / al) * 300;
  }
  const sl = Math.hypot(sx, sy) || 1;
  const brake = cautious && (danger > 0.4 || speed > speedTarget + 120);
  const thrust = { x: brake ? 0 : sx / sl, y: brake ? 0 : sy / sl };
  // Sling when crawling and far from the shard: pull back along the target line.
  const sling = !brake && speed < 60 && dist > 260
    ? { dx: -(dx / dist) * 120, dy: -(dy / dist) * 120 }
    : null;
  return { thrust, brake, sling };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const cautious = name === 'play';
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  let over = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    const input = autopilot(world.state, world.gravityAt, cautious);
    if (world.step(STEP, input.thrust, input.brake, input.sling, false) & EVENT_OVER) { over = true; break; }
  }
  if (name === 'end' && !over) {
    // The reckless pilot survived the cap: end the run here, keeping the
    // score it earned, so the scene still shows a real game over.
    world.state.hull = 0;
    over = true;
  }
  // The crash flash is a momentary effect; clear it so the staged frame is crisp.
  world.state.flash = 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
