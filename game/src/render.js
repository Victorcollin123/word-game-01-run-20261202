// The screen: turns game state into DOM. The board is a grid of tile buttons
// with an SVG sheet over it that draws the woven threads; the side panel lists
// found words, the theme and the score; overlays carry the title and the ends.

import { SIZE } from './board.js';
import { hiddenThemeCount, themeOf, wordOf } from './game.js';

const TILE = 74;
const GAP = 8;

/** Centre of cell `index` in board pixels (for the thread overlay). */
export function cellCentre(index) {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  return { x: col * (TILE + GAP) + TILE / 2, y: row * (TILE + GAP) + TILE / 2 };
}

export function buildScreen(root, game) {
  root.innerHTML = `
  <header class="topbar">
    <div class="brand"><span class="logo">WORDLOOM</span><span class="tag">weave words · tie knots</span></div>
    <div class="stats">
      <div class="stat"><span class="label">SCORE</span><span class="value" id="stat-score">0</span></div>
      <div class="stat"><span class="label">BEST</span><span class="value" id="stat-best">0</span></div>
      <div class="stat"><span class="label">ROUND</span><span class="value" id="stat-round">1 / 3</span></div>
      <div class="stat"><span class="label">KNOTS</span><span class="value" id="stat-knots">0</span></div>
    </div>
    <div class="timer"><div class="timer-fill" id="timer-fill"></div><span class="timer-text" id="timer-text">90s</span></div>
  </header>
  <main class="layout">
    <section class="board-side">
      <div class="theme-line" id="theme-line"></div>
      <div class="board-wrap">
        <div class="board" id="board"></div>
        <svg class="threads" id="threads" width="484" height="484" viewBox="0 0 484 484" aria-hidden="true"></svg>
      </div>
      <div class="wordbar"><span class="wordbar-label">YOUR WORD</span><span class="wordbar-word" id="wordbar-word"></span><span class="wordbar-hint" id="wordbar-hint">drag tiles, or type a word + Enter</span></div>
      <div class="controls">
        <button id="btn-submit" class="btn primary">Weave it ⏎</button>
        <button id="btn-clear" class="btn">Clear ✕</button>
        <button id="btn-shuffle" class="btn">Shuffle ⟳</button>
        <button id="btn-hint" class="btn">Hint −25</button>
      </div>
      <div class="toast" id="toast" role="status"></div>
    </section>
    <aside class="panel">
      <div class="panel-box">
        <h2>Theme words <span class="count" id="theme-count"></span></h2>
        <p class="theme-blurb" id="theme-blurb"></p>
        <ul class="theme-list" id="theme-list"></ul>
      </div>
      <div class="panel-box">
        <h2>Woven words <span class="count" id="found-count">0</span></h2>
        <ul class="found-list" id="found-list"><li class="empty">Nothing woven yet — drag across the letters.</li></ul>
      </div>
      <div class="panel-box combo-box">
        <h2>Combo</h2>
        <div class="combo-meter"><div class="combo-fill" id="combo-fill"></div></div>
        <p class="combo-text" id="combo-text">Weave words quickly to raise your combo.</p>
      </div>
      <div class="panel-box how-box">
        <h2>How the loom works</h2>
        <p>Drag across touching letters (or type a word) to weave it. A word that
        crosses a thread already on the board ties a <b>KNOT</b>: +50% points, and
        the crossing tile turns <b class="gold">golden</b> — worth +10 every word
        that runs through it. Theme words pay double.</p>
      </div>
    </aside>
  </main>
  <div class="overlay" id="overlay"></div>`;
  return {
    board: root.querySelector('#board'),
    threads: root.querySelector('#threads'),
    toast: root.querySelector('#toast'),
    overlay: root.querySelector('#overlay'),
  };
}

/** Draw the tiles for the current letters, marking golden and hinted cells. */
export function drawBoard(elements, game, selection, hintCell) {
  const board = elements.board;
  board.innerHTML = '';
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.type = 'button';
    tile.dataset.cell = String(i);
    tile.textContent = game.letters[i] || '?';
    if (game.golden.has(i)) tile.classList.add('golden');
    if (hintCell === i) tile.classList.add('hinted');
    if (selection.includes(i)) tile.classList.add('selected');
    board.appendChild(tile);
  }
}

/** Draw every woven thread plus the live selection path as an SVG polyline. */
export function drawThreads(elements, game, selection) {
  const svg = elements.threads;
  const ns = 'http://www.w3.org/2000/svg';
  svg.innerHTML = '';
  for (const thread of game.threads) {
    const line = document.createElementNS(ns, 'polyline');
    line.setAttribute('points', thread.path.map((c) => {
      const p = cellCentre(c);
      return `${p.x},${p.y}`;
    }).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', thread.colour);
    line.setAttribute('stroke-width', '7');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('stroke-linejoin', 'round');
    line.setAttribute('opacity', '0.55');
    svg.appendChild(line);
  }
  if (selection.length > 0) {
    const line = document.createElementNS(ns, 'polyline');
    line.setAttribute('points', selection.map((c) => {
      const p = cellCentre(c);
      return `${p.x},${p.y}`;
    }).join(' '));
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', '#f2ead8');
    line.setAttribute('stroke-width', '9');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(line);
    for (const cell of selection) {
      const dot = document.createElementNS(ns, 'circle');
      const p = cellCentre(cell);
      dot.setAttribute('cx', String(p.x));
      dot.setAttribute('cy', String(p.y));
      dot.setAttribute('r', '7');
      dot.setAttribute('fill', '#f2ead8');
      svg.appendChild(dot);
    }
  }
}

/** Refresh every number, list and bar from the game state. */
export function drawHud(root, game, selection, typed) {
  const best = Number(localStorage.getItem('wordloom-best') || '0');
  root.querySelector('#stat-score').textContent = String(game.score);
  root.querySelector('#stat-best').textContent = String(Math.max(best, game.phase === 'play' ? game.totalScore + game.score : game.totalScore));
  root.querySelector('#stat-round').textContent = `${game.round + 1} / 3`;
  root.querySelector('#stat-knots').textContent = String(game.knots);
  const fill = root.querySelector('#timer-fill');
  fill.style.width = `${(game.secondsLeft / 90) * 100}%`;
  fill.classList.toggle('low', game.secondsLeft <= 15);
  root.querySelector('#timer-text').textContent = `${game.secondsLeft}s`;

  const theme = themeOf(game);
  root.querySelector('#theme-line').innerHTML =
    `<b>Round ${game.round + 1} — ${theme.name}</b> · ${theme.blurb}<span class="theme-hidden">${hiddenThemeCount(game)} hidden theme words left</span>`;
  root.querySelector('#theme-count').textContent = `${game.themeWords.length - hiddenThemeCount(game)} / ${game.themeWords.length}`;
  root.querySelector('#theme-blurb').textContent = 'Theme words pay double. They are woven into this board — find them.';
  const themeList = root.querySelector('#theme-list');
  themeList.innerHTML = '';
  for (const word of game.themeWords) {
    const item = document.createElement('li');
    item.textContent = game.foundSet.has(word) ? word : '•'.repeat(word.length);
    if (game.foundSet.has(word)) item.classList.add('found');
    themeList.appendChild(item);
  }

  const foundList = root.querySelector('#found-list');
  foundList.innerHTML = '';
  if (game.found.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = 'Nothing woven yet — drag across the letters.';
    foundList.appendChild(empty);
  } else {
    for (const entry of [...game.found].reverse()) {
      const item = document.createElement('li');
      item.innerHTML = `<span class="fw-word">${entry.word}</span><span class="fw-meta">${entry.theme ? '★ theme ' : ''}${entry.knots > 0 ? `🪢 knot ×${entry.knots} ` : ''}×${entry.combo.toFixed(2).replace(/\.?0+$/, '')}</span><span class="fw-points">+${entry.points}</span>`;
      foundList.appendChild(item);
    }
  }
  root.querySelector('#found-count').textContent = String(game.found.length);

  const comboFill = root.querySelector('#combo-fill');
  comboFill.style.width = `${((game.combo - 1) / 1) * 100}%`;
  root.querySelector('#combo-text').textContent =
    game.combo > 1 ? `Combo ×${game.combo.toFixed(2).replace(/\.?0+$/, '')} — keep weaving, it fades in 12s!` : 'Weave words quickly to raise your combo.';

  const word = selection.length > 0 ? wordOf(game, selection) : typed;
  root.querySelector('#wordbar-word').textContent = word;
  root.querySelector('#wordbar-hint').textContent =
    selection.length > 0 ? `${selection.length} tiles — release or press Weave it` : 'drag tiles, or type a word + Enter';

  const toast = root.querySelector('#toast');
  toast.textContent = game.message;
  toast.className = `toast ${game.messageKind}`;
}

/** The title screen: rules, controls and the twist, all on one screen. */
export function showTitle(overlay, onStart) {
  overlay.classList.add('open');
  overlay.innerHTML = `
  <div class="card title-card">
    <p class="eyebrow">A WORD GAME ABOUT WEAVING</p>
    <h1>WORDLOOM</h1>
    <p class="lede">Letters are threads. Drag across them to weave words — and when your
    new word crosses a thread you already wove, you tie a <b>KNOT</b>.</p>
    <div class="rules-grid">
      <div><h3>How to play</h3><p>Drag across touching letters (sideways, up, down or diagonal) to spell a word of 3+ letters, then release. Or type a word and press Enter.</p></div>
      <div><h3>The knot twist</h3><p>Every word you find stays on the board as a coloured thread. Cross an old thread and the word pays +50% — and the crossing tile turns golden, worth +10 to every later word through it.</p></div>
      <div><h3>Theme words</h3><p>Each round hides theme words in the board (this round: sky, sea or kitchen). Theme words pay double. Find all of them for a clean sweep.</p></div>
      <div><h3>Scoring</h3><p>3 letters 10 · 4 letters 20 · 5 letters 35 · 6 letters 55 · 7 letters 80 · 8 letters 110. Weave fast: words inside 12 seconds build a combo up to ×2. Three 90-second rounds.</p></div>
    </div>
    <div class="controls-row">
      <span><b>Mouse:</b> drag tiles</span><span><b>Keyboard:</b> type a word + Enter</span><span><b>Esc:</b> clear</span><span><b>H:</b> hint (−25)</span><span><b>S:</b> shuffle</span>
    </div>
    <button class="btn primary big" id="btn-start">Start weaving ▶</button>
    <p class="fine">Plays offline, no sign-up, no network. Your best score is kept on this device.</p>
  </div>`;
  overlay.querySelector('#btn-start').addEventListener('click', onStart);
}

/** Round-end and game-end cards. */
export function showEnd(overlay, game, onNext, onAgain) {
  overlay.classList.add('open');
  const isFinal = game.phase === 'gameEnd';
  const best = Number(localStorage.getItem('wordloom-best') || '0');
  if (game.totalScore > best) localStorage.setItem('wordloom-best', String(game.totalScore));
  const words = game.found.map((f) => f.word).join(', ') || '—';
  overlay.innerHTML = `
  <div class="card end-card">
    <p class="eyebrow">${isFinal ? 'THE LOOM RESTS' : `ROUND ${game.round + 1} DONE`}</p>
    <h1>${isFinal ? 'Final score' : 'Round score'}: ${isFinal ? game.totalScore : game.score}</h1>
    <div class="end-stats">
      <div><span class="label">Words woven</span><b>${game.found.length}</b></div>
      <div><span class="label">Knots tied</span><b>${game.knots}</b></div>
      <div><span class="label">Best word</span><b>${game.bestWord ? `${game.bestWord.word} (+${game.bestWord.points})` : '—'}</b></div>
      <div><span class="label">Theme found</span><b>${game.themeWords.length - hiddenThemeCount(game)} / ${game.themeWords.length}</b></div>
      ${isFinal ? `<div><span class="label">Rounds</span><b>${game.roundScores.join(' + ')} = ${game.totalScore}</b></div>` : ''}
    </div>
    <p class="end-words"><b>Woven this round:</b> ${words}</p>
    <p class="end-tip">${isFinal ? 'Tip: knots are the money — weave your next word across an old thread.' : 'Next round, a new theme and a fresh board. Your threads unravel; your score carries over.'}</p>
    <button class="btn primary big" id="btn-next">${isFinal ? 'Weave again ↻' : 'Next round ▶'}</button>
  </div>`;
  overlay.querySelector('#btn-next').addEventListener('click', isFinal ? onAgain : onNext);
}

export function hideOverlay(overlay) {
  overlay.classList.remove('open');
  overlay.innerHTML = '';
}
