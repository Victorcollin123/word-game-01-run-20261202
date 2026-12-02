// WORDLOOM's rules, kept apart from the screen: scoring, the knot twist, the
// combo clock, rounds and the timer. The screen only reads this state and calls
// its verbs; nothing here touches the DOM.
//
// The twist: every word you find stays woven on the board as a coloured thread.
// Spell a new word across a thread that is already there and you tie a KNOT:
// the word pays half as much again, and the crossing tile turns golden, worth
// double the next time a word runs through it.

import { SIZE, buildBoard, findPath } from './board.js';
import { THEMES, WORDS } from './words.js';

export const ROUND_SECONDS = 90;
export const ROUNDS = 3;
export const COMBO_WINDOW_MS = 12000;

/** Base points by word length. */
export function basePoints(length) {
  if (length <= 3) return 10;
  if (length === 4) return 20;
  if (length === 5) return 35;
  if (length === 6) return 55;
  if (length === 7) return 80;
  return 110;
}

export function makeGame(seed) {
  return {
    seed,
    round: 0, // 0-based
    phase: 'title', // title | play | roundEnd | gameEnd
    letters: '',
    themeWords: [],
    themePaths: [],
    found: [], // { word, path, points, theme, knots, combo }
    foundSet: new Set(),
    threads: [], // { path, colour, word } woven threads of found words
    golden: new Set(), // cell indexes turned golden by a knot
    score: 0,
    totalScore: 0,
    knots: 0,
    bestWord: null,
    combo: 1,
    comboEndsAt: 0,
    secondsLeft: ROUND_SECONDS,
    startedAt: 0,
    hintUsed: 0,
    message: '',
    messageKind: '',
    shuffleCount: 0,
    roundScores: [],
  };
}

/** Start (or restart) a round on the game object, from its seed. */
export function startRound(game) {
  const board = buildBoard(game.seed + game.round * 104729, game.round);
  game.letters = board.letters;
  game.themeWords = board.themeWords;
  game.themePaths = board.themePaths;
  game.found = [];
  game.foundSet = new Set();
  game.threads = [];
  game.golden = new Set();
  game.score = 0;
  game.knots = 0;
  game.bestWord = null;
  game.combo = 1;
  game.comboEndsAt = 0;
  game.secondsLeft = ROUND_SECONDS;
  game.startedAt = Date.now();
  game.hintUsed = 0;
  game.shuffleCount = 0;
  game.phase = 'play';
  setMessage(game, `Round ${game.round + 1}: ${themeOf(game).name} — find the hidden theme words!`, 'info');
}

/** The current round's theme. */
export function themeOf(game) {
  return THEMES[game.round % THEMES.length];
}

/** Set the toast message shown under the board. */
export function setMessage(game, text, kind) {
  game.message = text;
  game.messageKind = kind || 'info';
}

/** The word spelled by `path` on the current board. */
export function wordOf(game, path) {
  return path.map((cell) => game.letters[cell]).join('');
}

/**
 * Try to submit `path` (an array of cell indexes). Returns a result object:
 * { ok, word, points, theme, knots, reason } — reason names why a bad word
 * fails, so the screen can say so plainly.
 */
export function submitPath(game, path, now) {
  const stamp = now || Date.now();
  if (game.phase !== 'play') return { ok: false, reason: 'The round is not running.' };
  if (path.length < 3) return { ok: false, reason: 'Words need at least 3 letters.' };
  const word = wordOf(game, path);
  if (!WORDS.has(word)) return { ok: false, word, reason: `"${word}" is not in the word list.` };
  if (game.foundSet.has(word)) return { ok: false, word, reason: `"${word}" is already woven in.` };

  const isTheme = game.themeWords.includes(word);
  const pathSet = new Set(path);
  let crossings = 0;
  for (const thread of game.threads) {
    for (const cell of thread.path) {
      if (pathSet.has(cell)) {
        crossings += 1;
        break;
      }
    }
  }
  const goldenHits = path.filter((cell) => game.golden.has(cell)).length;

  // Combo: a word within 12 s of the last one steps the multiplier up.
  if (stamp <= game.comboEndsAt) game.combo = Math.min(2, game.combo + 0.25);
  else game.combo = 1;
  game.comboEndsAt = stamp + COMBO_WINDOW_MS;

  let points = basePoints(word.length);
  if (isTheme) points *= 2;
  if (crossings > 0) points = Math.round(points * 1.5);
  if (goldenHits > 0) points += goldenHits * 10;
  points = Math.round(points * game.combo);

  // A knot: the first cell where the new thread crosses an old one turns golden.
  let knotCell = -1;
  if (crossings > 0) {
    for (const cell of path) {
      const crossed = game.threads.some((t) => t.path.includes(cell));
      if (crossed && !game.golden.has(cell)) {
        knotCell = cell;
        break;
      }
    }
    if (knotCell >= 0) game.golden.add(knotCell);
    game.knots += crossings;
  }

  const colours = ['#e07840', '#4f8f6b', '#7a68c8', '#b8577a', '#3f7fa8', '#a8892f'];
  game.threads.push({ path: path.slice(), colour: colours[game.threads.length % colours.length], word });
  game.found.push({ word, path: path.slice(), points, theme: isTheme, knots: crossings, combo: game.combo });
  game.foundSet.add(word);
  game.score += points;
  if (!game.bestWord || points > game.bestWord.points) game.bestWord = { word, points };
  return { ok: true, word, points, theme: isTheme, knots: crossings, knotCell, goldenHits };
}

/** Type a word on the keyboard: find it on the board and submit it. */
export function submitTyped(game, typed, now) {
  const word = typed.trim().toUpperCase();
  if (word.length < 3) return { ok: false, reason: 'Words need at least 3 letters.' };
  if (!WORDS.has(word)) return { ok: false, word, reason: `"${word}" is not in the word list.` };
  const path = findPath(game.letters, word);
  if (path === null) return { ok: false, word, reason: `"${word}" is not on this board.` };
  return submitPath(game, path, now);
}

/** Shuffle the board's letters (keeps found words and score). */
export function shuffleBoard(game) {
  const cells = game.letters.split('');
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const held = cells[i];
    cells[i] = cells[j];
    cells[j] = held;
  }
  game.letters = cells.join('');
  game.threads = [];
  game.shuffleCount += 1;
  setMessage(game, 'Board shuffled — old threads unravelled, the words stay scored.', 'info');
}

/** Reveal the first letter of an unfound theme word. Costs 25 points. */
export function useHint(game) {
  if (game.phase !== 'play') return null;
  const hidden = game.themeWords.filter((w) => !game.foundSet.has(w));
  if (hidden.length === 0) {
    setMessage(game, 'All theme words are found — nothing to hint at.', 'info');
    return null;
  }
  const word = hidden[0];
  const path = findPath(game.letters, word);
  game.hintUsed += 1;
  game.score = Math.max(0, game.score - 25);
  const cell = path !== null ? path[0] : -1;
  setMessage(game, `Hint: a theme word starts with "${word[0]}" (−25 pts).`, 'info');
  return { word, cell, firstLetter: word[0] };
}

/** Tick the clock. Returns 'roundEnd' when time runs out, else null. */
export function tick(game, now) {
  if (game.phase !== 'play') return null;
  const elapsed = Math.floor((now - game.startedAt) / 1000);
  game.secondsLeft = Math.max(0, ROUND_SECONDS - elapsed);
  if (game.secondsLeft <= 0) {
    game.roundScores.push(game.score);
    game.totalScore += game.score;
    game.phase = game.round + 1 >= ROUNDS ? 'gameEnd' : 'roundEnd';
    return 'roundEnd';
  }
  return null;
}

/** Move on to the next round after a round-end screen. */
export function nextRound(game) {
  game.round += 1;
  startRound(game);
}

/** The theme words still hidden this round, for the side panel. */
export function hiddenThemeCount(game) {
  return game.themeWords.filter((w) => !game.foundSet.has(w)).length;
}
