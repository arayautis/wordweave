// The three modes of Wordweave, over one shared loom.
// Daily Hunt: find 8 clued words hidden in a date-seeded grid.
// Blitz 90: 90 seconds, any valid word scores, combos multiply.
// Antonym Duel: 10 rounds, spell the opposite word from shuffled tiles.
// Every mode weaves threads: a word's path stays on the grid, and a new
// word crossing an old thread scores a knot bonus.
import {
  GRID, CELL, GRID_X, GRID_Y, BLITZ_SECONDS, BLITZ_MIN_LEN, COMBO_WINDOW_MS,
  COMBO_MAX, DAILY_TARGETS, DAILY_HINTS, DUEL_ROUNDS, DUEL_SECONDS_PER_ROUND,
  DUEL_LIVES, BLITZ_SHUFFLES, BLITZ_HINTS, BLITZ_FREEZE,
} from './config.js';
import { createRandom, dailySeed, shuffle, pick } from './random.js';
import { placeWords, randomGrid, countKnots, scoreWord, validatePath, cellIndex, isAdjacent } from './grid.js';
import { WORD_SET, WORD_LIST, DAILY_TARGETS as TARGET_BANK, ANTONYMS } from './words.js';

export const THREAD_COLORS = [
  '#f2c14e', '#6ec6e8', '#8fd694', '#e88bb1', '#c9a7eb',
  '#ff8a5c', '#7fe0d4', '#f27d7d', '#b8e986', '#e8c96e',
];

export function gridCellAt(px, py) {
  const x = Math.floor((px - GRID_X) / CELL);
  const y = Math.floor((py - GRID_Y) / CELL);
  if (x < 0 || x >= GRID || y < 0 || y >= GRID) return null;
  return { x, y };
}

export function cellCenter(c) {
  return { x: GRID_X + c.x * CELL + CELL / 2, y: GRID_Y + c.y * CELL + CELL / 2 };
}

export function createGame() {
  const game = {
    mode: null, // 'daily' | 'blitz' | 'duel'
    letters: [],
    threads: [], // { word, path, color } in weave order
    threadCells: new Set(),
    path: [], // cells currently traced
    tracing: false,
    score: 0,
    xp: 0,
    message: '',
    messageAt: 0,
    // daily
    targets: [],
    hintsLeft: DAILY_HINTS,
    foundDaily: 0,
    dailySeed: 0,
    // blitz
    timeLeft: BLITZ_SECONDS,
    combo: 1,
    lastFindAt: 0,
    foundWords: new Set(),
    foundList: [],
    shufflesLeft: BLITZ_SHUFFLES,
    blitzHintsLeft: BLITZ_HINTS,
    freezeLeft: BLITZ_FREEZE,
    // duel
    rounds: [],
    duelRound: 0,
    duelLives: DUEL_LIVES,
    duelTimeLeft: DUEL_SECONDS_PER_ROUND,
    duelPicked: [],
    duelCorrect: 0,
    over: false,
    won: false,
  };

  function resetCommon() {
    game.threads = [];
    game.threadCells = new Set();
    game.path = [];
    game.tracing = false;
    game.score = 0;
    game.xp = 0;
    game.message = '';
    game.over = false;
    game.won = false;
  }

  function weaveWord(word, path) {
    const color = THREAD_COLORS[game.threads.length % THREAD_COLORS.length];
    const knots = countKnots(path, game.threadCells);
    game.threads.push({ word, path: path.slice(), color });
    for (const p of path) game.threadCells.add(cellIndex(p.x, p.y));
    return { color, knots };
  }

  // Staging helper for screenshots: weave a word without scoring rules.
  game.weaveForShot = function (word, path) {
    return weaveWord(word, path).knots;
  };

  function setMessage(text) {
    game.message = text;
    game.messageAt = performance.now();
  }

  game.startDaily = function (seed = dailySeed()) {
    resetCommon();
    game.mode = 'daily';
    game.dailySeed = seed;
    // Short words (5 letters or fewer) pack into 25 cells; retry the whole
    // placement with fresh randomness and keep the fullest grid, so the
    // hunt really hides 8 words on (almost) every date.
    const bank = [...new Map(TARGET_BANK.filter((t) => t.w.length <= 5).map((t) => [t.w, t])).values()];
    let best = null;
    for (let r = 0; r < 120; r += 1) {
      const rand = createRandom(seed * 7919 + r);
      const picks = shuffle(rand, bank).slice(0, DAILY_TARGETS);
      const { letters, placed } = placeWords(rand, picks.map((t) => t.w));
      const count = [...placed.values()].filter(Boolean).length;
      if (!best || count > best.count) best = { letters, placed, picks, count };
      if (count >= DAILY_TARGETS) break;
    }
    game.letters = best.letters;
    game.targets = best.picks.map((t) => ({
      w: t.w, clue: t.clue, found: false, path: best.placed.get(t.w) || null, hinted: false,
    }));
    game.foundDaily = 0;
    game.hintsLeft = DAILY_HINTS;
    setMessage(`Find all ${game.targets.filter((t) => t.path).length} words — the clues are on the right.`);
    return game;
  };

  game.startBlitz = function (seed = Math.floor(Math.random() * 4294967296)) {
    resetCommon();
    game.mode = 'blitz';
    const rand = createRandom(seed);
    game.letters = randomGrid(rand);
    game.timeLeft = BLITZ_SECONDS;
    game.combo = 1;
    game.lastFindAt = 0;
    game.foundWords = new Set();
    game.foundList = [];
    game.shufflesLeft = BLITZ_SHUFFLES;
    game.blitzHintsLeft = BLITZ_HINTS;
    game.freezeLeft = BLITZ_FREEZE;
    setMessage('90 seconds — weave any word of 3+ letters!');
    return game;
  };

  game.startDuel = function (seed = Math.floor(Math.random() * 4294967296)) {
    resetCommon();
    game.mode = 'duel';
    const rand = createRandom(seed);
    game.rounds = shuffle(rand, ANTONYMS).slice(0, DUEL_ROUNDS).map((pair) => ({
      w: pair.w, a: pair.a, clue: pair.clue,
      tiles: shuffle(rand, pair.a.split('')),
      picked: [], done: false, correct: false,
    }));
    game.duelRound = 0;
    game.duelLives = DUEL_LIVES;
    game.duelTimeLeft = DUEL_SECONDS_PER_ROUND;
    game.duelCorrect = 0;
    setMessage('Spell the OPPOSITE word from the tiles.');
    return game;
  };

  // --- tracing (Daily + Blitz share the grid) ---
  game.traceStart = function (cell) {
    if (game.mode !== 'daily' && game.mode !== 'blitz') return false;
    if (game.over) return false;
    game.tracing = true;
    game.path = [cell];
    return true;
  };

  game.traceTo = function (cell) {
    if (!game.tracing) return false;
    const last = game.path[game.path.length - 1];
    if (last.x === cell.x && last.y === cell.y) return false;
    if (game.path.some((p) => p.x === cell.x && p.y === cell.y)) return false;
    if (!isAdjacent(last, cell)) return false;
    game.path.push(cell);
    return true;
  };

  game.traceCancel = function () {
    game.tracing = false;
    game.path = [];
  };

  // Submit the traced path. Returns an event describing the outcome.
  game.submitPath = function (nowMs = performance.now()) {
    game.tracing = false;
    const path = game.path.slice();
    game.path = [];
    if (path.length < 3) return { type: 'short' };
    const word = path.map((p) => game.letters[cellIndex(p.x, p.y)]).join('');
    if (game.mode === 'daily') {
      const target = game.targets.find((t) => t.w === word && !t.found);
      if (!target) {
        const known = game.targets.some((t) => t.w === word);
        return { type: known ? 'already' : 'not-target', word };
      }
      target.found = true;
      target.path = path;
      game.foundDaily += 1;
      const { knots } = weaveWord(word, path);
      const pts = scoreWord(word, 1, knots);
      game.score += pts;
      game.xp += word.length * 10;
      if (game.foundDaily >= game.targets.filter((t) => t.path).length) {
        game.over = true;
        game.won = true;
      }
      setMessage(knots > 0 ? `${word} — ${knots} knot${knots > 1 ? 's' : ''}! +${pts}` : `${word}! +${pts}`);
      return { type: 'word', word, score: pts, knots, done: game.over };
    }
    // blitz
    if (game.foundWords.has(word.toLowerCase())) return { type: 'already', word };
    const v = validatePath(path, game.letters, WORD_SET);
    if (!v.ok) return { type: 'invalid', word, reason: v.reason };
    const inCombo = nowMs - game.lastFindAt <= COMBO_WINDOW_MS;
    game.combo = inCombo ? Math.min(game.combo + 1, COMBO_MAX) : 1;
    game.lastFindAt = nowMs;
    const { knots } = weaveWord(word, path);
    const pts = scoreWord(word, game.combo, knots);
    game.score += pts;
    game.xp += word.length * 5;
    game.foundWords.add(word.toLowerCase());
    game.foundList.unshift({ word, score: pts, knots, combo: game.combo });
    setMessage(`+${pts}  ${word}${game.combo > 1 ? `  x${game.combo} combo` : ''}${knots > 0 ? `  ${knots} knot${knots > 1 ? 's' : ''}` : ''}`);
    return { type: 'word', word, score: pts, knots, combo: game.combo };
  };

  game.useDailyHint = function () {
    if (game.mode !== 'daily' || game.hintsLeft <= 0) return null;
    const target = game.targets.find((t) => !t.found && !t.hinted && t.path);
    if (!target) return null;
    game.hintsLeft -= 1;
    target.hinted = true;
    return target;
  };

  game.useBlitzHint = function () {
    if (game.mode !== 'blitz' || game.blitzHintsLeft <= 0) return null;
    // First scan every straight line: a real word hiding in plain sight.
    const dirs = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    for (let y = 0; y < GRID; y += 1) {
      for (let x = 0; x < GRID; x += 1) {
        for (const [dx, dy] of dirs) {
          for (let len = 3; len <= 5; len += 1) {
            const path = [];
            let word = '';
            let ok = true;
            for (let i = 0; i < len; i += 1) {
              const nx = x + dx * i;
              const ny = y + dy * i;
              if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) { ok = false; break; }
              path.push({ x: nx, y: ny });
              word += game.letters[cellIndex(nx, ny)];
            }
            if (!ok) continue;
            if (WORD_SET.has(word.toLowerCase()) && !game.foundWords.has(word.toLowerCase())) {
              game.blitzHintsLeft -= 1;
              return { word, path };
            }
          }
        }
      }
    }
    // Then random walks for bent words.
    const rand = createRandom(Math.floor(Math.random() * 4294967296));
    for (let tries = 0; tries < 400; tries += 1) {
      let x = Math.floor(rand() * GRID);
      let y = Math.floor(rand() * GRID);
      const path = [{ x, y }];
      let word = game.letters[cellIndex(x, y)];
      const len = 3 + Math.floor(rand() * 3);
      for (let i = 1; i < len; i += 1) {
        const options = [];
        for (let dx = -1; dx <= 1; dx += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
            if (path.some((p) => p.x === nx && p.y === ny)) continue;
            options.push({ x: nx, y: ny });
          }
        }
        if (options.length === 0) break;
        const next = pick(rand, options);
        x = next.x;
        y = next.y;
        path.push(next);
        word += game.letters[cellIndex(x, y)];
      }
      if (word.length >= 3 && WORD_SET.has(word.toLowerCase()) && !game.foundWords.has(word.toLowerCase())) {
        game.blitzHintsLeft -= 1;
        return { word, path };
      }
    }
    return null;
  };

  game.shuffleBlitz = function (seed = Math.floor(Math.random() * 4294967296)) {
    if (game.mode !== 'blitz' || game.shufflesLeft <= 0) return false;
    game.shufflesLeft -= 1;
    game.letters = randomGrid(createRandom(seed));
    game.threads = [];
    game.threadCells = new Set();
    setMessage('Grid shuffled — fresh letters!');
    return true;
  };

  game.useFreeze = function () {
    if (game.mode !== 'blitz' || game.freezeLeft <= 0) return false;
    game.freezeLeft -= 1;
    game.timeLeft += 10;
    setMessage('+10 seconds frozen in!');
    return true;
  };

  // --- duel ---
  game.duelPick = function (tileIndex) {
    if (game.mode !== 'duel' || game.over) return { type: 'none' };
    const round = game.rounds[game.duelRound];
    if (!round || round.done) return { type: 'none' };
    if (round.picked.includes(tileIndex)) return { type: 'none' };
    round.picked.push(tileIndex);
    const spelled = round.picked.map((i) => round.tiles[i]).join('');
    if (spelled.length === round.a.length) {
      round.done = true;
      if (spelled === round.a) {
        round.correct = true;
        game.duelCorrect += 1;
        const speedBonus = Math.round(game.duelTimeLeft * 10);
        const pts = 100 + speedBonus;
        game.score += pts;
        game.xp += 25;
        setMessage(`${round.a} — correct! +${pts}`);
        return { type: 'correct', word: round.a, score: pts };
      }
      game.duelLives -= 1;
      if (game.duelLives <= 0) {
        game.over = true;
        game.won = game.duelCorrect >= 7;
      }
      setMessage(`Not quite — the answer was ${round.a}.`);
      return { type: 'wrong', word: round.a };
    }
    return { type: 'picked', spelled };
  };

  game.duelBackspace = function () {
    if (game.mode !== 'duel') return;
    const round = game.rounds[game.duelRound];
    if (round && !round.done) round.picked.pop();
  };

  game.duelNext = function () {
    if (game.mode !== 'duel') return;
    const round = game.rounds[game.duelRound];
    if (round && !round.done) {
      round.done = true;
      game.duelLives -= 1;
      if (game.duelLives <= 0) {
        game.over = true;
        game.won = game.duelCorrect >= 7;
        return;
      }
    }
    game.duelRound += 1;
    game.duelTimeLeft = DUEL_SECONDS_PER_ROUND;
    if (game.duelRound >= game.rounds.length) {
      game.over = true;
      game.won = game.duelCorrect >= 7;
    }
  };

  game.tick = function (dt) {
    if (game.over) return;
    if (game.mode === 'blitz') {
      game.timeLeft -= dt;
      if (game.timeLeft <= 10 && game.timeLeft + dt > 10) setMessage('10 seconds left!');
      if (game.timeLeft <= 0) {
        game.timeLeft = 0;
        game.over = true;
        game.won = game.foundList.length >= 5;
      }
    } else if (game.mode === 'duel') {
      game.duelTimeLeft -= dt;
      if (game.duelTimeLeft <= 0) {
        game.duelTimeLeft = 0;
        setMessage('Time up — next round.');
        game.duelNext();
      }
    }
  };

  return game;
}

// A word list the renderer can sample for the menu background.
export function sampleWord(rand) {
  return pick(rand, WORD_LIST).toUpperCase();
}
