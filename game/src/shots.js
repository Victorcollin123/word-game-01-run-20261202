// Screenshot scenes behind ?shot=start|play|round2|end. Each scene plays the
// real rules forward from a fresh board with the same seed, steered by the same
// submit functions a player uses — so every frame is what a real game looks
// like, and the same seed always gives the same frame.
//
//   start  — the title card with the rules, over a fresh board
//   play   — mid-round 1: three words woven, a knot tied, a live drag in progress
//   round2 — round 2 (ocean theme): two theme words woven, timer running
//   end    — the end of a round: score card over a board full of threads

import { SIZE, findPath } from './board.js';
import { WORDS } from './words.js';
import { nextRound, startRound, submitPath, tick } from './game.js';

/** The first few findable words on the board, longest first. */
function pickWords(game, count, minLength) {
  const found = [];
  const words = [...WORDS].filter((w) => w.length >= (minLength || 4)).sort((a, b) => b.length - a.length);
  for (const word of words) {
    if (found.length >= count) break;
    if (game.foundSet.has(word)) continue;
    const path = findPath(game.letters, word);
    if (path !== null) found.push({ word, path });
  }
  return found;
}

/** Weave `count` words through the real submit path. Returns the paths woven. */
function weave(game, count, minLength) {
  const woven = [];
  for (const { word, path } of pickWords(game, count, minLength)) {
    const result = submitPath(game, path, Date.now());
    if (result.ok) woven.push({ word, path });
  }
  return woven;
}

/**
 * Put `game` into the named scene and return { selection, hintCell } — the
 * live drag to draw over it. Any other name is the title scene.
 */
export function stageShot(name, game) {
  if (name === 'play') {
    startRound(game);
    weave(game, 3, 4);
    game.secondsLeft = 47;
    game.startedAt = Date.now() - (90 - 47) * 1000;
    // A live drag: a real findable word, half drawn.
    const extra = pickWords(game, 1, 5)[0];
    const selection = extra ? extra.path.slice(0, 3) : [];
    return { selection, hintCell: -1, title: false };
  }
  if (name === 'round2') {
    startRound(game);
    nextRound(game);
    weave(game, 2, 4);
    // Weave a theme word too, so the panel shows one found.
    for (const word of game.themeWords) {
      const path = findPath(game.letters, word);
      if (path !== null) {
        submitPath(game, path, Date.now());
        break;
      }
    }
    game.secondsLeft = 63;
    game.startedAt = Date.now() - (90 - 63) * 1000;
    return { selection: [], hintCell: -1, title: false };
  }
  if (name === 'end') {
    startRound(game);
    weave(game, 7, 3);
    game.secondsLeft = 0;
    game.roundScores.push(game.score);
    game.totalScore += game.score;
    game.phase = 'roundEnd';
    return { selection: [], hintCell: -1, title: false };
  }
  startRound(game);
  game.phase = 'title';
  game.secondsLeft = 90;
  return { selection: [], hintCell: -1, title: true };
}
