// Boot and the one loop: input is read every frame, the game advances in
// fixed 1/60 s steps, and the renderer paints what is there.
// Screens: menu, howto, daily, blitz, duel, results, paused.
// ?shot=cover|daily|blitz|results (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame, gridCellAt } from './modes.js';
import { createInput, ACTION_CONFIRM, ACTION_CANCEL, ACTION_PAUSE, ACTION_HINT, ACTION_SHUFFLE } from './input.js';
import {
  createRenderer, SCREEN_MENU, SCREEN_HOWTO, SCREEN_DAILY, SCREEN_BLITZ,
  SCREEN_DUEL, SCREEN_RESULTS, SCREEN_PAUSED,
} from './render.js';
import { stageShot } from './shots.js';
import { createParticles } from './particles.js';
import {
  playClick, playLetter, playWord, playKnot, playBad, playWin, playTick,
  isMuted, toggleMute,
} from './audio.js';
import { addXp, readXp, readStreak, readBest, saveBest, recordDailyDone, dailyDoneToday } from './progress.js';
import { cellIndex } from './grid.js';

const W = 1280;
const H = 720;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame();
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const particles = createParticles();
renderer.resize(W, H);

let screen = SCREEN_MENU;
let under = null; // play screen under the pause overlay
let results = null;
let muted = isMuted();
let cursor = { x: 2, y: 2 }; // keyboard trace cursor on the grid
let lastTickSecond = -1;
let resultsBanked = false;
let hintFlashUntil = 0;
let wasDown = false;

// Scale pointer coordinates from CSS pixels to the 1280 x 720 canvas.
function scalePoint(p) {
  const r = canvas.getBoundingClientRect();
  return { x: (p.x * W) / r.width, y: (p.y * H) / r.height, down: p.down };
}

function announce(message) {
  status.textContent = message;
}

function buildResults() {
  if (game.mode === 'daily') {
    const placed = game.targets.filter((t) => t.path).length;
    return {
      headline: game.won
        ? 'All words found — the daily loom is complete!'
        : `${game.foundDaily} of ${placed} words woven today.`,
      rows: [
        ['Mode', 'Daily Hunt'],
        ['Words found', `${game.foundDaily} / ${placed}`],
        ['Score', game.score],
        ['XP earned', `+${game.xp} XP`],
        ['Daily streak', `${readStreak()} day${readStreak() === 1 ? '' : 's'}`],
      ],
    };
  }
  if (game.mode === 'blitz') {
    const best = game.foundList.reduce((m, f) => (f.score > m.score ? f : m), { word: '—', score: 0 });
    return {
      headline: game.won ? 'Five words or more — a fine blitz!' : 'Time! The loom rests.',
      rows: [
        ['Mode', 'Blitz 90'],
        ['Words found', game.foundList.length],
        ['Best word', `${best.word} (+${best.score})`],
        ['Score', game.score],
        ['XP earned', `+${game.xp} XP`],
        ['Best Blitz score', readBest()],
      ],
    };
  }
  return {
    headline: game.won ? 'Duel won — the opposites bow to you!' : 'Duel over — the opposites win this time.',
    rows: [
      ['Mode', 'Antonym Duel'],
      ['Correct answers', `${game.duelCorrect} / ${game.rounds.length}`],
      ['Lives left', game.duelLives],
      ['Score', game.score],
      ['XP earned', `+${game.xp} XP`],
    ],
  };
}

function bankResults() {
  if (resultsBanked) return;
  resultsBanked = true;
  addXp(game.xp);
  if (game.mode === 'blitz') saveBest(game.score);
  if (game.mode === 'daily' && game.won) recordDailyDone();
  results = buildResults();
  if (game.won) playWin();
  announce(`Round over. Score ${game.score}. ${results.headline}`);
}

function startMode(mode) {
  resultsBanked = false;
  results = null;
  hintFlashUntil = 0;
  if (mode === 'daily') {
    game.startDaily();
    screen = SCREEN_DAILY;
    announce(`Daily Hunt. ${game.targets.filter((t) => t.path).length} words hidden. Read the clues on the right.`);
  } else if (mode === 'blitz') {
    game.startBlitz();
    screen = SCREEN_BLITZ;
    announce('Blitz 90. Ninety seconds. Any real word of three or more letters scores.');
  } else {
    game.startDuel();
    screen = SCREEN_DUEL;
    announce('Antonym Duel. Ten rounds. Spell the opposite word from the tiles.');
  }
  cursor = { x: 2, y: 2 };
}

function goMenu() {
  screen = SCREEN_MENU;
  under = null;
  results = null;
  announce('Wordweave menu. Choose Daily Hunt, Blitz 90, or Antonym Duel.');
}

function pauseGame() {
  if (screen === SCREEN_DAILY || screen === SCREEN_BLITZ || screen === SCREEN_DUEL) {
    under = screen;
    screen = SCREEN_PAUSED;
    announce('Paused.');
  }
}

function resumeGame() {
  if (under) {
    screen = under;
    under = null;
    announce('Playing.');
  }
}

function handleButton(id) {
  playClick();
  if (id === 'mute') { muted = toggleMute(); return; }
  if (id === 'play-daily') { startMode('daily'); return; }
  if (id === 'play-blitz') { startMode('blitz'); return; }
  if (id === 'play-duel') { startMode('duel'); return; }
  if (id === 'howto') { screen = SCREEN_HOWTO; return; }
  if (id === 'back-menu' || id === 'menu') { goMenu(); return; }
  if (id === 'again') { startMode(game.mode); return; }
  if (id === 'pause') { pauseGame(); return; }
  if (id === 'resume') { resumeGame(); return; }
  if (id === 'quit') { goMenu(); return; }
  if (id === 'hint') {
    if (screen === SCREEN_DAILY) {
      const t = game.useDailyHint();
      if (t) {
        playLetter();
        announce(`Hint: a word starts with ${t.w[0]}. ${t.clue}`);
      }
    } else if (screen === SCREEN_BLITZ) {
      const found = game.useBlitzHint();
      if (found) {
        game.path = found.path.slice();
        hintFlashUntil = performance.now() + 1500;
        announce(`Hint: ${found.word} is hiding in the grid.`);
      }
    }
    return;
  }
  if (id === 'shuffle') {
    if (game.shuffleBlitz()) playLetter();
    return;
  }
  if (id === 'freeze') {
    if (game.useFreeze()) playLetter();
    return;
  }
  if (id === 'duel-skip') {
    game.duelNext();
    playClick();
    return;
  }
  if (id.startsWith('tile-')) {
    const idx = Number.parseInt(id.slice(5), 10);
    const ev = game.duelPick(idx);
    if (ev.type === 'picked') playLetter();
    else if (ev.type === 'correct') {
      playWord();
      const round = game.rounds[game.duelRound];
      if (round) {
        const c = { x: 336, y: 300 };
        particles.burst(c.x, c.y, '#8fd694', 30);
      }
      setTimeout(() => game.duelNext(), 650);
    } else if (ev.type === 'wrong') {
      playBad();
      setTimeout(() => game.duelNext(), 900);
    }
  }
}

function handleActions() {
  const actions = input.takeActions();
  if (actions & ACTION_PAUSE) {
    if (screen === SCREEN_PAUSED) resumeGame();
    else pauseGame();
    return;
  }
  if (screen === SCREEN_PAUSED) {
    if (actions & ACTION_CANCEL) resumeGame();
    return;
  }
  if (screen === SCREEN_MENU) {
    if (actions & ACTION_CONFIRM) startMode('daily');
    return;
  }
  if (screen === SCREEN_HOWTO) {
    if (actions & ACTION_CANCEL || actions & ACTION_CONFIRM) goMenu();
    return;
  }
  if (screen === SCREEN_RESULTS) {
    if (actions & ACTION_CONFIRM) startMode(game.mode);
    else if (actions & ACTION_CANCEL) goMenu();
    return;
  }
  if (screen === SCREEN_DAILY || screen === SCREEN_BLITZ) {
    if (actions & ACTION_CANCEL) {
      if (game.path.length > 0) game.traceCancel();
      else pauseGame();
    }
    if (actions & ACTION_HINT) handleButton('hint');
    if (actions & ACTION_SHUFFLE && screen === SCREEN_BLITZ) handleButton('shuffle');
    // Keyboard tracing: arrows move the cursor, Space adds its cell.
    const moved = { x: cursor.x, y: cursor.y };
    if (input.takeKey('ArrowUp')) moved.y -= 1;
    if (input.takeKey('ArrowDown')) moved.y += 1;
    if (input.takeKey('ArrowLeft')) moved.x -= 1;
    if (input.takeKey('ArrowRight')) moved.x += 1;
    cursor.x = Math.max(0, Math.min(4, moved.x));
    cursor.y = Math.max(0, Math.min(4, moved.y));
    if (input.takeKey('Space')) {
      if (game.path.length === 0) game.traceStart({ ...cursor });
      else game.traceTo({ ...cursor });
      playLetter();
    }
    if (input.takeKey('Backspace')) {
      game.path.pop();
      if (game.path.length === 0) game.traceCancel();
    }
    if (input.takeKey('Enter')) submitTrace();
    return;
  }
  if (screen === SCREEN_DUEL) {
    if (actions & ACTION_CANCEL) pauseGame();
    if (input.takeKey('Backspace')) game.duelBackspace();
    // Type a letter to pick the first unused tile holding it.
    for (const code of ['KeyA', 'KeyB', 'KeyC', 'KeyD', 'KeyE', 'KeyF', 'KeyG', 'KeyH', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyM', 'KeyN', 'KeyO', 'KeyP', 'KeyQ', 'KeyR', 'KeyS', 'KeyT', 'KeyU', 'KeyV', 'KeyW', 'KeyX', 'KeyY', 'KeyZ']) {
      if (input.takeKey(code)) {
        const letter = code.slice(3);
        const round = game.rounds[game.duelRound];
        if (round && !round.done) {
          const idx = round.tiles.findIndex((t, i) => t === letter && !round.picked.includes(i));
          if (idx >= 0) handleButton(`tile-${idx}`);
        }
      }
    }
  }
}

function submitTrace() {
  if (game.path.length === 0) return;
  const ev = game.submitPath();
  if (ev.type === 'word') {
    playWord();
    const last = game.threads[game.threads.length - 1];
    if (last) {
      const c = { x: 336, y: 390 };
      particles.burst(c.x, c.y, last.color, 26);
      if (ev.knots > 0) {
        playKnot();
        particles.sparkle(c.x, c.y);
      }
    }
    if (ev.done) {
      bankResults();
      screen = SCREEN_RESULTS;
    }
  } else if (ev.type === 'invalid' || ev.type === 'not-target') {
    playBad();
  } else if (ev.type === 'already') {
    playBad();
  }
}

function handlePointer() {
  const p = scalePoint(input.pointer());
  const click = input.takeClick();
  if (click) {
    const cp = scalePoint(click);
    const btns = lastButtons;
    const hit = btns.find((b) => cp.x >= b.x && cp.x <= b.x + b.w && cp.y >= b.y && cp.y <= b.y + b.h);
    if (hit) {
      // Pause overlay only answers its own buttons.
      if (screen === SCREEN_PAUSED && hit.id !== 'resume' && hit.id !== 'quit' && hit.id !== 'mute') return;
      wasDown = p.down;
      handleButton(hit.id);
      return;
    }
    // A click that hits no button falls through: a mouse-up on the grid
    // still has to submit the trace it ends.
  }
  if (screen !== SCREEN_DAILY && screen !== SCREEN_BLITZ) return;
  // Mouse tracing on the grid.
  const cell = gridCellAt(p.x, p.y);
  if (p.down && !wasDown) {
    game.path = [];
    hintFlashUntil = 0;
    if (cell) game.traceStart(cell);
  } else if (p.down && wasDown) {
    if (cell) {
      const before = game.path.length;
      if (game.traceTo(cell) && game.path.length > before) playLetter();
    }
  } else if (!p.down && wasDown) {
    if (game.tracing) submitTrace();
  }
  wasDown = p.down;
}

function step(dt) {
  if (screen === SCREEN_DAILY || screen === SCREEN_BLITZ || screen === SCREEN_DUEL) {
    const before = game.mode === 'blitz' ? Math.ceil(game.timeLeft) : -1;
    game.tick(dt);
    if (game.mode === 'blitz' && before !== -1) {
      const now = Math.ceil(game.timeLeft);
      if (now !== before && now <= 5 && now > 0) playTick();
      lastTickSecond = now;
    }
    if (game.over) {
      bankResults();
      screen = SCREEN_RESULTS;
    }
  }
  particles.step(dt);
  if (hintFlashUntil && performance.now() > hintFlashUntil) {
    hintFlashUntil = 0;
    game.path = [];
  }
}

let lastButtons = [];

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, MAX_FRAME);
  last = now;
  handleActions();
  handlePointer();
  step(dt);
  const view = {
    screen,
    under,
    game,
    results,
    hover: scalePoint(input.pointer()),
    pointer: scalePoint(input.pointer()),
    time: now,
    muted,
    cursor: (screen === SCREEN_DAILY || screen === SCREEN_BLITZ) ? cursor : null,
  };
  lastButtons = renderer.draw(view);
}

let last = performance.now();

function runShot(name) {
  const staged = stageShot(name, game);
  let painted = 0;
  function paint() {
    const view = {
      screen: staged.screen,
      under: null,
      game: staged.game,
      results: staged.results,
      hover: { x: -1, y: -1 },
      pointer: { x: -1, y: -1 },
      time: performance.now(),
      muted,
      cursor: null,
    };
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  announce('Wordweave. Choose Daily Hunt, Blitz 90, or Antonym Duel.');
  requestAnimationFrame(frame);
}

// Exposed for headless playtests: the live game, screen and helpers.
window.__game = game;
window.__wordweave = {
  get screen() { return screen; },
  startMode,
  goMenu,
  get results() { return results; },
  debugPointer() { return { ...scalePoint(input.pointer()), wasDown, buttons: lastButtons.length }; },
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (screen === SCREEN_DAILY || screen === SCREEN_BLITZ || screen === SCREEN_DUEL)) {
    pauseGame();
  }
});

if (shot) runShot(shot);
else runGame();
