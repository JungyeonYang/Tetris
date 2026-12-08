const COLUMNS = 10;
const ROWS = 20;
const LINE_POINTS = [0, 100, 300, 500, 800];
let score = 0;

// 빈 칸은 null, 고정된 칸은 블록 종류로 표현한다. 각 행은 독립된 배열이어야 한다.
const board = Array.from({ length: ROWS }, () => Array(COLUMNS).fill(null));

// 좌표는 블록 왼쪽 위를 기준으로 한 [열, 행]이다. 행 번호는 아래로 갈수록 커진다.
const tetrominoes = {
  I: { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: "#22d3ee" },
  O: { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], color: "#facc15" },
  T: { cells: [[1, 0], [0, 1], [1, 1], [2, 1]], color: "#c084fc" },
  S: { cells: [[1, 0], [2, 0], [0, 1], [1, 1]], color: "#4ade80" },
  Z: { cells: [[0, 0], [1, 0], [1, 1], [2, 1]], color: "#fb7185" },
  J: { cells: [[0, 0], [0, 1], [1, 1], [2, 1]], color: "#60a5fa" },
  L: { cells: [[2, 0], [0, 1], [1, 1], [2, 1]], color: "#fb923c" }
};

// 현재 블록을 보드와 분리해 두면 위치가 달라져도 고정된 칸은 그대로 유지된다.
const pieceTypes = Object.keys(tetrominoes);
let currentPiece = null;
let dropTimer = null;
let nextTypes = [];

function randomType() {
  return pieceTypes[Math.floor(Math.random() * pieceTypes.length)];
}

function levelForScore(points) {
  return 1 + Math.floor(points / 500);
}

function resetDropTimer() {
  clearInterval(dropTimer);
  const interval = Math.max(100, 500 - (levelForScore(score) - 1) * 40);
  dropTimer = setInterval(dropOneRow, interval);
}

function createPiece(type) {
  const width = 1 + Math.max(...tetrominoes[type].cells.map(([x]) => x));
  return { type, cells: tetrominoes[type].cells, size: width, x: Math.floor((COLUMNS - width) / 2), y: 0 };
}

function collides(grid, cells, x, y) {
  return cells.some(([dx, dy]) => {
    const column = x + dx;
    const row = y + dy;
    // 범위를 먼저 검사해야 보드 밖의 행을 읽지 않는다.
    return column < 0 || column >= COLUMNS || row < 0 || row >= ROWS
      || grid[row][column] !== null;
  });
}

function tryMove(dx, dy) {
  const { cells, x, y } = currentPiece;
  if (collides(board, cells, x + dx, y + dy)) return false;
  currentPiece.x += dx;
  currentPiece.y += dy;
  return true;
}

function rotateClockwise() {
  const { cells, size, x, y } = currentPiece;
  // 고정 크기 정사각형 안에서 회전해야 네 번 돌렸을 때 원래 위치로 돌아온다.
  const rotated = cells.map(([dx, dy]) => [size - 1 - dy, dx]);
  if (!collides(board, rotated, x, y)) currentPiece.cells = rotated;
}

function clearCompletedRows(grid) {
  // 미완성 행의 순서를 유지하면 떨어진 두 줄을 동시에 지워도 사이의 블록이 제자리에 내려온다.
  const remaining = grid.filter(row => row.includes(null));
  const cleared = grid.length - remaining.length;
  if (cleared > 0) {
    const emptyRows = Array.from({ length: cleared }, () => Array(COLUMNS).fill(null));
    grid.splice(0, grid.length, ...emptyRows, ...remaining);
  }
  return cleared;
}

function lockPiece() {
  const { type, cells, x, y } = currentPiece;
  cells.forEach(([dx, dy]) => {
    board[y + dy][x + dx] = type;
  });
  const previousLevel = levelForScore(score);
  score += LINE_POINTS[clearCompletedRows(board)];
  const next = createPiece(nextTypes[0]);
  if (collides(board, next.cells, next.x, next.y)) {
    currentPiece = null;
    clearInterval(dropTimer);
    gameStatus.textContent = "게임 오버";
  } else {
    currentPiece = next;
    nextTypes = [nextTypes[1], randomType()];
    if (levelForScore(score) !== previousLevel) resetDropTimer();
  }
}

function dropOneRow() {
  if (!currentPiece) return;
  if (!tryMove(0, 1)) lockPiece();
  draw();
}

function performAction(action) {
  if (!currentPiece) return;
  switch (action) {
    case "left":
    case "right":
      tryMove(action === "left" ? -1 : 1, 0);
      break;
    case "softDrop":
      dropOneRow();
      return;
    case "rotate":
      rotateClockwise();
      break;
    case "drop":
      while (!collides(board, currentPiece.cells, currentPiece.x, currentPiece.y + 1)) {
        currentPiece.y += 1;
      }
      lockPiece();
      break;
    default:
      return;
  }
  draw();
}

const keyActions = new Map([
  ["ArrowLeft", "left"], ["ArrowRight", "right"], ["ArrowUp", "rotate"],
  ["ArrowDown", "softDrop"], [" ", "drop"]
]);

function handleKeyDown(event) {
  if (!currentPiece || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.target instanceof HTMLButtonElement && event.key === " ") return;
  const action = keyActions.get(event.key);
  if (!action) return;
  event.preventDefault();
  if (action === "drop" && event.repeat) return;
  performAction(action);
}

const canvas = document.getElementById("board");
const scoreDisplay = document.getElementById("score");
const levelDisplay = document.getElementById("level");
const previews = document.querySelectorAll(".preview");
const gameStatus = document.getElementById("game-status");
const restartButton = document.getElementById("restart");
const context = canvas.getContext("2d");
const cellWidth = canvas.width / COLUMNS;
const cellHeight = canvas.height / ROWS;

function drawCell(x, y, color) {
  // 칸 사이에 배경을 1픽셀 남겨 빈 보드와 블록 위에서 같은 격자가 보이게 한다.
  context.fillStyle = color;
  context.fillRect(x * cellWidth + 1, y * cellHeight + 1, cellWidth - 1, cellHeight - 1);
}

function drawPreview(surface, type) {
  const ctx = surface.getContext("2d");
  const { cells, color } = tetrominoes[type];
  const size = 20;
  const width = 1 + Math.max(...cells.map(([x]) => x));
  const height = 1 + Math.max(...cells.map(([, y]) => y));
  const left = (surface.width - width * size) / 2;
  const top = (surface.height - height * size) / 2;
  ctx.clearRect(0, 0, surface.width, surface.height);
  ctx.fillStyle = color;
  cells.forEach(([x, y]) => ctx.fillRect(left + x * size, top + y * size, size - 1, size - 1));
  surface.setAttribute("aria-label", type + " 블록");
}

function draw() {
  scoreDisplay.textContent = String(score);
  levelDisplay.textContent = String(levelForScore(score));
  previews.forEach((surface, index) => drawPreview(surface, nextTypes[index]));
  context.fillStyle = "#262626";
  context.fillRect(0, 0, canvas.width, canvas.height);

  board.forEach((row, y) => {
    row.forEach((type, x) => {
      drawCell(x, y, type === null ? "#000000" : tetrominoes[type].color);
    });
  });

  // 보드를 먼저 그린 뒤 현재 블록의 상대 좌표를 보드 좌표로 바꿔 겹쳐 그린다.
  if (!currentPiece) return;
  const { cells, type } = currentPiece;
  cells.forEach(([x, y]) => {
    drawCell(currentPiece.x + x, currentPiece.y + y, tetrominoes[type].color);
  });
}

function startGame() {
  // 진행 중에 다시 시작해도 낙하 타이머는 항상 하나만 유지한다.
  board.forEach(row => row.fill(null));
  score = 0;
  currentPiece = createPiece("T");
  nextTypes = [randomType(), randomType()];
  gameStatus.textContent = "";
  draw();
  resetDropTimer();
}

restartButton.addEventListener("click", () => {
  startGame();
  canvas.focus();
});
document.addEventListener("keydown", handleKeyDown);
document.querySelectorAll(".controls button").forEach(button => {
  button.addEventListener("click", () => performAction(button.dataset.action));
});
startGame();
