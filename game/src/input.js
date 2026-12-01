// Orbit Sling — keyboard and mouse. Arrows nudge thrust, Space brakes,
// P pauses, R restarts, Enter/Space confirms. Mouse: press and drag back
// from the ship to aim a sling, release to fire it; click also confirms.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

export function createInput(canvas, audio) {
  const keys = new Set();
  let actions = 0;
  /** Current drag, in canvas pixels, or null when not dragging. */
  let drag = null;
  /** A drag that just ended this frame: { dx, dy } in canvas pixels. */
  let released = null;

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    audio.unlock();
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    audio.unlock();
    const point = toCanvas(event);
    drag = { startX: point.x, startY: point.y, x: point.x, y: point.y };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const point = toCanvas(event);
    drag.x = point.x;
    drag.y = point.y;
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const point = toCanvas(event);
    released = { dx: point.x - drag.startX, dy: point.y - drag.startY };
    drag = null;
  });
  canvas.addEventListener('pointercancel', () => {
    drag = null;
  });

  return {
    /** Arrow-key thrust direction, each component in [-1, 1]. */
    thrust() {
      return {
        x: (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
        y: (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0),
      };
    },
    braking() {
      return keys.has('Space');
    },
    /** Confirm/pause/restart bits pressed since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A click with no drag also confirms (title and game-over screens). */
    takeClickConfirm() {
      if (!released) return false;
      const small = Math.abs(released.dx) < 8 && Math.abs(released.dy) < 8;
      released = null;
      return small;
    },
    /** The sling drag that ended since the last call, or null. */
    takeSling() {
      const sling = released;
      released = null;
      return sling;
    },
    drag() {
      return drag;
    },
  };
}
