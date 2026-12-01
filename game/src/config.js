// Orbit Sling — tuning numbers. One place for every constant the physics,
// the waves and the HUD read, so a balance change never hides in the loop.
export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step, seconds. */
export const STEP = 1 / 60;

/** Hull credits a run starts with. */
export const HULL_CREDITS = 3;

/** Ship physics. */
export const SHIP = {
  radius: 11,
  /** Acceleration from holding an arrow key, px/s^2. */
  thrust: 200,
  /** How hard Space brakes: velocity kept per second while held. */
  brakeKeep: 0.12,
  /** Hard speed cap, px/s. */
  maxSpeed: 540,
  /** Impulse a full sling drag adds, px/s. */
  slingImpulse: 320,
  /** Longest useful drag, px. */
  slingMaxDrag: 170,
};

/** Gravity: acceleration toward a well is mu / distance^2. */
export const GRAVITY = { muMin: 1_200_000, muMax: 2_200_000 };

/** Star shards: what a pickup pays, and the combo window in seconds. */
export const SHARD = { radius: 9, collectRadius: 34, magnetRadius: 85, magnetPull: 90, points: 100, comboWindow: 3.0 };

/** Mines drift, bounce off the walls and end a run one hull credit at a time. */
export const MINE = { radius: 12, driftMin: 12, driftMax: 26, nearMissRadius: 64, nearMissPoints: 25 };

/** Seconds of mercy after a crash before the next hit can land. */
export const INVULN_SECONDS = 4.0;

/** Wave-clear bonus per wave. */
export const WAVE_BONUS = 250;

/** localStorage key for the best score. */
export const BEST_KEY = 'orbit-sling-best';
