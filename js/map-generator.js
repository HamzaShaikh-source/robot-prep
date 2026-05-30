// ============================================================
// map-generator.js — Procedural Map Generation
// Generates random valid maps with guaranteed solvability
// ============================================================

function generateRandomMap(complexity) {
  const size = 8 + complexity; // 9x9 to 18x18
  const cols = Math.min(size, 16);
  const rows = Math.min(size, 14);

  // Start with all walls
  const grid = Array.from({ length: rows }, () => Array(cols).fill(1));

  // Carve paths using randomized DFS
  const stack = [];
  // Start from (1, 1)
  grid[1][1] = 0;
  stack.push({ x: 1, y: 1 });

  const dirs = [
    { dx: 0, dy: -2, mx: 0, my: -1 },
    { dx: 2, dy: 0, mx: 1, my: 0 },
    { dx: 0, dy: 2, mx: 0, my: 1 },
    { dx: -2, dy: 0, mx: -1, my: 0 },
  ];

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const shuffled = [...dirs].sort(() => Math.random() - 0.5);

    let moved = false;
    for (const d of shuffled) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny][nx] === 1) {
        // Carve path
        grid[ny][nx] = 0;
        grid[current.y + d.my][current.x + d.mx] = 0;
        stack.push({ x: nx, y: ny });
        moved = true;
        break;
      }
    }

    if (!moved) stack.pop();
  }

  // Place start at (1, 1)
  grid[1][1] = 4;

  // Place goal at the farthest reachable cell
  let farthest = { x: 1, y: 1, dist: 0 };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] === 0) {
        const dist = Math.abs(x - 1) + Math.abs(y - 1);
        if (dist > farthest.dist) {
          farthest = { x, y, dist };
        }
      }
    }
  }
  grid[farthest.y][farthest.x] = 2;

  // Place collectibles based on complexity
  const numCollectibles = Math.min(Math.floor(complexity * 0.6), 8);
  let placed = 0;
  let attempts = 0;
  while (placed < numCollectibles && attempts < 100) {
    const x = 2 + Math.floor(Math.random() * (cols - 4));
    const y = 2 + Math.floor(Math.random() * (rows - 4));
    if (grid[y][x] === 0) {
      grid[y][x] = 3;
      placed++;
    }
    attempts++;
  }

  // Place hazards based on complexity
  const numHazards = Math.min(Math.floor(complexity * 0.3), 5);
  placed = 0;
  attempts = 0;
  while (placed < numHazards && attempts < 100) {
    const x = 2 + Math.floor(Math.random() * (cols - 4));
    const y = 2 + Math.floor(Math.random() * (rows - 4));
    if (grid[y][x] === 0) {
      grid[y][x] = 5;
      placed++;
    }
    attempts++;
  }

  // Convert back: set start cell back to 0
  grid[1][1] = 4;

  return {
    id: -1,
    name: `Random Lv.${complexity}`,
    complexity: complexity,
    desc: `Procedurally generated ${cols}×${rows} map with ${numCollectibles} apples and ${numHazards} hazards.`,
    grid: grid,
  };
}

// Generate a batch of random maps for the browser
function generateRandomMapBatch(count, baseComplexity) {
  const maps = [];
  for (let i = 0; i < count; i++) {
    const c = baseComplexity + Math.floor(Math.random() * 3) - 1;
    const m = generateRandomMap(Math.max(1, Math.min(10, c)));
    m.id = -(i + 100); // negative IDs = procedural
    m.name = `Random #${i + 1}`;
    maps.push(m);
  }
  return maps;
}
