// Progression: XP, five leagues, daily streak and best scores, all kept
// in localStorage so a returning player keeps climbing the loom.
import { LEAGUES, XP_KEY, STREAK_KEY, LAST_DAY_KEY, DAILY_DONE_KEY, BEST_KEY } from './config.js';
import { dateKey } from './random.js';

function readInt(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeInt(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage off: progress lasts this visit only.
  }
}

export function readXp() {
  return readInt(XP_KEY);
}

export function addXp(amount) {
  const total = readXp() + amount;
  writeInt(XP_KEY, total);
  return total;
}

export function leagueFor(xp) {
  let current = LEAGUES[0];
  for (const league of LEAGUES) {
    if (xp >= league.xp) current = league;
  }
  const idx = LEAGUES.indexOf(current);
  const next = LEAGUES[idx + 1] ?? null;
  return { current, next, idx };
}

export function readStreak() {
  return readInt(STREAK_KEY);
}

export function readBest() {
  return readInt(BEST_KEY);
}

export function saveBest(value) {
  if (value > readBest()) writeInt(BEST_KEY, value);
}

// Call when a daily hunt is completed: streak grows only on consecutive
// UTC days; a missed day resets it to 1.
export function recordDailyDone() {
  const today = dateKey();
  let last = '';
  try {
    last = window.localStorage.getItem(LAST_DAY_KEY) ?? '';
  } catch {
    last = '';
  }
  let streak = readStreak();
  if (last === today) return streak; // already counted today
  const yesterday = new Date(Date.now() - 86400000);
  if (last === dateKey(yesterday)) streak += 1;
  else streak = 1;
  writeInt(STREAK_KEY, streak);
  try {
    window.localStorage.setItem(LAST_DAY_KEY, today);
    window.localStorage.setItem(DAILY_DONE_KEY, today);
  } catch {
    // ignore
  }
  return streak;
}

export function dailyDoneToday() {
  try {
    return window.localStorage.getItem(DAILY_DONE_KEY) === dateKey();
  } catch {
    return false;
  }
}
