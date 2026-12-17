'use strict';

const SIZE = 15;
const WIN_LENGTH = 5;
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const boardElement = document.querySelector('#board');
const turnStone = document.querySelector('#turn-stone');
const turnLabel = document.querySelector('#turn-label');
const turnHint = document.querySelector('#turn-hint');
const moveCount = document.querySelector('#move-count');
const modeSelect = document.querySelector('#mode-select');
const undoButton = document.querySelector('#undo-button');
const toast = document.querySelector('#toast');

let board;
let moves;
let currentPlayer;
let gameOver;
let isThinking;
let winningCells;
let aiTimer;
let toastTimer;
let currentMode = modeSelect.value;

function initializeGame() {
  window.clearTimeout(aiTimer);
  board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  moves = [];
  currentPlayer = 'X';
  gameOver = false;
  isThinking = false;
  winningCells = [];
  render();
  updateTurn();
}

function render() {
  const fragment = document.createDocumentFragment();
  const winning = new Set(winningCells.map(([row, col]) => `${row},${col}`));

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const cell = document.createElement('button');
      const value = board[row][col];
      cell.type = 'button';
      cell.className = 'cell';
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', `Hàng ${row + 1}, cột ${col + 1}${value ? `, quân ${value}` : ', ô trống'}`);
      cell.disabled = Boolean(value) || gameOver || isThinking;
      if (isThinking) cell.classList.add('thinking-cursor');
      if (winning.has(`${row},${col}`)) cell.classList.add('winning');
      if (value) {
        const stone = document.createElement('span');
        stone.className = `stone stone-${value.toLowerCase()}`;
        cell.append(stone);
      }
      cell.addEventListener('click', () => playMove(row, col));
      fragment.append(cell);
    }
  }

  boardElement.replaceChildren(fragment);
  moveCount.textContent = `${moves.length} nước ${moves.length === 1 ? 'đi' : 'đi'}`;
  undoButton.disabled = moves.length === 0 || isThinking;
}

function updateTurn() {
  const aiTurn = currentMode === 'ai' && currentPlayer === 'O';
  turnStone.textContent = currentPlayer;
  turnStone.className = `turn-stone ${currentPlayer === 'X' ? 'x-stone' : 'o-stone'}`;
  if (gameOver) return;
  turnLabel.textContent = isThinking ? 'Máy đang suy nghĩ…' : aiTurn ? 'Lượt của máy' : currentMode === 'ai' ? 'Lượt của bạn' : `Lượt người chơi ${currentPlayer}`;
  turnHint.textContent = isThinking ? 'Đang tìm nước đi tốt nhất' : 'Đặt quân xuống bàn cờ';
}

function playMove(row, col) {
  if (gameOver || isThinking || board[row][col]) return;
  makeMove(row, col, currentPlayer);
}

function makeMove(row, col, player) {
  board[row][col] = player;
  moves.push({ row, col, player });
  const line = findWinningLine(row, col, player);
  if (line) {
    winningCells = line;
    gameOver = true;
    render();
    updateTurn();
    turnLabel.textContent = player === 'X' && currentMode === 'ai' ? 'Bạn đã chiến thắng!' : `Người chơi ${player} chiến thắng!`;
    turnHint.textContent = 'Tuyệt vời! Bắt đầu ván mới nhé.';
    showToast(player === 'X' && currentMode === 'ai' ? 'Bạn thắng rồi! Chơi thêm ván nữa nhé.' : `Người chơi ${player} đã nối đủ 5 quân!`);
    return;
  }

  if (moves.length === SIZE * SIZE) {
    gameOver = true;
    render();
    updateTurn();
    turnLabel.textContent = 'Ván cờ hòa';
    turnHint.textContent = 'Bàn cờ đã kín. Thử lại nhé!';
    showToast('Hòa cờ! Hai bên ngang tài ngang sức.');
    return;
  }

  currentPlayer = player === 'X' ? 'O' : 'X';
  render();
  updateTurn();
  if (currentMode === 'ai' && currentPlayer === 'O') {
    isThinking = true;
    render();
    updateTurn();
    aiTimer = window.setTimeout(playComputerMove, 280);
  }
}

function findWinningLine(row, col, player) {
  for (const [dr, dc] of DIRECTIONS) {
    const line = [[row, col]];
    for (const sign of [-1, 1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r][c] === player) {
        line.push([r, c]);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= WIN_LENGTH) return line;
  }
  return null;
}

function wouldWin(row, col, player) {
  board[row][col] = player;
  const wins = Boolean(findWinningLine(row, col, player));
  board[row][col] = null;
  return wins;
}

function playComputerMove() {
  if (gameOver || currentMode !== 'ai') return;
  const move = chooseComputerMove();
  isThinking = false;
  makeMove(move.row, move.col, 'O');
}

function chooseComputerMove() {
  const available = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (!board[row][col]) available.push({ row, col });
    }
  }
  if (moves.length === 0) return { row: 7, col: 7 };

  const winningMove = available.find(({ row, col }) => wouldWin(row, col, 'O'));
  if (winningMove) return winningMove;
  const blockingMove = available.find(({ row, col }) => wouldWin(row, col, 'X'));
  if (blockingMove) return blockingMove;

  let bestMove = available[0];
  let bestScore = -Infinity;
  for (const move of available) {
    const { row, col } = move;
    if (!hasNearbyStone(row, col)) continue;
    const score = scorePosition(row, col, 'O') + scorePosition(row, col, 'X') * 1.08 + Math.random();
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

function hasNearbyStone(row, col) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const r = row + dr;
      const c = col + dc;
      if ((dr || dc) && r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r][c]) return true;
    }
  }
  return false;
}

function scorePosition(row, col, player) {
  let total = 0;
  for (const [dr, dc] of DIRECTIONS) {
    let count = 1;
    let openEnds = 0;
    for (const sign of [-1, 1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r][c] === player) {
        count += 1;
        r += dr * sign;
        c += dc * sign;
      }
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE && !board[r][c]) openEnds += 1;
    }
    const weights = [0, 1, 8, 45, 240, 100000];
    total += weights[Math.min(count, WIN_LENGTH)] * (openEnds === 2 ? 1.15 : openEnds === 1 ? 1 : 0.45);
  }
  return total;
}

function undoMove() {
  if (!moves.length || isThinking) return;
  let removeCount = currentMode === 'ai' ? Math.min(2, moves.length) : 1;
  let firstRemoved;
  while (removeCount > 0) {
    const move = moves.pop();
    firstRemoved = move;
    board[move.row][move.col] = null;
    removeCount -= 1;
  }
  currentPlayer = firstRemoved.player;
  gameOver = false;
  winningCells = [];
  render();
  updateTurn();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
}

modeSelect.addEventListener('change', () => {
  currentMode = modeSelect.value;
  initializeGame();
});
document.querySelector('#new-game-button').addEventListener('click', initializeGame);
undoButton.addEventListener('click', undoMove);
initializeGame();
