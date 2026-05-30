class MinHeap {
  constructor() { this.heap = []; }
  push(item, priority) {
    this.heap.push({ item, priority });
    let i = this.heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.heap[p].priority <= this.heap[i].priority) break;
      [this.heap[p], this.heap[i]] = [this.heap[i], this.heap[p]];
      i = p;
    }
  }
  pop() {
    const top = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      let i = 0;
      const n = this.heap.length;
      while (true) {
        let smallest = i;
        const l = (i << 1) + 1;
        const r = (i << 1) + 2;
        if (l < n && this.heap[l].priority < this.heap[smallest].priority) smallest = l;
        if (r < n && this.heap[r].priority < this.heap[smallest].priority) smallest = r;
        if (smallest === i) break;
        [this.heap[i], this.heap[smallest]] = [this.heap[smallest], this.heap[i]];
        i = smallest;
      }
    }
    return top.item;
  }
  isEmpty() { return this.heap.length === 0; }
}

function heuristic(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function getNeighbors(grid, x, y, avoidHazards) {
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const neighbors = [];
  const rows = grid.length;
  const cols = grid[0].length;
  for (const [dx, dy] of dirs) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && nx < cols && ny >= 0 && ny < rows) {
      const cell = grid[ny][nx];
      if (cell !== 1 && !(avoidHazards && cell === 5)) {
        neighbors.push({ x: nx, y: ny, cell });
      }
    }
  }
  return neighbors;
}

function aStar(grid, start, end, avoidHazards) {
  const openSet = new MinHeap();
  const cameFrom = new Map();
  const gScore = new Map();

  const key = (p) => `${p.x},${p.y}`;

  openSet.push(start, 0);
  gScore.set(key(start), 0);

  while (!openSet.isEmpty()) {
    const current = openSet.pop();
    if (current.x === end.x && current.y === end.y) {
      const path = [];
      let node = current;
      while (node) {
        path.unshift({ x: node.x, y: node.y });
        node = cameFrom.get(key(node));
      }
      return path;
    }
    const curG = gScore.get(key(current)) ?? 0;
    for (const neighbor of getNeighbors(grid, current.x, current.y, avoidHazards)) {
      const moveCost = neighbor.cell === 5 ? 5 : 1;
      const tentativeG = curG + moveCost;
      if (tentativeG < (gScore.get(key(neighbor)) ?? Infinity)) {
        cameFrom.set(key(neighbor), current);
        gScore.set(key(neighbor), tentativeG);
        openSet.push(neighbor, tentativeG + heuristic(neighbor, end));
      }
    }
  }
  return null;
}

function bfsReachable(grid, start, maxSteps) {
  const queue = [{ x: start.x, y: start.y, dist: 0 }];
  const visited = new Set();
  const key = (p) => `${p.x},${p.y}`;
  visited.add(key(start));
  const reachable = [];
  while (queue.length > 0) {
    const node = queue.shift();
    reachable.push(node);
    if (node.dist >= maxSteps) continue;
    for (const n of getNeighbors(grid, node.x, node.y, false)) {
      if (!visited.has(key(n))) {
        visited.add(key(n));
        queue.push({ x: n.x, y: n.y, dist: node.dist + 1 });
      }
    }
  }
  return reachable;
}

function multiTargetPath(grid, start, targets, avoidHazards) {
  if (targets.length === 0) return [start];
  if (targets.length === 1) return aStar(grid, start, targets[0], avoidHazards);

  let path = [start];
  let current = start;
  const remaining = [...targets];
  const cache = new Map();

  while (remaining.length > 0) {
    let nearestDist = Infinity;
    let nearestPath = null;
    let nearestIdx = -1;

    for (let i = 0; i < remaining.length; i++) {
      const cKey = `${current.x},${current.y}->${remaining[i].x},${remaining[i].y}`;
      let seg = cache.get(cKey);
      if (!seg) {
        seg = aStar(grid, current, remaining[i], avoidHazards);
        if (seg) cache.set(cKey, seg);
      }
      if (seg && seg.length < nearestDist) {
        nearestDist = seg.length;
        nearestPath = seg;
        nearestIdx = i;
      }
    }

    if (!nearestPath) break;
    for (let i = 1; i < nearestPath.length; i++) path.push(nearestPath[i]);
    current = remaining[nearestIdx];
    remaining.splice(nearestIdx, 1);
  }

  return path;
}

function simplifyPath(waypoints) {
  if (!waypoints || waypoints.length < 3) return waypoints;
  const result = [waypoints[0]];
  for (let i = 1; i < waypoints.length - 1; i++) {
    const prev = result[result.length - 1];
    const curr = waypoints[i];
    const next = waypoints[i + 1];
    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    if (dx1 !== dx2 || dy1 !== dy2) result.push(curr);
  }
  result.push(waypoints[waypoints.length - 1]);
  if (result.length < 2) return null;
  return result;
}

function planOptimalRoute(grid, start, goal, objects, avoidHazards) {
  let path = null;
  if (avoidHazards && objects.length > 0) {
    path = multiTargetPath(grid, start, objects, true);
    if (path && goal) {
      const toGoal = aStar(grid, path[path.length - 1], goal, true);
      if (toGoal) {
        for (let i = 1; i < toGoal.length; i++) path.push(toGoal[i]);
      }
    }
  }

  if (!path || path.length <= 1) {
    if (objects.length > 0) {
      path = multiTargetPath(grid, start, objects, false);
      if (path && goal) {
        const toGoal = aStar(grid, path[path.length - 1], goal, false);
        if (toGoal) {
          for (let i = 1; i < toGoal.length; i++) path.push(toGoal[i]);
        }
      }
    } else if (goal) {
      path = aStar(grid, start, goal, avoidHazards);
    }
  }

  if (!path || path.length < 2) return null;
  return simplifyPath(path);
}

function waypointsToDirections(waypoints) {
  const dirs = [];
  for (let i = 1; i < waypoints.length; i++) {
    const dx = waypoints[i].x - waypoints[i - 1].x;
    const dy = waypoints[i].y - waypoints[i - 1].y;
    let dir;
    if (dx === 1) dir = 1;
    else if (dx === -1) dir = 3;
    else if (dy === -1) dir = 0;
    else if (dy === 1) dir = 2;
    else dir = 0;
    dirs.push(dir);
  }
  return dirs;
}

function detectMapType(grid, start, goal, objects, hazards) {
  const rows = grid.length;
  const cols = grid[0].length;
  const totalCells = rows * cols;
  let wallCount = 0, openCount = 0;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++)
      if (grid[y][x] === 1) wallCount++;
      else openCount++;
  const wallDensity = wallCount / totalCells;
  const manhattanDist = Math.abs(goal.x - start.x) + Math.abs(goal.y - start.y);
  const appleCount = objects.length;
  const hazardCount = hazards.length;

  let type = 'open';
  if (appleCount >= 3) type = 'harvest';
  else if (hazardCount >= 3) type = 'hazardous';
  else if (wallDensity > 0.45) type = 'maze';
  else if (wallDensity > 0.25 && manhattanDist < 12) type = 'corridor';
  else if (manhattanDist <= 4) type = 'simple';

  return {
    type,
    wallDensity: +wallDensity.toFixed(3),
    openCount,
    manhattanDist,
    appleCount,
    hazardCount,
    avoidHazards: hazardCount > 2 || (hazardCount > 0 && appleCount === 0),
    collectAll: appleCount >= 2,
  };
}
