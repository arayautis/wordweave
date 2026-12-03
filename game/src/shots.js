// Staged screenshots: ?shot=cover|daily|blitz|results (with &seed=N) paints
// a fixed scene instead of running the loop, twice, then sets
// window.__shotReady. The cover is the menu, daily shows a hunt in
// progress with threads woven, blitz shows a combo in full swing, and
// results shows a finished daily hunt.
import { createRandom } from './random.js';
import { scoreWord } from './grid.js';
import { WORD_SET } from './words.js';

const DIRS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

export function stageShot(name, game) {
  if (name === 'daily') {
    game.startDaily(20261203);
    // Weave the first three placed targets so threads and knots show.
    let woven = 0;
    for (const t of game.targets) {
      if (woven >= 3) break;
      if (!t.path) continue;
      t.found = true;
      game.weaveForShot(t.w, t.path);
      game.foundDaily += 1;
      game.score += scoreWord(t.w, 1, 0);
      woven += 1;
    }
    const first = game.targets.find((t) => t.found);
    game.message = first ? `${first.w}! +${scoreWord(first.w, 1, 0)} — trace the next clue…` : 'Trace the words the clues describe!';
    game.messageAt = performance.now();
    return { screen: 'daily', game, results: null, under: null };
  }
  if (name === 'blitz') {
    game.startBlitz(20261203);
    // Weave two real words found in the seeded grid by straight walks.
    const found = weaveAnyWords(game, 2);
    game.score = found.reduce((s, f) => s + f.score, 0);
    game.combo = 3;
    game.timeLeft = 47;
    game.foundList = found.slice().reverse().map((f) => ({
      word: f.word, score: f.score, knots: f.knots, combo: 3,
    }));
    game.message = found.length
      ? `${found[found.length - 1].word}! +${found[found.length - 1].score}  x3 combo`
      : 'Trace any word of 3+ letters!';
    game.messageAt = performance.now();
    return { screen: 'blitz', game, results: null, under: null };
  }
  if (name === 'results') {
    game.startDaily(20261203);
    for (const t of game.targets) {
      if (t.path) {
        t.found = true;
        game.weaveForShot(t.w, t.path);
        game.foundDaily += 1;
        game.score += scoreWord(t.w, 1, 0);
      }
    }
    game.over = true;
    game.won = true;
    game.xp = 240;
    return {
      screen: 'results',
      game,
      results: {
        headline: 'All 8 words found — the daily loom is complete!',
        rows: [
          ['Mode', 'Daily Hunt — 3 Dec 2026'],
          ['Words found', `${game.foundDaily} / ${game.targets.filter((t) => t.path).length}`],
          ['Score', game.score],
          ['XP earned', `+${game.xp} XP`],
          ['Daily streak', 'Keep it alive tomorrow!'],
        ],
      },
      under: null,
    };
  }
  return { screen: 'menu', game, results: null, under: null };
}

// Brute force: straight-line walks over the seeded Blitz grid until real
// words turn up, then weave them.
function weaveAnyWords(game, count) {
  const rand = createRandom(99);
  const found = [];
  const seen = new Set();
  for (let tries = 0; tries < 3000 && found.length < count; tries += 1) {
    const sx = Math.floor(rand() * 5);
    const sy = Math.floor(rand() * 5);
    const [dx, dy] = DIRS[Math.floor(rand() * DIRS.length)];
    const len = 3 + Math.floor(rand() * 3);
    const path = [];
    let word = '';
    let ok = true;
    for (let i = 0; i < len; i += 1) {
      const x = sx + dx * i;
      const y = sy + dy * i;
      if (x < 0 || x >= 5 || y < 0 || y >= 5) { ok = false; break; }
      path.push({ x, y });
      word += game.letters[y * 5 + x];
    }
    if (!ok) continue;
    if (seen.has(word.toLowerCase())) continue;
    if (!WORD_SET.has(word.toLowerCase())) continue;
    seen.add(word.toLowerCase());
    const knots = game.weaveForShot(word, path);
    const score = scoreWord(word, 1, knots);
    found.push({ word, score, knots });
  }
  return found;
}
