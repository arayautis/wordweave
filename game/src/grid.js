// The letter loom: a 5 x 5 grid, word placement, tracing and the weave.
// A found word leaves a coloured thread across its path; when a new
// word's path crosses a cell an older thread already passes through,
// that crossing is a KNOT and pays a bonus. That is the twist.
import { GRID } from './config.js';
import { shuffle } from './random.js';

export const DIRS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

// Weighted filler letters, roughly English frequency, so random grids
// still feel like words waiting to happen.
const FILLER = 'EEEEEEEEAAAAAAOOOOOOIIIIINNNNRRRRTTTTLLLLSSSSUUUUDDDDGGGBBCCPPMMFFHHVVWWYYKJXQZ';

export function cellIndex(x, y) {
  return y * GRID + x;
}

export function inGrid(x, y) {
  return x >= 0 && x < GRID && y >= 0 && y < GRID;
}

export function isAdjacent(a, b) {
  return a !== b && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1;
}

// Place words on the grid by random walk: pick a random start cell, then
// step to a random adjacent cell for each next letter, reusing a cell only
// when its letter matches (so words cross and share letters). Bent paths
// let long words fit and pack eight words into 25 cells.
// Returns { letters, placed } where placed maps word -> path of cells.
export function placeWords(rand, words) {
  const letters = new Array(GRID * GRID).fill(null);
  const placed = new Map();
  const ordered = shuffle(rand, words);
  for (const word of ordered) {
    let done = false;
    for (let attempt = 0; attempt < 400 && !done; attempt += 1) {
      const sx = Math.floor(rand() * GRID);
      const sy = Math.floor(rand() * GRID);
      const path = [{ x: sx, y: sy }];
      const used = new Set([cellIndex(sx, sy)]);
      let ok = letters[cellIndex(sx, sy)] === null || letters[cellIndex(sx, sy)] === word[0];
      for (let i = 1; i < word.length && ok; i += 1) {
        const last = path[path.length - 1];
        const options = [];
        for (const [dx, dy] of DIRS) {
          const nx = last.x + dx;
          const ny = last.y + dy;
          if (!inGrid(nx, ny)) continue;
          const idx = cellIndex(nx, ny);
          if (used.has(idx)) continue;
          if (letters[idx] === null || letters[idx] === word[i]) options.push({ x: nx, y: ny });
        }
        if (options.length === 0) { ok = false; break; }
        const next = options[Math.floor(rand() * options.length)];
        path.push(next);
        used.add(cellIndex(next.x, next.y));
      }
      if (!ok) continue;
      for (let i = 0; i < word.length; i += 1) {
        letters[cellIndex(path[i].x, path[i].y)] = word[i];
      }
      placed.set(word, path);
      done = true;
    }
    // If a word could not be placed after 400 tries, drop it (Daily Hunt
    // then hides fewer targets rather than breaking the grid).
    if (!done) placed.set(word, null);
  }
  for (let i = 0; i < letters.length; i += 1) {
    if (letters[i] === null) letters[i] = FILLER[Math.floor(rand() * FILLER.length)];
  }
  return { letters, placed };
}

// A plain random grid for Blitz (no words forced in).
export function randomGrid(rand) {
  const letters = new Array(GRID * GRID);
  for (let i = 0; i < letters.length; i += 1) {
    letters[i] = FILLER[Math.floor(rand() * FILLER.length)];
  }
  return letters;
}

// Count knots: cells of this path that an earlier woven thread already
// passes through. Threads are stored as a Set of cell indexes.
export function countKnots(path, threadCells) {
  let knots = 0;
  for (const p of path) {
    if (threadCells.has(cellIndex(p.x, p.y))) knots += 1;
  }
  return knots;
}

// Score a word: length squared x 10, x combo, + 25% per knot.
export function scoreWord(word, combo, knots) {
  const base = word.length * word.length * 10;
  return Math.round(base * combo * (1 + 0.25 * knots));
}

// Validate a traced path: adjacent steps, no cell reused, word in the set.
export function validatePath(path, letters, wordSet) {
  if (!path || path.length < 3) return { ok: false, reason: 'too short' };
  const seen = new Set();
  for (let i = 0; i < path.length; i += 1) {
    const idx = cellIndex(path[i].x, path[i].y);
    if (seen.has(idx)) return { ok: false, reason: 'reused cell' };
    seen.add(idx);
    if (i > 0 && !isAdjacent(path[i - 1], path[i])) return { ok: false, reason: 'not adjacent' };
  }
  const word = path.map((p) => letters[cellIndex(p.x, p.y)]).join('');
  if (!wordSet.has(word.toLowerCase())) return { ok: false, reason: 'not a word', word };
  return { ok: true, word };
}
