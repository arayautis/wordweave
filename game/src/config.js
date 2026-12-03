// Wordweave tuning: every number that shapes a round lives here.
// Three modes share one grid engine: Daily Hunt (find 8 clued words),
// Blitz 90 (90 seconds, any valid word scores) and Antonym Duel
// (10 rounds, spell the opposite word from shuffled tiles).
export const GRID = 5; // the letter loom is always 5 x 5
export const CELL = 96; // pixels per grid cell on the 1280 x 720 canvas
export const GRID_X = 96; // top-left of the grid
export const GRID_Y = 150;

export const BLITZ_SECONDS = 90;
export const BLITZ_MIN_LEN = 3;
export const COMBO_WINDOW_MS = 6000; // a find inside this window raises the combo
export const COMBO_MAX = 8;

export const DAILY_TARGETS = 8; // words to find in the daily hunt
export const DAILY_HINTS = 3; // hint uses per daily round

export const DUEL_ROUNDS = 10;
export const DUEL_SECONDS_PER_ROUND = 20;
export const DUEL_LIVES = 3;

export const BLITZ_SHUFFLES = 3;
export const BLITZ_HINTS = 2;
export const BLITZ_FREEZE = 1; // +10 seconds, once per round

// Scoring: a word scores its length squared x 10, x combo, + 25% per knot
// (a cell where the new thread crosses a thread already woven).
export const KNOT_BONUS = 0.25;
export const HINT_XP_COST = 0; // hints are free but limited per round

// Five leagues: XP earned in every mode moves the player up the loom.
export const LEAGUES = [
  { name: 'Sprout', xp: 0, color: '#8fd694' },
  { name: 'Weaver', xp: 500, color: '#6ec6e8' },
  { name: 'Wordsmith', xp: 1500, color: '#c9a7eb' },
  { name: 'Lexicon', xp: 3500, color: '#f2c14e' },
  { name: 'Grand Loom', xp: 7000, color: '#ff8a5c' },
];

export const BEST_KEY = 'wordweave.best';
export const XP_KEY = 'wordweave.xp';
export const STREAK_KEY = 'wordweave.streak';
export const LAST_DAY_KEY = 'wordweave.lastday';
export const DAILY_DONE_KEY = 'wordweave.daily.done';
export const MUTE_KEY = 'wordweave.mute';

export const STEP = 1 / 60;
