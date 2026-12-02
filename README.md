[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Victorcollin123/word-game-01-run-20261202/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Victorcollin123/word-game-01-run-20261202/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# WORDLOOM — weave words, tie knots

A small, complete, original word game for the [make.fun bounty "Build a Word Game People Want to Play"](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01). Letters are threads: drag across them to weave words — and when your new word crosses a thread you already wove, you tie a **knot**.

## The wordplay at its heart

Every word you find stays on the board as a coloured thread. The board remembers. Your next word can run *across* an old thread, and that crossing is the game: a knot pays +50%, and the crossing tile turns **golden**, worth +10 to every later word that runs through it. So the best play is not just finding long words — it is weaving a web on purpose, then crossing it again and again. Each of the three 90-second rounds hides theme words (sky, sea, kitchen) in the board; theme words pay double.

## Rules

- Drag across touching letters (sideways, up, down or diagonal) to spell a word of 3–8 letters, then release — or type a word and press Enter.
- A word must be in the word list, must be on the board, and cannot be woven twice in a round.
- Points by length: 3 letters 10 · 4 letters 20 · 5 letters 35 · 6 letters 55 · 7 letters 80 · 8 letters 110.
- Theme words pay double. Crossing an old thread ties a knot: +50% and a golden tile. Words woven within 12 seconds of the last one build a combo up to ×2.
- Three 90-second rounds, one theme each. Highest total wins your own best score, kept on your device.

## Controls

- **Mouse / touch:** drag across tiles, release to weave. Buttons: Weave it, Clear, Shuffle, Hint (−25 pts).
- **Keyboard:** type a word + Enter to weave it · Esc clears · H hints · S shuffles · Enter on the title screen starts.

## Play it

No install, no network, no sign-up. Serve `game/` with any static server and open `index.html` in desktop Chrome — or run `node serve.ts` and open http://localhost:8080.

## Files

- `game/index.html` — the page; `game/styles.css` — the look
- `game/src/main.js` — boot, clock and wiring · `game/src/game.js` — rules, scoring, knots, rounds · `game/src/board.js` — board building and path search · `game/src/words.js` — dictionary and themes · `game/src/render.js` — the screen · `game/src/input.js` — mouse and keyboard · `game/src/random.js` — seeded random · `game/src/shots.js` — screenshot scenes
- `main.ts` — hands the game in (copies `game/` and `screenshots/` to `/output`, writes `dossier.json`)
- `screenshots/` — four real renders of the game: title, mid-round with a knot, round 2, round end
