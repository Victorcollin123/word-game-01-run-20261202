// WORDLOOM boot: builds the screen, wires the input, runs the clock, and
// stages a screenshot scene when the page is opened with ?shot=<name>.
// A plain load (no query) opens the title screen, ready to play.

import { makeGame, nextRound, setMessage, startRound, submitPath, submitTyped, shuffleBoard, tick, useHint } from './game.js';
import { buildScreen, drawBoard, drawHud, drawThreads, hideOverlay, showEnd, showTitle } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const SEED = 20261202;
const root = document.getElementById('app');
const game = makeGame(SEED);
const elements = buildScreen(root, game);

let selection = [];
let typed = '';
let hintCell = -1;
let hintTimer = 0;

function refresh() {
  drawBoard(elements, game, selection, hintCell);
  drawThreads(elements, game, selection);
  drawHud(root, game, selection, typed);
}

function celebrate(result) {
  if (!result.ok) {
    setMessage(game, result.reason || 'That did not weave.', 'bad');
    refresh();
    return;
  }
  const parts = [`"${result.word}" woven — +${result.points} pts`];
  if (result.theme) parts.push('★ theme word, double points!');
  if (result.knots > 0) parts.push(`🪢 KNOT! Crossed an old thread (+50%).`);
  if (result.goldenHits > 0) parts.push(`Golden tile paid +${result.goldenHits * 10}.`);
  setMessage(game, parts.join(' '), result.theme || result.knots > 0 ? 'good' : 'info');
  refresh();
}

const input = attachInput(elements, game, {
  onSelection(next, nextTyped) {
    selection = next;
    typed = nextTyped;
    refresh();
  },
  onSubmit(path) {
    celebrate(submitPath(game, path, Date.now()));
    selection = [];
  },
  onTyped(word) {
    celebrate(submitTyped(game, word, Date.now()));
  },
  onStart() {
    begin();
  },
});

function begin() {
  hideOverlay(elements.overlay);
  startRound(game);
  selection = [];
  typed = '';
  refresh();
}

function finishRound() {
  // tick() has already moved the game to roundEnd/gameEnd and banked the score.
  showEnd(elements.overlay, game, () => {
    hideOverlay(elements.overlay);
    nextRound(game);
    selection = [];
    refresh();
  }, () => {
    hideOverlay(elements.overlay);
    game.round = 0;
    game.totalScore = 0;
    game.roundScores = [];
    startRound(game);
    selection = [];
    refresh();
  });
  refresh();
}

root.querySelector('#btn-submit').addEventListener('click', () => {
  if (selection.length > 0) {
    celebrate(submitPath(game, selection, Date.now()));
    input.clearSelection();
  } else if (typed.length > 0) {
    celebrate(submitTyped(game, typed, Date.now()));
    input.clearSelection();
  }
});
root.querySelector('#btn-clear').addEventListener('click', () => input.clearSelection());
root.querySelector('#btn-shuffle').addEventListener('click', () => {
  if (game.phase !== 'play') return;
  shuffleBoard(game);
  input.clearSelection();
  refresh();
});
root.querySelector('#btn-hint').addEventListener('click', () => {
  if (game.phase !== 'play') return;
  const hint = useHint(game);
  if (hint && hint.cell >= 0) {
    hintCell = hint.cell;
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      hintCell = -1;
      refresh();
    }, 6000);
  }
  refresh();
});

// The clock: one tick a second while a round runs.
window.setInterval(() => {
  if (game.phase !== 'play') return;
  const outcome = tick(game, Date.now());
  if (outcome === 'roundEnd') finishRound();
  else refresh();
}, 1000);

// Screenshot scenes (?shot=start|play|round2|end) stage real play, then stop
// the clock so the frame stays exactly as staged.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  const staged = stageShot(shot, game);
  selection = staged.selection;
  hintCell = staged.hintCell;
  if (staged.title) showTitle(elements.overlay, begin);
  else if (game.phase === 'roundEnd' || game.phase === 'gameEnd') finishRound();
  refresh();
} else {
  startRound(game);
  game.phase = 'title';
  showTitle(elements.overlay, begin);
  refresh();
}
