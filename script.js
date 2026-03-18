const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = {
  I: "#22d3ee",
  O: "#facc15",
  T: "#a78bfa",
  S: "#4ade80",
  Z: "#fb7185",
  J: "#60a5fa",
  L: "#fb923c",
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
};

const boardCanvas = document.getElementById("board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas.getContext("2d");

const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const linesEl = document.getElementById("lines");
const startBtn = document.getElementById("startBtn");

let board = [];
let current = null;
let next = null;
let score = 0;
let lines = 0;
let level = 1;
let gameOver = false;
let paused = false;
let dropInterval = 1000;
let lastTime = 0;
let dropCounter = 0;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function randomType() {
  const keys = Object.keys(SHAPES);
  return keys[Math.floor(Math.random() * keys.length)];
}

function cloneShape(shape) {
  return shape.map((row) => [...row]);
}

function makePiece(type) {
  const shape = cloneShape(SHAPES[type]);
  return {
    type,
    shape,
    x: Math.floor((COLS - shape[0].length) / 2),
    y: 0,
  };
}

function rotate(shape) {
  const rows = shape.length;
  const cols = shape[0].length;
  const rotated = Array.from({ length: cols }, () => Array(rows).fill(0));
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      rotated[x][rows - 1 - y] = shape[y][x];
    }
  }
  return rotated;
}

function collide(piece, dx = 0, dy = 0, customShape = piece.shape) {
  for (let y = 0; y < customShape.length; y += 1) {
    for (let x = 0; x < customShape[y].length; x += 1) {
      if (!customShape[y][x]) continue;
      const newX = piece.x + x + dx;
      const newY = piece.y + y + dy;

      if (newX < 0 || newX >= COLS || newY >= ROWS) return true;
      if (newY >= 0 && board[newY][newX]) return true;
    }
  }
  return false;
}

function merge(piece) {
  piece.shape.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value && piece.y + y >= 0) {
        board[piece.y + y][piece.x + x] = piece.type;
      }
    });
  });
}

function clearLines() {
  let cleared = 0;
  outer: for (let y = ROWS - 1; y >= 0; y -= 1) {
    for (let x = 0; x < COLS; x += 1) {
      if (!board[y][x]) continue outer;
    }
    board.splice(y, 1);
    board.unshift(Array(COLS).fill(0));
    cleared += 1;
    y += 1;
  }

  if (!cleared) return;

  lines += cleared;
  score += [0, 100, 300, 500, 800][cleared] * level;
  level = Math.floor(lines / 10) + 1;
  dropInterval = Math.max(120, 1000 - (level - 1) * 80);
  syncStats();
}

function spawn() {
  current = next || makePiece(randomType());
  next = makePiece(randomType());
  drawNext();
  if (collide(current, 0, 0)) {
    gameOver = true;
  }
}

function hardDrop() {
  while (!collide(current, 0, 1)) {
    current.y += 1;
  }
  tickDown();
}

function tickDown() {
  if (!collide(current, 0, 1)) {
    current.y += 1;
    return;
  }
  merge(current);
  clearLines();
  spawn();
}

function tryRotate() {
  const rotated = rotate(current.shape);
  if (!collide(current, 0, 0, rotated)) {
    current.shape = rotated;
    return;
  }

  const kicks = [-1, 1, -2, 2];
  for (const offset of kicks) {
    if (!collide(current, offset, 0, rotated)) {
      current.x += offset;
      current.shape = rotated;
      return;
    }
  }
}

function drawCell(ctx, x, y, type, size) {
  ctx.fillStyle = COLORS[type];
  ctx.fillRect(x * size, y * size, size, size);
  ctx.strokeStyle = "#0b1020";
  ctx.lineWidth = 2;
  ctx.strokeRect(x * size, y * size, size, size);
}

function drawBoard() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  board.forEach((row, y) => {
    row.forEach((type, x) => {
      if (type) drawCell(boardCtx, x, y, type, BLOCK);
    });
  });

  if (current) {
    current.shape.forEach((row, y) => {
      row.forEach((v, x) => {
        if (v) drawCell(boardCtx, current.x + x, current.y + y, current.type, BLOCK);
      });
    });
  }

  boardCtx.strokeStyle = "#1e293b";
  boardCtx.lineWidth = 1;
  for (let x = 0; x <= COLS; x += 1) {
    boardCtx.beginPath();
    boardCtx.moveTo(x * BLOCK, 0);
    boardCtx.lineTo(x * BLOCK, ROWS * BLOCK);
    boardCtx.stroke();
  }
  for (let y = 0; y <= ROWS; y += 1) {
    boardCtx.beginPath();
    boardCtx.moveTo(0, y * BLOCK);
    boardCtx.lineTo(COLS * BLOCK, y * BLOCK);
    boardCtx.stroke();
  }

  if (gameOver) {
    boardCtx.fillStyle = "rgba(2, 6, 23, 0.75)";
    boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);
    boardCtx.fillStyle = "#f8fafc";
    boardCtx.textAlign = "center";
    boardCtx.font = "bold 34px sans-serif";
    boardCtx.fillText("游戏结束", boardCanvas.width / 2, boardCanvas.height / 2 - 10);
    boardCtx.font = "18px sans-serif";
    boardCtx.fillText("点击开始按钮重开", boardCanvas.width / 2, boardCanvas.height / 2 + 26);
  }

  if (paused && !gameOver) {
    boardCtx.fillStyle = "rgba(2, 6, 23, 0.6)";
    boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);
    boardCtx.fillStyle = "#f8fafc";
    boardCtx.textAlign = "center";
    boardCtx.font = "bold 32px sans-serif";
    boardCtx.fillText("已暂停", boardCanvas.width / 2, boardCanvas.height / 2);
  }
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (!next) return;

  const size = 24;
  const shape = next.shape;
  const width = shape[0].length * size;
  const height = shape.length * size;
  const offsetX = (nextCanvas.width - width) / 2;
  const offsetY = (nextCanvas.height - height) / 2;

  shape.forEach((row, y) => {
    row.forEach((v, x) => {
      if (!v) return;
      nextCtx.fillStyle = COLORS[next.type];
      nextCtx.fillRect(offsetX + x * size, offsetY + y * size, size, size);
      nextCtx.strokeStyle = "#0b1020";
      nextCtx.lineWidth = 2;
      nextCtx.strokeRect(offsetX + x * size, offsetY + y * size, size, size);
    });
  });
}

function syncStats() {
  scoreEl.textContent = String(score);
  linesEl.textContent = String(lines);
  levelEl.textContent = String(level);
}

function resetGame() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  gameOver = false;
  paused = false;
  dropInterval = 1000;
  dropCounter = 0;
  lastTime = 0;
  next = makePiece(randomType());
  spawn();
  syncStats();
  drawBoard();
}

function update(time = 0) {
  const delta = time - lastTime;
  lastTime = time;

  if (!gameOver && !paused) {
    dropCounter += delta;
    if (dropCounter > dropInterval) {
      tickDown();
      dropCounter = 0;
    }
  }

  drawBoard();
  requestAnimationFrame(update);
}

function onKeyDown(e) {
  if (!current || gameOver) return;

  if (e.key.toLowerCase() === "p") {
    paused = !paused;
    return;
  }

  if (paused) return;

  switch (e.key) {
    case "ArrowLeft":
      if (!collide(current, -1, 0)) current.x -= 1;
      break;
    case "ArrowRight":
      if (!collide(current, 1, 0)) current.x += 1;
      break;
    case "ArrowDown":
      tickDown();
      dropCounter = 0;
      break;
    case "ArrowUp":
      tryRotate();
      break;
    case " ":
      hardDrop();
      dropCounter = 0;
      break;
    default:
      break;
  }
}

startBtn.addEventListener("click", resetGame);
document.addEventListener("keydown", onKeyDown);

resetGame();
update();
