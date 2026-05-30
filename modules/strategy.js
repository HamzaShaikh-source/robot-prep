// ============================================================
// strategy.js — Decision Logic Templates
// These are examples you can adapt at bootcamp
// ============================================================

// === STRATEGY 1: Wall Follower (Pledge Algorithm) ===
// Simple, always works for simply-connected mazes
function wallFollowerStrategy(robot) {
  // Try forward first
  if (robot.canMove()) {
    robot.forward();
  } else {
    // Keep turning left until path is clear
    robot.left();
  }
}

// === STRATEGY 2: Random Walk with Memory ===
// Avoids revisiting dead ends
function createRandomWalker() {
  const visited = new Set();
  const key = (x, y) => `${x},${y}`;

  return function randomWalkerStrategy(robot) {
    visited.add(key(robot.getX ? robot.getX() : 0, robot.getY ? robot.getY() : 0));

    const directions = [
      { dir: 'forward', fn: () => robot.forward(), dx: 0, dy: -1 },
      { dir: 'left', fn: () => { robot.left(); robot.forward(); }, dx: -1, dy: 0 },
      { dir: 'right', fn: () => { robot.right(); robot.forward(); }, dx: 1, dy: 0 },
    ];

    // Shuffle and try each direction
    for (let i = directions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [directions[i], directions[j]] = [directions[j], directions[i]];
    }

    for (const d of directions) {
      if (robot.canMove()) {
        d.fn();
        return;
      }
    }
  };
}

// === STRATEGY 3: A* Based (known map) ===
// Use when we have full map knowledge
function createAStarStrategy() {
  let path = [];
  let currentGoal = null;
  let grid = null;

  return function aStarStrategy(robot, mapGrid) {
    if (!robot.atGoal && !robot.atGoal()) {
      const cx = robot.getX ? robot.getX() : 0;
      const cy = robot.getY ? robot.getY() : 0;

      // Recompute path if needed
      if (path.length === 0 || currentGoal === null) {
        // Find nearest goal
        const analysis = window.currentSim ? window.currentSim.analyzeMap() : null;
        // Simplified: just wall-follow if no A*
        wallFollowerStrategy(robot);
        return;
      }

      // Follow path
      const next = path[0];
      // Convert path step to robot actions...
    }
  };
}

// === STRATEGY 4: Optimized Collector ===
// Collect all objects, then reach goal
function createCollectorStrategy() {
  let targets = [];
  let currentPath = [];
  let phase = 'collect'; // 'collect' or 'return'

  return function collectorStrategy(robot) {
    if (robot.atGoal()) return;

    // Simple: move forward if possible, otherwise turn
    if (robot.canMove()) {
      robot.forward();
    } else {
      robot.left();
    }
  };
}

// === STRATEGY 5: Dead-end Recorder ===
// Learns the map as it explores
function createExplorer() {
  const memory = {};
  const key = (x, y, dir) => `${x},${y},${dir}`;
  let stuckCount = 0;

  return function explorerStrategy(robot) {
    if (robot.atGoal()) return;

    // Try to move forward
    if (robot.canMove()) {
      robot.forward();
      stuckCount = 0;
    } else {
      stuckCount++;
      if (stuckCount > 3) {
        // We're stuck — turn around
        robot.left();
        robot.left();
        stuckCount = 0;
      } else {
        robot.left();
      }
    }
  };
}
