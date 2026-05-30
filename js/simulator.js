class RobotSimulator {
  constructor() {
    this.mapData = null;
    this.robot = null;
    this.collected = [];
    this.score = 0;
    this.steps = 0;
    this.running = false;
    this.done = false;
    this.history = [];
    this.apiMode = 'simple';
    this.mapBoundary = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    this.listeners = {};
  }

  on(event, fn) { this.listeners[event] = fn; }
  emit(event, data) { if (this.listeners[event]) this.listeners[event](data); }

  loadMap(mapData) {
    this.mapData = mapData;
    this.collected = [];
    this.hazardsHit = 0;
    this.score = 0;
    this.steps = 0;
    this.done = false;
    this.running = false;
    this.history = [];
    this._userFunc = null;
    this.robot = null;

    for (let y = 0; y < mapData.grid.length; y++) {
      for (let x = 0; x < mapData.grid[y].length; x++) {
        if (mapData.grid[y][x] === 4) {
          this.robot = { x, y, dir: 1 };
          break;
        }
      }
      if (this.robot) break;
    }

    this.mapBoundary = {
      minX: 0, minY: 0,
      maxX: mapData.grid[0].length - 1,
      maxY: mapData.grid.length - 1
    };

    this.emit('stateChange');
  }

  getCell(x, y) {
    if (x < this.mapBoundary.minX || x > this.mapBoundary.maxX ||
        y < this.mapBoundary.minY || y > this.mapBoundary.maxY) return 1;
    return this.mapData.grid[y][x];
  }

  // === API: SIMPLE GRID MODE ===
  moveForward() {
    if (this.done || !this.running) return false;
    const dx = [0, 1, 0, -1][this.robot.dir];
    const dy = [-1, 0, 1, 0][this.robot.dir];
    const nx = this.robot.x + dx;
    const ny = this.robot.y + dy;
    const cell = this.getCell(nx, ny);
    if (cell === 1) { this.emit('log', 'Hit wall!'); return false; }
    
    this.robot.x = nx;
    this.robot.y = ny;
    this.steps++;

    if (cell === 3) {
      const key = `${nx},${ny}`;
      if (!this.collected.includes(key)) {
        this.collected.push(key);
        this.score += 10;
        this.emit('log', `Collected object! +10 pts`);
      }
    }
    if (cell === 5) {
      this.score -= 5;
      this.hazardsHit++;
      this.emit('log', `Hit hazard! -5 pts`);
    }
    if (cell === 2) {
      this.score += 50;
      this.done = true;
      this.running = false;
      this.emit('log', `REACHED GOAL! +50 pts (Total: ${this.score})`);
      this.emit('stateChange');
      this.emit('done');
      return true;
    }

    this.emit('stateChange');
    return true;
  }

  turnLeft() {
    if (this.done || !this.running) return;
    this.robot.dir = (this.robot.dir + 3) % 4;
    this.emit('stateChange');
  }

  turnRight() {
    if (this.done || !this.running) return;
    this.robot.dir = (this.robot.dir + 1) % 4;
    this.emit('stateChange');
  }

  canMoveForward() {
    const dx = [0, 1, 0, -1][this.robot.dir];
    const dy = [-1, 0, 1, 0][this.robot.dir];
    const nx = this.robot.x + dx;
    const ny = this.robot.y + dy;
    return this.getCell(nx, ny) !== 1;
  }

  senseFront() {
    const dx = [0, 1, 0, -1][this.robot.dir];
    const dy = [-1, 0, 1, 0][this.robot.dir];
    const nx = this.robot.x + dx;
    const ny = this.robot.y + dy;
    const cell = this.getCell(nx, ny);
    const map = { 0: 'empty', 1: 'wall', 2: 'goal', 3: 'object', 5: 'hazard' };
    return { type: map[cell] || 'empty', x: nx, y: ny, blocked: cell === 1 };
  }

  atGoal() {
    return this.getCell(this.robot.x, this.robot.y) === 2;
  }

  // === API: POSITION MODE ===
  moveTo(x, y) {
    if (this.done || !this.running) return false;
    const cell = this.getCell(x, y);
    if (cell === 1) { this.emit('log', 'Cannot move to wall!'); return false; }
    // Only count as a step if we actually move to a different cell
    if (this.robot.x === x && this.robot.y === y) return true;
    const dx = x - this.robot.x;
    const dy = y - this.robot.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) { this.emit('log', 'Can only move 1 step!'); return false; }
    // Update direction to face movement
    if (dx === 1) this.robot.dir = 1;
    else if (dx === -1) this.robot.dir = 3;
    else if (dy === -1) this.robot.dir = 0;
    else if (dy === 1) this.robot.dir = 2;
    this.robot.x = x;
    this.robot.y = y;
    this.steps++;

    if (cell === 3) {
      const key = `${x},${y}`;
      if (!this.collected.includes(key)) {
        this.collected.push(key);
        this.score += 10;
        this.emit('log', `Collected object! +10 pts`);
      }
    }
    if (cell === 5) {
      this.score -= 5;
      this.hazardsHit++;
      this.emit('log', `Hit hazard! -5 pts`);
    }
    if (cell === 2) {
      this.score += 50;
      this.done = true;
      this.running = false;
      this.emit('log', `REACHED GOAL! +50 pts (Total: ${this.score})`);
      this.emit('stateChange');
      this.emit('done');
      return true;
    }

    this.emit('stateChange');
    return true;
  }

  getX() { return this.robot.x; }
  getY() { return this.robot.y; }
  getDirection() { return this.robot.dir; }

  // === API: SENSOR MODE ===
  sense(dir) {
    const d = dir !== undefined ? dir : this.robot.dir;
    const dx = [0, 1, 0, -1][d];
    const dy = [-1, 0, 1, 0][d];
    const nx = this.robot.x + dx;
    const ny = this.robot.y + dy;
    const cell = this.getCell(nx, ny);
    const map = { 0: 'empty', 1: 'wall', 2: 'goal', 3: 'object', 5: 'hazard' };
    return map[cell] || 'empty';
  }

  // === BUILD ROBOT API OBJECT FOR USER CODE ===
  getRobotAPI(mode) {
    const sim = this;
    if (mode === 'simple') {
      return {
        moveForward: () => sim.moveForward(),
        turnLeft: () => sim.turnLeft(),
        turnRight: () => sim.turnRight(),
        canMoveForward: () => sim.canMoveForward(),
        senseFront: () => sim.senseFront(),
        atGoal: () => sim.atGoal(),
        getScore: () => sim.score,
        getSteps: () => sim.steps
      };
    } else if (mode === 'position') {
      return {
        moveTo: (x, y) => sim.moveTo(x, y),
        getX: () => sim.getX(),
        getY: () => sim.getY(),
        getDirection: () => sim.getDirection(),
        getScore: () => sim.score,
        getSteps: () => sim.steps
      };
    } else if (mode === 'sensor') {
      return {
        moveForward: () => sim.moveForward(),
        turnLeft: () => sim.turnLeft(),
        turnRight: () => sim.turnRight(),
        canMoveForward: () => sim.canMoveForward(),
        sense: (dir) => sim.sense(dir),
        atGoal: () => sim.atGoal(),
        getScore: () => sim.score,
        getSteps: () => sim.steps
      };
    } else if (mode === 'continuous') {
      return {
        move: (speed) => {
          if (speed === 0) return false;
          if (speed > 0) return sim.moveForward();
          const dx = [0, 1, 0, -1][sim.robot.dir];
          const dy = [-1, 0, 1, 0][sim.robot.dir];
          return sim.moveTo(sim.robot.x - dx, sim.robot.y - dy);
        },
        rotate: (angle) => {
          const normalized = ((angle % 360) + 360) % 360;
          let turns = Math.round(normalized / 90) % 4;
          if (turns === 0) return;
          if (turns === 3) { sim.turnLeft(); return; }
          for (let i = 0; i < turns; i++) sim.turnRight();
        },
        getX: () => sim.getX(),
        getY: () => sim.getY(),
        getDirection: () => sim.getDirection(),
        canMoveForward: () => sim.canMoveForward(),
        senseFront: () => sim.senseFront(),
        atGoal: () => sim.atGoal(),
        getScore: () => sim.score,
        getSteps: () => sim.steps
      };
    }
  }

  // === COMPILE USER CODE (create function once, reuse) ===
  compileUserCode(code) {
    try {
      this._userFunc = new Function('robot', code);
      return true;
    } catch (e) {
      this.emit('log', `Compile error: ${e.message}`);
      return false;
    }
  }

  stepOnce(mode) {
    if (this.done) return false;
    if (!this._userFunc) return false;
    const api = this.getRobotAPI(mode);
    try {
      this._userFunc(api);
      this.emit('stateChange');
      return true;
    } catch (e) {
      this.emit('log', `Runtime error: ${e.message}`);
      this.running = false;
      return false;
    }
  }

  // === RUN USER CODE (continuous) ===
  runUserCode(code, mode) {
    this.running = true;
    this.done = false;

    if (!this.compileUserCode(code)) {
      this.running = false;
      return;
    }

    const stepInterval = setInterval(() => {
      if (!this.running || this.done) {
        clearInterval(stepInterval);
        return;
      }
      this.stepOnce(mode);
    }, 300);
    this._interval = stepInterval;
  }

  stop() {
    this.running = false;
    if (this._interval) {
      clearInterval(this._interval);
      this._interval = null;
    }
  }

  reset() {
    this.stop();
    this.loadMap(this.mapData);
  }

  // === ANALYZE MAP ===
  analyzeMap() {
    const grid = this.mapData.grid;
    const rows = grid.length;
    const cols = grid[0].length;
    let start = null, goal = null, objects = [], hazards = [], walls = [];

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const v = grid[y][x];
        if (x === this.robot.x && y === this.robot.y) start = { x, y };
        if (v === 2) goal = { x, y };
        if (v === 3) objects.push({ x, y });
        if (v === 5) hazards.push({ x, y });
        if (v === 1) walls.push({ x, y });
      }
    }

    return {
      rows, cols,
      start: start || { x: this.robot.x, y: this.robot.y },
      goal,
      objects,
      hazards,
      wallCount: walls.length,
      openCount: (rows * cols) - walls.length,
    };
  }
}
