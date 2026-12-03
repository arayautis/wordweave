// Input: mouse drag traces a word on the grid, click selects buttons,
// keyboard arrows move a cell cursor, Space/Enter adds the cursor cell,
// Backspace undoes, Enter submits, Esc cancels or pauses.
export const ACTION_CONFIRM = 1;
export const ACTION_CANCEL = 2;
export const ACTION_PAUSE = 4;
export const ACTION_HINT = 8;
export const ACTION_SHUFFLE = 16;

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0 };
  let pointer = { x: -1, y: -1, down: false, clicked: false };
  let lastClick = null;

  function addAction(bit) {
    actions.bits |= bit;
  }

  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top, down: true, clicked: false };
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left;
    pointer.y = e.clientY - r.top;
  });
  canvas.addEventListener('pointerup', (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.down = false;
    lastClick = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.down = false;
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Enter' || e.code === 'Space') { addAction(ACTION_CONFIRM); e.preventDefault(); }
    else if (e.code === 'Escape') addAction(ACTION_CANCEL);
    else if (e.code === 'KeyP') addAction(ACTION_PAUSE);
    else if (e.code === 'KeyH') addAction(ACTION_HINT);
    else if (e.code === 'KeyS') addAction(ACTION_SHUFFLE);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  return {
    takeActions() {
      const bits = actions.bits;
      actions.bits = 0;
      return bits;
    },
    takeClick() {
      const c = lastClick;
      lastClick = null;
      return c;
    },
    pointer() {
      return pointer;
    },
    isDown(code) {
      return keys.has(code);
    },
    takeKey(code) {
      if (keys.has(code)) {
        keys.delete(code);
        return true;
      }
      return false;
    },
  };
}
