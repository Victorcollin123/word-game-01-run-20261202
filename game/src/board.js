// The letter board: a 6x6 grid. Two of the round's theme words are woven onto
// it along winding paths, then the empty cells are filled with weighted random
// letters. Everything here is pure: given a seed it builds the same board.

import { LETTER_BAG, THEMES, WORDS } from './words.js';
import { makeRng, pickInt, shuffled } from './random.js';

export const SIZE = 6;
export const MIN_WORD = 3;
export const MAX_WORD = 8;

/** All 8 neighbours (including diagonals) of cell `index`. */
export function neighbours(index) {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const found = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) found.push(r * SIZE + c);
    }
  }
  return found;
}

/** Every word-length prefix of the dictionary, for pruning path searches. */
const PREFIXES = new Set();
for (const word of WORDS) {
  for (let end = 1; end < word.length; end += 1) PREFIXES.add(word.slice(0, end));
}

/**
 * Find a path spelling `word` on `letters` (a 36-letter string), or null.
 * A path never reuses a cell. Depth-first, pruned by the dictionary prefixes.
 */
export function findPath(letters, word) {
  const target = word.toUpperCase();
  const path = [];
  const used = new Array(SIZE * SIZE).fill(false);
  function walk(index, depth) {
    if (letters[index] !== target[depth]) return null;
    used[index] = true;
    path.push(index);
    if (depth === target.length - 1) return path.slice();
    for (const next of neighbours(index)) {
      if (used[next]) continue;
      const hit = walk(next, depth + 1);
      if (hit !== null) return hit;
    }
    used[index] = false;
    path.pop();
    return null;
  }
  for (let start = 0; start < SIZE * SIZE; start += 1) {
    if (letters[start] !== target[0]) continue;
    const hit = walk(start, 0);
    if (hit !== null) return hit;
  }
  return null;
}

/**
 * Count how many dictionary words of length >= 3 can be spelled on `letters`,
 * stopping early once `limit` is reached. Used to check a fresh board is rich.
 */
export function countFindable(letters, limit) {
  let found = 0;
  const seen = new Set();
  const used = new Array(SIZE * SIZE).fill(false);
  function walk(index, current) {
    if (found >= limit) return;
    const next = current + letters[index];
    if (next.length >= MIN_WORD && WORDS.has(next) && !seen.has(next)) {
      seen.add(next);
      found += 1;
      if (found >= limit) return;
    }
    if (next.length >= MAX_WORD || !PREFIXES.has(next)) return;
    used[index] = true;
    for (const other of neighbours(index)) {
      if (!used[other]) walk(other, next);
      if (found >= limit) break;
    }
    used[index] = false;
  }
  for (let start = 0; start < SIZE * SIZE && found < limit; start += 1) {
    walk(start, '');
  }
  return found;
}

/** A random winding path of `length` cells, each step to a fresh neighbour. */
function windingPath(rng, length, blocked) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const start = pickInt(rng, SIZE * SIZE);
    if (blocked.has(start)) continue;
    const path = [start];
    const taken = new Set([start]);
    while (path.length < length) {
      const options = neighbours(path[path.length - 1]).filter((c) => !taken.has(c) && !blocked.has(c));
      if (options.length === 0) break;
      const next = options[pickInt(rng, options.length)];
      path.push(next);
      taken.add(next);
    }
    if (path.length === length) return path;
  }
  return null;
}

/**
 * Build one round's board from `seed`: weave two theme words onto it, fill the
 * rest with weighted letters, and retry seeds until the board holds plenty of
 * findable words. Returns { letters, themeWords, themePaths }.
 */
export function buildBoard(seed, roundIndex) {
  const theme = THEMES[roundIndex % THEMES.length];
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const rng = makeRng(seed + attempt * 7919);
    const picked = shuffled(rng, theme.words)
      .filter((w) => w.length >= 4 && w.length <= 7)
      .slice(0, 2);
    const letters = new Array(SIZE * SIZE).fill('');
    const blocked = new Set();
    const themePaths = [];
    let placed = true;
    for (const word of picked) {
      const path = windingPath(rng, word.length, blocked);
      if (path === null) {
        placed = false;
        break;
      }
      path.forEach((cell, i) => {
        letters[cell] = word[i];
        blocked.add(cell);
      });
      themePaths.push({ word, path });
    }
    if (!placed) continue;
    for (let i = 0; i < letters.length; i += 1) {
      if (letters[i] === '') letters[i] = LETTER_BAG[pickInt(rng, LETTER_BAG.length)];
    }
    const joined = letters.join('');
    if (countFindable(joined, 40) >= 40) {
      return { letters: joined, themeWords: picked, themePaths };
    }
  }
  // Fallback: a plain random board (still playable, just less rich).
  const rng = makeRng(seed + 12345);
  let letters = '';
  for (let i = 0; i < SIZE * SIZE; i += 1) letters += LETTER_BAG[pickInt(rng, LETTER_BAG.length)];
  return { letters, themeWords: [], themePaths: [] };
}
