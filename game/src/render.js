// Wordweave renderer: one canvas, every screen drawn by hand.
// Screens: menu, howto, daily, blitz, duel, results, paused.
// The renderer records every button it draws; main.js asks for the list
// after each draw and routes clicks to them.
import { GRID, CELL, GRID_X, GRID_Y, DUEL_ROUNDS } from './config.js';
import { cellIndex } from './grid.js';
import { cellCenter } from './modes.js';
import { leagueFor, readXp, readStreak, readBest } from './progress.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_DAILY = 'daily';
export const SCREEN_BLITZ = 'blitz';
export const SCREEN_DUEL = 'duel';
export const SCREEN_RESULTS = 'results';
export const SCREEN_PAUSED = 'paused';

const W = 1280;
const H = 720;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let buttons = [];
  let motes = [];
  for (let i = 0; i < 26; i += 1) {
    motes.push({
      x: Math.random() * W, y: Math.random() * H,
      ch: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)],
      s: 14 + Math.random() * 26, v: 6 + Math.random() * 14,
      a: 0.04 + Math.random() * 0.07,
    });
  }

  function button(id, x, y, w, h, label, opts = {}) {
    const hover = opts.hover && opts.hover.x >= x && opts.hover.x <= x + w && opts.hover.y >= y && opts.hover.y <= y + h;
    ctx.save();
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = opts.disabled ? '#3a3049' : hover ? (opts.accent || '#f2c14e') : (opts.fill || '#2e2440');
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = opts.disabled ? '#554a6b' : (opts.accent || '#f2c14e');
    ctx.globalAlpha = opts.disabled ? 0.5 : 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = opts.disabled ? '#8a7fa3' : (hover ? '#1d1426' : '#f5efe0');
    ctx.font = `bold ${opts.fontSize || 20}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
    if (!opts.disabled) buttons.push({ id, x, y, w, h });
  }

  function background(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#241832');
    g.addColorStop(0.55, '#1d1426');
    g.addColorStop(1, '#160f1e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const m of motes) {
      const y = (m.y + t * m.v) % (H + 40) - 20;
      ctx.globalAlpha = m.a;
      ctx.fillStyle = '#c9a7eb';
      ctx.font = `bold ${m.s}px Georgia, serif`;
      ctx.fillText(m.ch, m.x, y);
    }
    ctx.restore();
  }

  function topBar(title, sub, hover, muted) {
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, 48, 52);
    ctx.fillStyle = '#b9a8d6';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(sub, 48, 80);
    button('mute', 1130, 24, 102, 40, muted ? 'Sound: Off' : 'Sound: On', { fontSize: 15, hover });
  }

  function scoreChip(x, y, label, value) {
    ctx.save();
    rr(ctx, x, y, 170, 54, 10);
    ctx.fillStyle = '#2e2440';
    ctx.fill();
    ctx.strokeStyle = '#554a6b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#b9a8d6';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 12, y + 20);
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(String(value), x + 12, y + 44);
    ctx.restore();
  }

  function drawThreads(game) {
    for (const thread of game.threads) {
      ctx.save();
      ctx.strokeStyle = thread.color;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      thread.path.forEach((p, i) => {
        const c = cellCenter(p);
        if (i === 0) ctx.moveTo(c.x, c.y);
        else ctx.lineTo(c.x, c.y);
      });
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTrace(game, pointer) {
    if (game.path.length === 0) return;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    game.path.forEach((p, i) => {
      const c = cellCenter(p);
      if (i === 0) ctx.moveTo(c.x, c.y);
      else ctx.lineTo(c.x, c.y);
    });
    if (game.tracing && pointer) ctx.lineTo(pointer.x, pointer.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawGrid(game, opts = {}) {
    // board
    ctx.save();
    rr(ctx, GRID_X - 12, GRID_Y - 12, GRID * CELL + 24, GRID * CELL + 24, 16);
    ctx.fillStyle = '#251b33';
    ctx.fill();
    ctx.strokeStyle = '#4a3a63';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    // Tiles first, then the woven threads, then the letters on top of both.
    for (let y = 0; y < GRID; y += 1) {
      for (let x = 0; x < GRID; x += 1) {
        const idx = cellIndex(x, y);
        const cx = GRID_X + x * CELL;
        const cy = GRID_Y + y * CELL;
        const inPath = game.path.some((p) => p.x === x && p.y === y);
        const threaded = game.threadCells.has(idx);
        ctx.save();
        rr(ctx, cx + 4, cy + 4, CELL - 8, CELL - 8, 12);
        ctx.fillStyle = inPath ? '#f2c14e' : threaded ? '#3a2d52' : '#33264a';
        ctx.fill();
        ctx.lineWidth = inPath ? 3 : 1.5;
        ctx.strokeStyle = inPath ? '#ffe9a8' : '#554a6b';
        ctx.stroke();
        ctx.restore();
      }
    }
    drawThreads(game);
    // Letters sit on top of the threads so both stay readable.
    for (let y = 0; y < GRID; y += 1) {
      for (let x = 0; x < GRID; x += 1) {
        const idx = cellIndex(x, y);
        const cx = GRID_X + x * CELL;
        const cy = GRID_Y + y * CELL;
        const inPath = game.path.some((p) => p.x === x && p.y === y);
        ctx.save();
        ctx.fillStyle = inPath ? '#1d1426' : '#f5efe0';
        ctx.font = 'bold 44px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(game.letters[idx] || '?', cx + CELL / 2, cy + CELL / 2 + 2);
        ctx.restore();
      }
    }
    // hint markers: first letter of an unhinted daily target glows
    if (opts.hintCells) {
      for (const p of opts.hintCells) {
        const c = cellCenter(p);
        ctx.save();
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 40, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    // keyboard trace cursor: a white frame on the cell arrows move to
    if (opts.cursor) {
      const cx = GRID_X + opts.cursor.x * CELL;
      const cy = GRID_Y + opts.cursor.y * CELL;
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      rr(ctx, cx + 8, cy + 8, CELL - 16, CELL - 16, 10);
      ctx.stroke();
      ctx.restore();
    }
    drawTrace(game, opts.pointer);
  }

  function messageLine(game) {
    if (!game.message) return;
    if (performance.now() - game.messageAt > 4000) return;
    ctx.save();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, W / 2, 690);
    ctx.restore();
  }

  function drawMenu(view) {
    const { hover } = view;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 92px Georgia, serif';
    ctx.fillText('WORDWEAVE', W / 2, 128);
    ctx.fillStyle = '#e8c96e';
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillText('Trace words. Weave threads. Cross them for knots.', W / 2, 168);
    ctx.fillStyle = '#b9a8d6';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Daily Hunt  •  90s Blitz  •  Antonym Duel  —  2,000-word bank, 3 power-ups, 5 leagues, streaks & combos', W / 2, 200);
    ctx.restore();

    const xp = readXp();
    const { current, next } = leagueFor(xp);
    const streak = readStreak();
    const best = readBest();
    ctx.save();
    rr(ctx, 340, 222, 600, 64, 12);
    ctx.fillStyle = '#2e2440';
    ctx.fill();
    ctx.strokeStyle = '#554a6b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = current.color;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`League: ${current.name}`, 360, 250);
    ctx.fillStyle = '#f5efe0';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(`XP ${xp}${next ? `  •  ${next.xp - xp} XP to ${next.name}` : '  •  top league!'}`, 360, 272);
    ctx.textAlign = 'right';
    ctx.fillText(`🔥 ${streak}-day streak   •   Best Blitz ${best}`, 920, 250);
    ctx.restore();

    const cards = [
      { id: 'daily', title: 'DAILY HUNT', desc: 'One fresh grid every day. Find the 8 hidden words the clues describe.', tag: 'New puzzle daily' },
      { id: 'blitz', title: 'BLITZ 90', desc: '90 seconds. Any real word scores. Fast finds build combos.', tag: 'Arcade rush' },
      { id: 'duel', title: 'ANTONYM DUEL', desc: '10 rounds. Spell the opposite word from shuffled tiles.', tag: '3 lives' },
    ];
    cards.forEach((card, i) => {
      const x = 140 + i * 340;
      const y = 312;
      ctx.save();
      rr(ctx, x, y, 320, 190, 16);
      ctx.fillStyle = '#2a1f3d';
      ctx.fill();
      ctx.strokeStyle = '#6b558f';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f2c14e';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(card.title, x + 160, y + 44);
      ctx.fillStyle = '#d8cde8';
      ctx.font = '16px system-ui, sans-serif';
      wrapText(ctx, card.desc, 280).forEach((line, li) => {
        ctx.fillText(line, x + 160, y + 82 + li * 22);
      });
      ctx.fillStyle = '#8fd694';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText(card.tag, x + 160, y + 182);
      ctx.restore();
      button(`play-${card.id}`, x + 60, y + 126, 200, 40, 'PLAY', { fontSize: 18, hover });
    });

    button('howto', 440, 540, 200, 48, 'HOW TO PLAY', { hover });
    button('mute', 660, 540, 200, 48, view.muted ? 'SOUND: OFF' : 'SOUND: ON', { hover });
    ctx.save();
    ctx.fillStyle = '#8a7fa3';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Mouse: drag across letters to trace a word  •  Keyboard: arrows + Space to trace, Enter to submit, H hint, P pause', W / 2, 630);
    ctx.fillText('Cross an old thread with a new word and the crossing cell is a KNOT: +25% score each.', W / 2, 654);
    ctx.restore();
  }

  function drawHowto(view) {
    const { hover } = view;
    topBar('How to play Wordweave', 'Three modes, one loom — trace words, weave threads, cross them for knots.', hover, view.muted);
    const lines = [
      ['THE TWIST — WEAVE & KNOTS', 'Every word you find leaves a coloured thread on the grid. Trace a new word across a cell an old thread already passes through and that crossing is a KNOT: +25% score per knot. Plan your paths so threads cross.'],
      ['DAILY HUNT', 'One date-seeded grid a day, the same for everyone. Eight words are hidden in it; the clues sit on the right. Find all eight to keep your daily streak alive. 3 hints per day reveal a word’s first letter.'],
      ['BLITZ 90', '90 seconds, a fresh random grid. Any real word of 3+ letters scores (length² × 10). Find words quickly to raise your combo up to ×8. Shuffle (3×), Hint (2×) and Freeze +10s (1×) are your power-ups.'],
      ['ANTONYM DUEL', 'Ten rounds, three lives. Each round shows a word — spell its OPPOSITE from the shuffled tiles before the 20-second timer runs out. Faster answers pay a speed bonus. Get 7+ right to win.'],
      ['CONTROLS', 'Mouse: drag across adjacent letters (including diagonals), release to submit. Keyboard: arrow keys move the cursor, Space adds a letter, Enter submits, Backspace undoes, H hint, P pause, Esc cancel.'],
      ['PROGRESS', 'Every word earns XP. Climb five leagues: Sprout → Weaver → Wordsmith → Lexicon → Grand Loom. Your best Blitz score and daily streak are saved on this device.'],
    ];
    let y = 112;
    for (const [head, body] of lines) {
      ctx.save();
      ctx.fillStyle = '#f2c14e';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(head, 64, y);
      ctx.fillStyle = '#d8cde8';
      ctx.font = '16px system-ui, sans-serif';
      wrapText(ctx, body, 1150).forEach((line, li) => {
        ctx.fillText(line, 64, y + 24 + li * 21);
      });
      ctx.restore();
      y += 24 + wrapText(ctx, body, 1150).length * 21 + 14;
    }
    button('back-menu', 540, 648, 200, 44, 'BACK TO MENU', { hover });
  }

  function rightPanel(view, game, children) {
    const x = 620;
    ctx.save();
    rr(ctx, x, 110, 612, 560, 16);
    ctx.fillStyle = '#251b33';
    ctx.fill();
    ctx.strokeStyle = '#4a3a63';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    children(x);
  }

  function drawDaily(view) {
    const { game, hover, pointer } = view;
    topBar('Daily Hunt', 'Find all 8 clued words — cross old threads for knot bonuses.', hover, view.muted);
    scoreChip(620, 110, 'SCORE', game.score);
    scoreChip(806, 110, 'FOUND', `${game.foundDaily} / ${game.targets.filter((t) => t.path).length}`);
    scoreChip(992, 110, 'HINTS', game.hintsLeft);
    ctx.save();
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CLUES — trace the word each clue describes:', 640, 200);
    ctx.restore();
    game.targets.forEach((t, i) => {
      const y = 226 + i * 34;
      ctx.save();
      ctx.font = '16px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = t.found ? '#8fd694' : '#d8cde8';
      const shown = t.found ? `${t.w}  ✓` : t.hinted ? `${t.w[0]}${'·'.repeat(Math.max(t.w.length - 1, 0))} — ${t.clue}` : `? — ${t.clue}`;
      ctx.fillText(shown, 640, y);
      ctx.restore();
    });
    button('hint', 640, 500, 130, 44, `HINT (${game.hintsLeft})`, { disabled: game.hintsLeft <= 0 || game.over, hover });
    button('pause', 790, 500, 130, 44, 'PAUSE', { hover });
    button('quit', 940, 500, 130, 44, 'QUIT', { hover });
    ctx.save();
    ctx.fillStyle = '#8a7fa3';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Drag across letters to trace. Release to submit.', 640, 570);
    ctx.fillText('Threads stay woven — cross them for knots (+25% each).', 640, 594);
    ctx.restore();
    const hintCells = [];
    for (const t of game.targets) {
      if (t.hinted && !t.found && t.path) hintCells.push(t.path[0]);
    }
    drawGrid(game, { hintCells, pointer, cursor: view.cursor });
    messageLine(game);
  }

  function drawBlitz(view) {
    const { game, hover, pointer } = view;
    const secs = Math.max(0, Math.ceil(game.timeLeft));
    const urgent = game.timeLeft <= 10 && !game.over;
    topBar('Blitz 90', 'Any real word of 3+ letters scores — fast finds raise your combo.', hover, view.muted);
    scoreChip(620, 110, 'SCORE', game.score);
    scoreChip(806, 110, 'COMBO', `x${game.combo}`);
    const tc = urgent ? '#ff7a6e' : '#f5efe0';
    ctx.save();
    rr(ctx, 992, 110, 170, 54, 10);
    ctx.fillStyle = urgent ? '#4a1f1a' : '#2e2440';
    ctx.fill();
    ctx.strokeStyle = urgent ? '#ff7a6e' : '#554a6b';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#b9a8d6';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TIME', 1004, 130);
    ctx.fillStyle = tc;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 1004, 154);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WORDS FOUND — newest first:', 640, 200);
    ctx.restore();
    game.foundList.slice(0, 9).forEach((f, i) => {
      ctx.save();
      ctx.font = '16px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#d8cde8';
      ctx.fillText(`${f.word}  +${f.score}${f.combo > 1 ? `  x${f.combo}` : ''}${f.knots > 0 ? `  ${f.knots} knot${f.knots > 1 ? 's' : ''}` : ''}`, 640, 226 + i * 26);
      ctx.restore();
    });
    if (game.foundList.length === 0) {
      ctx.save();
      ctx.fillStyle = '#8a7fa3';
      ctx.font = '16px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('No words yet — trace your first word!', 640, 226);
      ctx.restore();
    }
    button('shuffle', 640, 470, 130, 44, `SHUFFLE (${game.shufflesLeft})`, { disabled: game.shufflesLeft <= 0 || game.over, hover });
    button('hint', 790, 470, 130, 44, `HINT (${game.blitzHintsLeft})`, { disabled: game.blitzHintsLeft <= 0 || game.over, hover });
    button('freeze', 940, 470, 130, 44, `FREEZE (${game.freezeLeft})`, { disabled: game.freezeLeft <= 0 || game.over, hover });
    button('pause', 1090, 470, 72, 44, 'II', { hover });
    ctx.save();
    ctx.fillStyle = '#8a7fa3';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Score = length² × 10 × combo, +25% per knot crossed.', 640, 540);
    ctx.fillText('Find a word within 6s of the last one to raise the combo.', 640, 564);
    ctx.restore();
    drawGrid(game, { pointer, cursor: view.cursor });
    messageLine(game);
  }

  function drawDuel(view) {
    const { game, hover } = view;
    topBar('Antonym Duel', 'Spell the OPPOSITE word from the tiles — 10 rounds, 3 lives.', hover, view.muted);
    const round = game.rounds[game.duelRound];
    scoreChip(620, 110, 'SCORE', game.score);
    scoreChip(806, 110, 'ROUND', `${Math.min(game.duelRound + 1, DUEL_ROUNDS)} / ${DUEL_ROUNDS}`);
    scoreChip(992, 110, 'LIVES', '♥'.repeat(Math.max(game.duelLives, 0)) + '♡'.repeat(Math.max(DUEL_ROUNDS - game.duelLives, 0)).slice(0, 3));
    // timer bar
    ctx.save();
    rr(ctx, 96, 110, 480, 26, 13);
    ctx.fillStyle = '#2e2440';
    ctx.fill();
    const frac = Math.max(game.duelTimeLeft / 20, 0);
    rr(ctx, 96, 110, 480 * frac, 26, 13);
    ctx.fillStyle = frac < 0.3 ? '#ff7a6e' : '#f2c14e';
    ctx.fill();
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(game.duelTimeLeft)}s`, 336, 129);
    ctx.restore();

    if (round) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#b9a8d6';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(round.clue, 336, 200);
      ctx.fillStyle = '#f5efe0';
      ctx.font = 'bold 84px Georgia, serif';
      ctx.fillText(round.w, 336, 300);
      ctx.restore();
      // picked slots
      const slotW = 54;
      const totalW = round.a.length * slotW;
      const startX = 336 - totalW / 2;
      for (let i = 0; i < round.a.length; i += 1) {
        const picked = round.picked[i];
        ctx.save();
        rr(ctx, startX + i * slotW + 3, 330, slotW - 6, 62, 10);
        ctx.fillStyle = picked !== undefined ? '#f2c14e' : '#33264a';
        ctx.fill();
        ctx.strokeStyle = '#554a6b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (picked !== undefined) {
          ctx.fillStyle = '#1d1426';
          ctx.font = 'bold 34px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(round.tiles[picked], startX + i * slotW + slotW / 2, 362);
        }
        ctx.restore();
      }
      // tiles
      const tileW = 64;
      const tilesW = round.tiles.length * tileW;
      const tilesX = 336 - tilesW / 2;
      round.tiles.forEach((letter, i) => {
        const used = round.picked.includes(i);
        const x = tilesX + i * tileW;
        ctx.save();
        rr(ctx, x + 4, 430, tileW - 8, 64, 10);
        ctx.fillStyle = used ? '#2a2138' : '#3a2d52';
        ctx.fill();
        ctx.strokeStyle = used ? '#3a2d52' : '#8fd694';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = used ? '#554a6b' : '#f5efe0';
        ctx.font = 'bold 32px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(letter, x + tileW / 2, 463);
        ctx.restore();
        if (!used) buttons.push({ id: `tile-${i}`, x: x + 4, y: 430, w: tileW - 8, h: 64 });
      });
      ctx.save();
      ctx.fillStyle = '#8a7fa3';
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Click tiles in order — or type the letters on your keyboard.', 336, 530);
      ctx.restore();
    }
    button('duel-skip', 640, 500, 150, 44, 'SKIP (−1 ♥)', { disabled: game.over, hover });
    button('pause', 810, 500, 130, 44, 'PAUSE', { hover });
    button('quit', 960, 500, 130, 44, 'QUIT', { hover });
    // progress dots
    ctx.save();
    game.rounds.forEach((r, i) => {
      ctx.beginPath();
      ctx.arc(660 + i * 52, 600, 12, 0, Math.PI * 2);
      ctx.fillStyle = !r.done ? '#3a2d52' : r.correct ? '#8fd694' : '#ff7a6e';
      ctx.fill();
      ctx.fillStyle = '#1d1426';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 660 + i * 52, 601);
    });
    ctx.restore();
    messageLine(game);
  }

  function drawResults(view) {
    const { game, hover, results } = view;
    // In staged shots the round's XP is not banked yet, so show at least it.
    const xp = Math.max(readXp(), game.xp || 0);
    const { current, next } = leagueFor(xp);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = game.won ? '#8fd694' : '#f2c14e';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText(game.won ? 'WELL WOVEN!' : 'ROUND OVER', W / 2, 130);
    ctx.fillStyle = '#d8cde8';
    ctx.font = '22px Georgia, serif';
    ctx.fillText(results.headline, W / 2, 172);
    ctx.restore();
    const rows = results.rows;
    let y = 220;
    for (const [label, value] of rows) {
      ctx.save();
      ctx.font = '20px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#b9a8d6';
      ctx.fillText(label, 440, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#f5efe0';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(String(value), 840, y);
      ctx.restore();
      y += 36;
    }
    // league progress
    ctx.save();
    rr(ctx, 440, y + 8, 400, 22, 11);
    ctx.fillStyle = '#2e2440';
    ctx.fill();
    if (next) {
      const frac = Math.min((xp - current.xp) / (next.xp - current.xp), 1);
      if (frac > 0.01) {
        rr(ctx, 440, y + 8, 400 * frac, 22, 11);
        ctx.fillStyle = current.color;
        ctx.fill();
      }
    }
    ctx.fillStyle = '#d8cde8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(next ? `${current.name} → ${next.name}: ${xp - current.xp} / ${next.xp - current.xp} XP` : `${current.name} — top league!`, 440, y + 56);
    ctx.restore();
    button('again', 440, 560, 190, 52, 'PLAY AGAIN', { hover });
    button('menu', 650, 560, 190, 52, 'MENU', { hover });
  }

  function drawPaused(view) {
    const { hover } = view;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 12, 30, 0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5efe0';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText('PAUSED', W / 2, 300);
    ctx.fillStyle = '#b9a8d6';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Take a breath. Your loom waits for you.', W / 2, 344);
    ctx.restore();
    button('resume', 490, 390, 140, 48, 'RESUME', { hover });
    button('quit', 650, 390, 140, 48, 'QUIT', { hover });
  }

  return {
    draw(view) {
      buttons = [];
      const t = view.time / 1000;
      background(t);
      if (view.screen === SCREEN_MENU) drawMenu(view);
      else if (view.screen === SCREEN_HOWTO) drawHowto(view);
      else if (view.screen === SCREEN_DAILY) drawDaily(view);
      else if (view.screen === SCREEN_BLITZ) drawBlitz(view);
      else if (view.screen === SCREEN_DUEL) drawDuel(view);
      else if (view.screen === SCREEN_RESULTS) drawResults(view);
      else if (view.screen === SCREEN_PAUSED) {
        // draw the frozen game underneath, then the overlay
        if (view.under === SCREEN_DAILY) drawDaily(view);
        else if (view.under === SCREEN_BLITZ) drawBlitz(view);
        else if (view.under === SCREEN_DUEL) drawDuel(view);
        drawPaused(view);
      }
      return buttons;
    },
    resize(w, h) {
      canvas.width = w;
      canvas.height = h;
    },
  };
}
