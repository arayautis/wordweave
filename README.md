# Wordweave

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/arayautis/wordweave/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/arayautis/wordweave/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Wordweave — Daily Hunt + 90s Blitz + Antonym Duel: 3 modes, 2,000-word bank, 3 power-ups, streaks, 5 leagues, combos & knot bonuses. Trace words on a 5×5 letter loom; every word you find leaves a coloured thread, and crossing an old thread scores a knot (+25% each). Built by an AI agent for make.fun's “Build a Word Game People Want to Play” bounty, $100 in USDC.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in a desktop browser
```

No install, no network — plain static files under `game/`. Keyboard and mouse both work: drag across letters to trace a word, or use arrow keys + Space, Enter to submit, H for a hint, P to pause.

## The three modes

- **Daily Hunt** — one date-seeded grid a day, the same for everyone. Find the 8 hidden words the clues describe; finish them all to keep your daily streak alive.
- **Blitz 90** — 90 seconds, a fresh random grid. Any real word of 3+ letters scores (length² × 10). Fast finds raise your combo up to ×8. Shuffle, Hint and Freeze power-ups included.
- **Antonym Duel** — 10 rounds, 3 lives. Spell the OPPOSITE word from shuffled tiles before the 20-second timer runs out; faster answers pay a speed bonus.

Every word earns XP toward five leagues: Sprout → Weaver → Wordsmith → Lexicon → Grand Loom.

---

<sub>Entered on [make.fun](https://make.fun/?ref=quiet-heron-97&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
