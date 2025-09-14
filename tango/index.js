/**
 * 
 * tango 
Fill the grid so that each cell contains either a  or a  .
No more than 2  or  may be next to each other, either vertically or horizontally.
  
   
Each row (and column) must contain the same number of  and  .
Cells separated by an = sign must be of the same type.
Cells separated by a  sign must be of the opposite type.
Each puzzle has one right answer and can be solved via deduction 

 * 
 */

// HLD;

// Classes;

// GameSeesion
// - status - start , completed , pause , lost , won
// - timer
// - score
// - undo
// - hint

// Grid
// - size: int
// - cells: 2D Array<Cell>
// + isValid()           // global validation (rows, columns, rules)

// Cell
// - position: (row, col)
// - state: [EMPTY, SUN, MOON]
// + setState(state)

// // CellElement for extra props for ellbative desgin
// // - status - sun , moon
// // - color - red , blue

// User
// - name: String
// - bestScore: int
// - gamesPlayed: int

// GameSession
// - status: [START, COMPLETED, PAUSE, LOST, WON]
// - movesHistory: Stack<GameMove>
// + start()
// + pause()
// + resume()
// + complete()
// + undo()
// + getHint()

// GameManger
// - user
// - gameSession
// - grid

// PuzzleValidator
// + checkRowBalance(grid)
// + checkColumnBalance(grid)
// + checkAdjacency(grid)
// + checkConstraints(grid)    // (=, ≠ rules)
// + isSolved(grid)

// GameManager
// - user: User
// - session: GameSession
// - grid: Grid
// - validator: PuzzleValidator
// + startGame()
// + makeMove(cell, state)
// + undoMove()
// + getHint()
// + checkGameStatus()


// ==========================
// Constants
// ==========================
const CELL = Object.freeze({ EMPTY: "EMPTY", SUN: "SUN", MOON: "MOON" });
const SESSION = Object.freeze({ START: "START", COMPLETED: "COMPLETED", PAUSE: "PAUSE", LOST: "LOST", WON: "WON" });

// ==========================
// User
// ==========================
class User {
  constructor(name) {
    this.name = name;
    this.bestScore = 0;
    this.gamesPlayed = 0;
  }
  updateBestScore(score) { if (score > this.bestScore) this.bestScore = score; }
  incrementGamesPlayed() { this.gamesPlayed++; }
}

// ==========================
// Cell
// ==========================
class Cell {
  constructor(row, col) {
    this.position = { row, col };
    this.state = CELL.EMPTY; // EMPTY, SUN, MOON
  }
  setState(newState) {
    if (!Object.values(CELL).includes(newState)) throw new Error("Invalid cell state");
    this.state = newState;
  }
}

// ==========================
// Grid (now with = / ≠ constraints)
// ==========================
class Grid {
  constructor(size) {
    if (size % 2 !== 0) throw new Error("Size must be even for equal SUN/MOON counts.");
    this.size = size;
    this.cells = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => new Cell(r, c))
    );
    // Store constraints as undirected edges between cell keys "r,c"
    this.eq = new Map();   // "=" links
    this.neq = new Map();  // "≠" links
  }

  // --- helpers ---
  _key(r, c) { return `${r},${c}`; }
  _parseKey(k) { const [r, c] = k.split(",").map(Number); return { row: r, col: c }; }
  _ensure(map, key) { if (!map.has(key)) map.set(key, new Set()); }

  getCell(row, col) { return this.cells[row][col]; }

  // --- constraint APIs ---
  addEq(r1, c1, r2, c2) {
    const a = this._key(r1, c1), b = this._key(r2, c2);
    // Prevent contradictory link
    if (this._hasLink(this.neq, a, b)) throw new Error("Conflict: already marked as ≠");
    this._link(this.eq, a, b);
  }

  addNeq(r1, c1, r2, c2) {
    const a = this._key(r1, c1), b = this._key(r2, c2);
    if (this._hasLink(this.eq, a, b)) throw new Error("Conflict: already marked as =");
    this._link(this.neq, a, b);
  }

  _link(map, a, b) {
    this._ensure(map, a); this._ensure(map, b);
    map.get(a).add(b);
    map.get(b).add(a);
  }

  _hasLink(map, a, b) {
    return map.has(a) && map.get(a).has(b);
  }

  getEqLinks(row, col) {
    const set = this.eq.get(this._key(row, col)) || new Set();
    return Array.from(set).map(k => this._parseKey(k));
  }

  getNeqLinks(row, col) {
    const set = this.neq.get(this._key(row, col)) || new Set();
    return Array.from(set).map(k => this._parseKey(k));
  }
}

// ==========================
// PuzzleValidator (now checks = / ≠)
// ==========================
class PuzzleValidator {
  // For finished board
  checkRowBalanceExact(grid) {
    const target = grid.size / 2;
    for (let r = 0; r < grid.size; r++) {
      let suns = 0, moons = 0;
      for (let c = 0; c < grid.size; c++) {
        const s = grid.cells[r][c].state;
        if (s === CELL.SUN) suns++;
        else if (s === CELL.MOON) moons++;
        else return false; // any EMPTY => not solved
      }
      if (suns !== target || moons !== target) return false;
    }
    return true;
  }

  // For in-progress board (prevent overfilling a row/col)
  checkRowColumnPartialBalance(grid) {
    const cap = grid.size / 2;
    // rows
    for (let r = 0; r < grid.size; r++) {
      let suns = 0, moons = 0;
      for (let c = 0; c < grid.size; c++) {
        const s = grid.cells[r][c].state;
        if (s === CELL.SUN) suns++;
        else if (s === CELL.MOON) moons++;
      }
      if (suns > cap || moons > cap) return false;
    }
    // columns
    for (let c = 0; c < grid.size; c++) {
      let suns = 0, moons = 0;
      for (let r = 0; r < grid.size; r++) {
        const s = grid.cells[r][c].state;
        if (s === CELL.SUN) suns++;
        else if (s === CELL.MOON) moons++;
      }
      if (suns > cap || moons > cap) return false;
    }
    return true;
  }

  checkAdjacency(grid) {
    const N = grid.size;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const cur = grid.cells[r][c].state;
        if (cur === CELL.EMPTY) continue;

        // horizontal 3-in-a-row
        if (c <= N - 3) {
          const s1 = grid.cells[r][c + 1].state;
          const s2 = grid.cells[r][c + 2].state;
          if (cur !== CELL.EMPTY && cur === s1 && cur === s2) return false;
        }

        // vertical 3-in-a-row
        if (r <= N - 3) {
          const s1 = grid.cells[r + 1][c].state;
          const s2 = grid.cells[r + 2][c].state;
          if (cur !== CELL.EMPTY && cur === s1 && cur === s2) return false;
        }
      }
    }
    return true;
  }

  checkConstraints(grid) {
    // "=": both filled & must match
    // "≠": both filled & must differ
    const seenPairs = new Set();
    const checkPair = (aKey, bKey, type) => {
      const [ar, ac] = aKey.split(",").map(Number);
      const [br, bc] = bKey.split(",").map(Number);
      const A = grid.getCell(ar, ac).state;
      const B = grid.getCell(br, bc).state;
      if (A === CELL.EMPTY || B === CELL.EMPTY) return true; // undecided is fine during play
      if (type === "eq") return A === B;
      if (type === "neq") return A !== B;
      return true;
    };

    // "=" links
    for (const [a, set] of grid.eq.entries()) {
      for (const b of set.values()) {
        const id = a < b ? `${a}|${b}|=` : `${b}|${a}|=`;
        if (seenPairs.has(id)) continue;
        seenPairs.add(id);
        if (!checkPair(a, b, "eq")) return false;
      }
    }

    // "≠" links
    for (const [a, set] of grid.neq.entries()) {
      for (const b of set.values()) {
        const id = a < b ? `${a}|${b}|!=` : `${b}|${a}|!=`;
        if (seenPairs.has(id)) continue;
        seenPairs.add(id);
        if (!checkPair(a, b, "neq")) return false;
      }
    }

    return true;
  }

  // Board completely solved?
  isSolved(grid) {
    return (
      this.checkAdjacency(grid) &&
      this.checkConstraints(grid) &&
      this.checkRowBalanceExact(grid)
    );
  }

  // Safe to accept current move?
  isMoveValidSoFar(grid) {
    return (
      this.checkAdjacency(grid) &&
      this.checkConstraints(grid) &&
      this.checkRowColumnPartialBalance(grid)
    );
  }
}

// ==========================
// GameSession
// ==========================
class GameSession {
  constructor() {
    this.status = SESSION.START;
    this.movesHistory = []; // {row,col,prev,new}
  }
  start() { this.status = SESSION.START; }
  pause() { this.status = SESSION.PAUSE; }
  resume() { this.status = SESSION.START; }
  complete() { this.status = SESSION.COMPLETED; }
  undo() { return this.movesHistory.pop(); }
  addMove(move) { this.movesHistory.push(move); }
  getHint() { return "Check = and ≠ links and avoid 3-in-a-row."; }
}

// ==========================
// GameManager (now rejects illegal moves)
// ==========================
class GameManager {
  constructor(user, gridSize) {
    this.user = user;
    this.session = new GameSession();
    this.grid = new Grid(gridSize);
    this.validator = new PuzzleValidator();
  }

  startGame() {
    this.session.start();
    this.user.incrementGamesPlayed();
  }

  /**
   * Attempt a move; reject if it violates rules.
   * @returns {{ok:boolean, message:string}}
   */
  makeMove(row, col, state) {
    const cell = this.grid.getCell(row, col);
    const prev = cell.state;
    cell.setState(state);

    // Validate partial state (adjacency, constraints, per-row/col caps)
    if (!this.validator.isMoveValidSoFar(this.grid)) {
      // revert
      cell.setState(prev);
      return { ok: false, message: "Illegal move: violates rules (= / ≠, adjacency, or balance caps)." };
    }

    this.session.addMove({ row, col, prev, new: state });

    if (this.validator.isSolved(this.grid)) {
      this.session.status = SESSION.WON;
      return { ok: true, message: "You won!" };
    }
    return { ok: true, message: "Move accepted." };
  }

  undoMove() {
    const last = this.session.undo();
    if (last) this.grid.getCell(last.row, last.col).setState(last.prev);
  }

  getHint() { return this.session.getHint(); }
}

// ==========================
// Example usage
// ==========================
// const user = new User("Amandeep");
// const gm = new GameManager(user, 4);
// gm.startGame();
// // set constraints: (0,0) = (0,1); (1,0) ≠ (1,1)
// gm.grid.addEq(0, 0, 0, 1);
// gm.grid.addNeq(1, 0, 1, 1);
// console.log(gm.makeMove(0, 0, CELL.SUN));   // ok
// console.log(gm.makeMove(0, 1, CELL.MOON));  // rejected (must equal)



// function renderGrid(rootElem, gameManager) {
//   const size = gameManager.grid.size;

//   // Container for grid
//   const containerDiv = document.createElement("div");
//   containerDiv.classList.add("containerDiv");

//   // Build rows and cells
//   for (let r = 0; r < size; r++) {
//     const rowDiv = document.createElement("div");
//     rowDiv.classList.add("row");

//     for (let c = 0; c < size; c++) {
//       const cellDiv = document.createElement("div");
//       cellDiv.classList.add("cell");

//       // give each cell a dataset id (row_col)
//       cellDiv.dataset.id = `${r}_${c}`;

//       rowDiv.appendChild(cellDiv);
//     }
//     containerDiv.appendChild(rowDiv);
//   }

//   // Attach click handler (event delegation)
//   containerDiv.addEventListener("click", (event) => {
//     if (!event.target.classList.contains("cell")) return;

//     const [row, col] = event.target.dataset.id.split("_").map(Number);

//     // Toggle state: EMPTY -> SUN -> MOON -> EMPTY
//     const cell = gameManager.grid.getCell(row, col);
//     let newState;
//     if (cell.state === CELL.EMPTY) newState = CELL.SUN;
//     else if (cell.state === CELL.SUN) newState = CELL.MOON;
//     else newState = CELL.EMPTY;

//     const result = gameManager.makeMove(row, col, newState);

//     // update DOM display
//     event.target.textContent = cell.state === CELL.EMPTY ? "" : cell.state;

//     // feedback
//     console.log(result.message);
//   });

//   // Append to root
//   rootElem.innerHTML = ""; // clear previous
//   rootElem.appendChild(containerDiv);
// }

// const rootElem = document.querySelector("#root");

// const user = new User("Amandeep");
// const gm = new GameManager(user, 4);

// // Add constraints (=, ≠)
// gm.grid.addEq(0, 0, 0, 1);
// gm.grid.addNeq(1, 0, 1, 1);

// // Start game
// gm.startGame();

// // Render grid
// renderGrid(rootElem, gm);

const user = new User("Amandeep");
const gm = new GameManager(user, 4);

let rootWrap = document.getElementById('boardWrap');

// Timer
let startTs = null, timerId = null;
function startTimer() {
  startTs = Date.now();
  timerId = setInterval(()=> {
    document.getElementById('timer').textContent = `⏱ ${formatTime(Date.now() - startTs)}`;
  }, 500);
}
function stopTimer() { clearInterval(timerId); timerId=null; startTs=null; }

// --- Render UI ---
function renderGridUI(game){
  const size = game.grid.size;
  const board = document.createElement('div');
  board.className = 'board';
  board.style.gridTemplateColumns = `repeat(${size}, minmax(0,64px))`;
  board.style.gridTemplateRows = `repeat(${size}, minmax(0,64px))`;

  for (let r=0;r<size;r++){
    for (let c=0;c<size;c++){
      const model = game.grid.getCell(r,c);
      const cell = document.createElement('button');
      cell.className = 'cell';
      cell.type = 'button';
      cell.dataset.id = `${r}_${c}`;
      cell.innerHTML = model.state === CELL.SUN ? '🌞' : model.state === CELL.MOON ? '🌙' : '';
      if (model.state === CELL.SUN) cell.classList.add('sun');
      if (model.state === CELL.MOON) cell.classList.add('moon');

      cell.addEventListener('click',(ev)=>{
        // ripple
        const ripple = document.createElement('span');
        ripple.className = 'ripple';
        ripple.style.left = (ev.offsetX - 8) + 'px';
        ripple.style.top = (ev.offsetY - 8) + 'px';
        cell.appendChild(ripple);
        setTimeout(()=> ripple.remove(), 700);

        // toggle EMPTY -> SUN -> MOON -> EMPTY
        const current = model.state;
        let newState = CELL.EMPTY;
        if (current === CELL.EMPTY) newState = CELL.SUN;
        else if (current === CELL.SUN) newState = CELL.MOON;
        else newState = CELL.EMPTY;

        const res = gm.makeMove(r,c,newState);

        if (!res.ok) {
          showToast(res.message || 'Illegal move');
        } else {
          model.setState(newState);
          cell.innerHTML = newState === CELL.SUN ? '🌞' : newState === CELL.MOON ? '🌙' : '';
          cell.classList.toggle('sun', newState === CELL.SUN);
          cell.classList.toggle('moon', newState === CELL.MOON);

          cell.classList.remove('animate__animated','animate__pulse');
          void cell.offsetWidth;
          cell.classList.add('animate__animated','animate__pulse');
          setTimeout(()=> cell.classList.remove('animate__animated','animate__pulse'), 600);
        }

        if (!startTs) startTimer();
      });

      board.appendChild(cell);
    }
  }

  rootWrap.innerHTML = '';
  rootWrap.appendChild(board);
  if (window.AOS) AOS.refresh();
}

// --- Initial Render ---
renderGridUI(gm);

// Controls
document.getElementById('hintBtn').addEventListener('click', ()=>{
  showToast('Hint: Check rows with many 🌞 or 🌙');
});
document.getElementById('resetBtn').addEventListener('click', ()=>{
  gm.reset();
  renderGridUI(gm);
  stopTimer();
  document.getElementById('timer').textContent = '⏱ 00:00';
});

// Init AOS
document.addEventListener('DOMContentLoaded', ()=> {
  if (window.AOS) AOS.init({ duration: 450, once: true });
});

