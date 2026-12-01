// Orbit Sling — the world: one star system per wave. The comet-craft cannot
// thrust freely; gravity wells bend its path, star shards pay score, drifting
// mines and planet surfaces cost hull. A wave ends when its last shard is taken.
import { FIELD, GRAVITY, HULL_CREDITS, INVULN_SECONDS, MINE, SHARD, SHIP, WAVE_BONUS } from './config.js';

export const EVENT_PICKUP = 1;
export const EVENT_CRASH = 2;
export const EVENT_WAVE = 4;
export const EVENT_OVER = 8;
export const EVENT_NEAR_MISS = 16;
export const EVENT_SLING = 32;

/** Planet colour palettes, picked per well. */
const PLANET_SKINS = [
  { core: '#ff9d5c', rim: '#7a2d12', glow: 'rgba(255,157,92,0.16)', ring: true },
  { core: '#5cc8ff', rim: '#123a6e', glow: 'rgba(92,200,255,0.16)', ring: false },
  { core: '#b78cff', rim: '#3d1a6e', glow: 'rgba(183,140,255,0.16)', ring: true },
  { core: '#7dffb0', rim: '#14532d', glow: 'rgba(125,255,176,0.14)', ring: false },
  { core: '#ff6b81', rim: '#6e1226', glow: 'rgba(255,107,129,0.16)', ring: false },
];

function distanceSquared(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function farFromAll(random, x, y, points, minGap) {
  return points.every((p) => distanceSquared(x, y, p.x, p.y) > minGap * minGap);
}

/** Build one wave's system from the seeded RNG. */
function buildWave(random, wave) {
  const wells = [];
  // Wave 1 opens with two planets instead of three, so the opening field
  // has fewer gravity traps while a first-timer learns the sling.
  const planetCount = wave === 1 ? 2 : Math.min(2 + wave, 5);
  const placed = [{ x: FIELD.width * 0.5, y: FIELD.height * 0.62 }];
  for (let i = 0; i < planetCount; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 80; tries += 1) {
      x = random.range(140, FIELD.width - 140);
      y = random.range(150, FIELD.height - 140);
      // The first placed point is the spawn: keep wells far from it so a
      // fresh ship is never born inside a gravity trap.
      if (farFromAll(random, x, y, placed.slice(0, 1), 320) && farFromAll(random, x, y, placed.slice(1), 300)) break;
    }
    placed.push({ x, y });
    wells.push({
      x,
      y,
      radius: random.range(36, 56),
      // Wave 1 wells pull gentler, so a first-timer is bent by gravity
      // instead of sucked straight into a planet.
      mu: random.range(GRAVITY.muMin, GRAVITY.muMax) * (wave === 1 ? 0.5 : 1),
      skin: random.pick(PLANET_SKINS),
      spin: random.range(0.1, 0.5) * (random.next() < 0.5 ? -1 : 1),
      angle: random.range(0, Math.PI * 2),
    });
  }

  const shards = [];
  const shardCount = Math.min(5 + wave * 2, 13);
  for (let i = 0; i < shardCount; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = random.range(70, FIELD.width - 70);
      y = random.range(80, FIELD.height - 70);
      if (farFromAll(random, x, y, placed, 120)) break;
    }
    placed.push({ x, y });
    shards.push({ x, y, taken: false, phase: random.range(0, Math.PI * 2) });
  }

  const mines = [];
  // Wave 1 opens gentle: two mines only, so a first-timer learns the sling
  // before the field fills up; later waves keep the old ramp.
  const mineCount = wave === 1 ? 2 : Math.min(2 + wave * 2, 12);
  for (let i = 0; i < mineCount; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 60; tries += 1) {
      x = random.range(80, FIELD.width - 80);
      y = random.range(90, FIELD.height - 80);
      if (farFromAll(random, x, y, placed, 150)) break;
    }
    placed.push({ x, y });
    const angle = random.range(0, Math.PI * 2);
    const speed = random.range(MINE.driftMin, MINE.driftMax);
    mines.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, spin: random.range(-1.5, 1.5), angle: 0 });
  }

  return { wells, shards, mines };
}

export function createWorld(random) {
  const state = {
    score: 0,
    hull: HULL_CREDITS,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    invuln: 0,
    time: 0,
    ship: { x: 0, y: 0, vx: 0, vy: 0, angle: 0, trail: [] },
    wells: [],
    shards: [],
    mines: [],
    stars: [],
    popups: [],
    flash: 0,
    slingUsed: 0,
  };

  function spawnShip() {
    state.ship.x = FIELD.width * 0.5;
    state.ship.y = FIELD.height * 0.62;
    state.ship.vx = 90;
    state.ship.vy = -40;
    state.ship.angle = -0.4;
    state.ship.trail = [];
  }

  function startWave(wave) {
    const built = buildWave(random, wave);
    state.wells = built.wells;
    state.shards = built.shards;
    state.mines = built.mines;
    state.wave = wave;
    spawnShip();
  }

  function reset() {
    state.score = 0;
    state.hull = HULL_CREDITS;
    state.combo = 0;
    state.comboTimer = 0;
    state.invuln = 0;
    state.time = 0;
    state.popups = [];
    state.flash = 0;
    state.slingUsed = 0;
    state.stars = [];
    for (let i = 0; i < 130; i += 1) {
      state.stars.push({
        x: random.range(0, FIELD.width),
        y: random.range(0, FIELD.height),
        size: random.range(0.6, 2.2),
        twinkle: random.range(0.5, 2.5),
        phase: random.range(0, Math.PI * 2),
      });
    }
    startWave(1);
  }

  function addPopup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 1.1 });
  }

  /** Gravity from every well at a point, as { ax, ay }. */
  function gravityAt(x, y) {
    let ax = 0;
    let ay = 0;
    for (const well of state.wells) {
      const dx = well.x - x;
      const dy = well.y - y;
      const d2 = dx * dx + dy * dy;
      const minD2 = (well.radius + 6) * (well.radius + 6);
      const clamped = Math.max(d2, minD2);
      const pull = well.mu / clamped;
      const d = Math.sqrt(clamped);
      ax += (dx / d) * pull;
      ay += (dy / d) * pull;
    }
    return { ax, ay };
  }

  function crash() {
    state.hull -= 1;
    state.flash = 0.35;
    state.combo = 0;
    state.comboTimer = 0;
    if (state.hull <= 0) return EVENT_CRASH | EVENT_OVER;
    state.invuln = INVULN_SECONDS;
    spawnShip();
    return EVENT_CRASH;
  }

  /**
   * Advance the world one step. `thrust` is the arrow-key direction, `brake`
   * holds Space, `sling` is a released drag ({ dx, dy }) or null, and `demo`
   * runs the title-screen drift with no ship danger. Returns event bits.
   */
  function step(dt, thrust, brake, sling, demo) {
    state.time += dt;
    let events = 0;
    const ship = state.ship;

    for (const well of state.wells) well.angle += well.spin * dt;
    for (const mine of state.mines) {
      mine.x += mine.vx * dt;
      mine.y += mine.vy * dt;
      mine.angle += mine.spin * dt;
      if (mine.x < MINE.radius + 8 || mine.x > FIELD.width - MINE.radius - 8) mine.vx *= -1;
      if (mine.y < MINE.radius + 8 || mine.y > FIELD.height - MINE.radius - 8) mine.vy *= -1;
      mine.x = Math.max(MINE.radius + 8, Math.min(FIELD.width - MINE.radius - 8, mine.x));
      mine.y = Math.max(MINE.radius + 8, Math.min(FIELD.height - MINE.radius - 8, mine.y));
    }
    for (const popup of state.popups) {
      popup.life -= dt;
      popup.y -= 28 * dt;
    }
    state.popups = state.popups.filter((p) => p.life > 0);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.invuln > 0) state.invuln -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    if (demo) {
      // Title drift: the ship coasts through the system, pulled by the wells.
      const g = gravityAt(ship.x, ship.y);
      ship.vx += g.ax * dt;
      ship.vy += g.ay * dt;
      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;
      if (ship.x < 20 || ship.x > FIELD.width - 20 || ship.y < 20 || ship.y > FIELD.height - 20) spawnShip();
      ship.trail.push({ x: ship.x, y: ship.y });
      if (ship.trail.length > 64) ship.trail.shift();
      ship.angle = Math.atan2(ship.vy, ship.vx);
      return events;
    }

    if (sling) {
      const dragLen = Math.hypot(sling.dx, sling.dy);
      if (dragLen > 14) {
        const power = Math.min(dragLen, SHIP.slingMaxDrag) / SHIP.slingMaxDrag;
        // Pull back, fling forward: opposite the drag.
        ship.vx += (-sling.dx / dragLen) * SHIP.slingImpulse * power;
        ship.vy += (-sling.dy / dragLen) * SHIP.slingImpulse * power;
        state.slingUsed += 1;
        events |= EVENT_SLING;
      }
    }

    if (thrust.x !== 0 || thrust.y !== 0) {
      const len = Math.hypot(thrust.x, thrust.y) || 1;
      ship.vx += (thrust.x / len) * SHIP.thrust * dt;
      ship.vy += (thrust.y / len) * SHIP.thrust * dt;
    }
    if (brake) {
      const keep = Math.pow(SHIP.brakeKeep, dt);
      ship.vx *= keep;
      ship.vy *= keep;
    }

    const g = gravityAt(ship.x, ship.y);
    ship.vx += g.ax * dt;
    ship.vy += g.ay * dt;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.7; }
    if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.7; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.7; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.7; }
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 64) ship.trail.shift();
    ship.angle = Math.atan2(ship.vy, ship.vx);

    // Shards.
    for (const shard of state.shards) {
      if (shard.taken) continue;
      const d2s = distanceSquared(ship.x, ship.y, shard.x, shard.y);
      // A close shard tugs the craft in: near-misses still pay off.
      if (d2s < SHARD.magnetRadius * SHARD.magnetRadius) {
        const d = Math.sqrt(d2s) || 1;
        ship.vx += ((shard.x - ship.x) / d) * SHARD.magnetPull * dt;
        ship.vy += ((shard.y - ship.y) / d) * SHARD.magnetPull * dt;
      }
      if (d2s < SHARD.collectRadius * SHARD.collectRadius) {
        shard.taken = true;
        state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
        state.comboTimer = SHARD.comboWindow;
        const gained = SHARD.points * state.combo;
        state.score += gained;
        addPopup(shard.x, shard.y - 14, `+${gained}`, state.combo > 1 ? '#ffd166' : '#8ef7ff');
        events |= EVENT_PICKUP;
      }
    }

    // Mines: near miss pays, a hit costs hull.
    for (const mine of state.mines) {
      const d2 = distanceSquared(ship.x, ship.y, mine.x, mine.y);
      const hitR = MINE.radius + SHIP.radius - 2;
      if (d2 < hitR * hitR) {
        if (state.invuln <= 0) events |= crash();
        break;
      }
      if (!mine.counted && d2 < MINE.nearMissRadius * MINE.nearMissRadius && speed > 200) {
        mine.counted = true;
        state.score += MINE.nearMissPoints;
        addPopup(ship.x, ship.y - 20, `CLOSE +${MINE.nearMissPoints}`, '#ff8fa3');
        events |= EVENT_NEAR_MISS;
      } else if (d2 > (MINE.nearMissRadius + 60) * (MINE.nearMissRadius + 60)) {
        mine.counted = false;
      }
    }

    // Planets: a touch costs hull.
    if (!(events & EVENT_OVER)) {
      for (const well of state.wells) {
        const hitR = well.radius + SHIP.radius - 4;
        if (distanceSquared(ship.x, ship.y, well.x, well.y) < hitR * hitR && state.invuln <= 0) {
          events |= crash();
          break;
        }
      }
    }

    // Wave cleared when every shard is taken.
    if (!(events & EVENT_OVER) && state.shards.length > 0 && state.shards.every((s) => s.taken)) {
      const bonus = WAVE_BONUS * state.wave;
      state.score += bonus;
      addPopup(FIELD.width / 2, FIELD.height / 2 - 60, `SYSTEM CLEAR +${bonus}`, '#ffd166');
      events |= EVENT_WAVE;
      startWave(state.wave + 1);
    }

    return events;
  }

  reset();
  return { state, reset, step, gravityAt, startWave };
}
