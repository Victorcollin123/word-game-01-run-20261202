// Input: drag across tiles with mouse or touch, or type a word on the keyboard.
// A drag only accepts a tile that touches the last one and has not been used
// yet; releasing the pointer submits the word. Typing works the same way: the
// typed word is looked up on the board and woven if it is really there.

import { SIZE, neighbours } from './board.js';

export function attachInput(elements, game, hooks) {
  const board = elements.board;
  let selection = [];
  let dragging = false;
  let typed = '';

  function cellFromEvent(event) {
    const tile = event.target.closest('.tile');
    if (!tile) return -1;
    return Number(tile.dataset.cell);
  }

  function canAdd(cell) {
    if (cell < 0 || selection.includes(cell)) return false;
    if (selection.length === 0) return true;
    return neighbours(selection[selection.length - 1]).includes(cell);
  }

  function addCell(cell) {
    if (canAdd(cell)) {
      selection.push(cell);
      hooks.onSelection(selection.slice(), typed);
    }
  }

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    if (selection.length >= 1) hooks.onSubmit(selection.slice());
    selection = [];
    hooks.onSelection(selection.slice(), typed);
  }

  board.addEventListener('pointerdown', (event) => {
    if (game.phase !== 'play') return;
    event.preventDefault();
    const cell = cellFromEvent(event);
    if (cell < 0) return;
    dragging = true;
    selection = [];
    addCell(cell);
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointermove', (event) => {
    if (!dragging || game.phase !== 'play') return;
    addCell(cellFromEvent(event));
  });
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', () => {
    dragging = false;
    selection = [];
    hooks.onSelection(selection.slice(), typed);
  });

  document.addEventListener('keydown', (event) => {
    if (game.phase !== 'play') {
      if ((event.key === 'Enter' || event.key === ' ') && game.phase === 'title') hooks.onStart();
      return;
    }
    if (event.key === 'Escape') {
      selection = [];
      typed = '';
      hooks.onSelection(selection.slice(), typed);
      return;
    }
    if (event.key === 'Backspace') {
      typed = typed.slice(0, -1);
      hooks.onSelection(selection.slice(), typed);
      return;
    }
    if (event.key === 'Enter') {
      if (typed.length > 0) hooks.onTyped(typed);
      typed = '';
      hooks.onSelection(selection.slice(), typed);
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
      selection = [];
      typed = (typed + event.key.toUpperCase()).slice(0, 8);
      hooks.onSelection(selection.slice(), typed);
    }
  });

  return {
    getSelection: () => selection.slice(),
    getTyped: () => typed,
    clearSelection: () => {
      selection = [];
      typed = '';
      hooks.onSelection(selection.slice(), typed);
    },
  };
}
