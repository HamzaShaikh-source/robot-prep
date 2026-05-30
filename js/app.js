let simulator, renderer, editor;
let currentMapId = 1;
let currentApiMode = 'simple';
let allMaps = [...MAPS];
let running = false;
let stepInterval = null;
window.__rp = {};

const STORAGE_KEY = 'robot-prep-code';

function init() {
  simulator = new RobotSimulator();
  renderer = new MapRenderer('mapCanvas');

  const textarea = document.getElementById('codeEditor');
  if (typeof CodeMirror !== 'undefined') {
    editor = CodeMirror.fromTextArea(textarea, {
      mode: 'javascript',
      lineNumbers: true,
      indentUnit: 2,
      tabSize: 2,
      indentWithTabs: false,
      matchBrackets: true,
      autoCloseBrackets: true,
      theme: 'material-darker',
      viewportMargin: Infinity,
      lineWrapping: true,
      extraKeys: {
        'Ctrl-Enter': () => runCode(),
        'Cmd-Enter': () => runCode(),
      },
    });
    editor.setSize(null, '100%');
  } else {
    editor = textarea;
  }

  populateMapSelect();
  populateApiSelect();
  populateMapGrid();

  document.getElementById('mapSelect').addEventListener('change', (e) => {
    currentMapId = parseInt(e.target.value);
    loadMap(currentMapId);
    setTimeout(() => smartPathPlanner(), 200);
  });

  document.getElementById('apiSelect').addEventListener('change', (e) => {
    currentApiMode = e.target.value;
    simulator.apiMode = currentApiMode;
  });

  document.getElementById('runBtn').addEventListener('click', runCode);
  document.getElementById('stepBtn').addEventListener('click', stepOnce);
  document.getElementById('resetBtn').addEventListener('click', resetSim);

  document.getElementById('browseMapsBtn').addEventListener('click', () => {
    document.getElementById('mapModal').classList.add('open');
    populateMapGrid();
  });

  document.getElementById('closeModalBtn').addEventListener('click', () => {
    document.getElementById('mapModal').classList.remove('open');
  });

  document.getElementById('randomMapBtn').addEventListener('click', () => {
    const complexity = Math.floor(Math.random() * 10) + 1;
    const newMap = generateRandomMap(complexity);
    newMap.id = -(Date.now() % 10000);
    allMaps.push(newMap);
    populateMapGrid();
    const sel = document.getElementById('mapSelect');
    const opt = document.createElement('option');
    opt.value = newMap.id;
    opt.textContent = `🎲 ${newMap.name}`;
    sel.appendChild(opt);
    sel.value = newMap.id;
    currentMapId = newMap.id;
    loadMap(newMap.id);
    log(`Generated random map (Lv.${complexity})`);
    setTimeout(() => smartPathPlanner(), 200);
  });

  document.getElementById('clearLogBtn').addEventListener('click', () => {
    document.getElementById('logOutput').innerHTML = '';
  });

  document.getElementById('smartPathBtn').addEventListener('click', smartPathPlanner);
  document.getElementById('autoOptBtn').addEventListener('click', autoOptimize);

  document.querySelectorAll('.bottom-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.bottom-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.bottom-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById(`panel-${tab.dataset.tab}`).classList.add('active');
      if (tab.dataset.tab === 'leaderboard') renderLeaderboard();
    });
  });

  let speedRestartTimer = null;
  document.getElementById('speedSlider').addEventListener('input', (e) => {
    simulator.tickDelay = parseInt(e.target.value);
    if (running) {
      clearTimeout(speedRestartTimer);
      speedRestartTimer = setTimeout(() => {
        stopRun();
        runCode();
      }, 400);
    }
  });

  document.getElementById('mapModal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('mapModal'))
      document.getElementById('mapModal').classList.remove('open');
  });

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    if (editor && editor.setValue) editor.setValue(saved);
    else document.getElementById('codeEditor').value = saved;
  }

  let saveTimer = null;
  function saveCode() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const code = getCode();
      if (code) localStorage.setItem(STORAGE_KEY, code);
    }, 500);
  }
  if (editor && editor.on) editor.on('change', saveCode);
  else document.getElementById('codeEditor').addEventListener('input', saveCode);

  loadMap(1);
  setTimeout(() => smartPathPlanner(), 200);

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && e.shiftKey) { e.preventDefault(); stepOnce(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runCode(); }
    if (e.key === 'r' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); resetSim(); }
  });

  function renderLoop() {
    renderer.render(simulator);
    updateHeaderStats();
    updateStats();
    requestAnimationFrame(renderLoop);
  }
  renderLoop();

  log('🚀 Robot Simulator Pro loaded.');
}

function getCode() {
  if (editor && editor.getValue) return editor.getValue();
  return document.getElementById('codeEditor').value;
}

function setCode(code) {
  if (editor && editor.setValue) editor.setValue(code);
  else document.getElementById('codeEditor').value = code;
}

function loadMap(id) {
  let mapData = allMaps.find(m => m.id === id);
  if (!mapData) {
    mapData = generateRandomMap(5);
    mapData.id = id;
    allMaps.push(mapData);
  }
  clearTimeout(window.__rp.autoRunTimer);
  simulator.stop();
  simulator.loadMap(mapData);
  simulator.apiMode = currentApiMode;
  simulator.tickDelay = parseInt(document.getElementById('speedSlider').value) || 300;
  resetPathPlannerState();
  document.getElementById('mapSelect').value = id;
  document.getElementById('mapModal').classList.remove('open');

  delete simulator.listeners.log;
  delete simulator.listeners.done;
  simulator.on('log', (msg) => log(msg));
  simulator.on('done', () => {
    log(`✓ Goal reached! Score: ${simulator.score} | Steps: ${simulator.steps}`);
    updateHeaderStats();
    updateStats();
    if (simulator.score > 0) {
      const isBest = saveLeaderboardEntry(simulator.mapData.id, simulator.mapData.name, simulator.score, simulator.steps);
      if (isBest) log(`🏆 New best score for "${simulator.mapData.name}"!`);
    }
  });

  log(`Loaded: ${mapData.name} (Lv.${mapData.complexity}/10)`);
  if (mapData.desc) log(`  ${mapData.desc}`);
  updateHeaderStats();
  updateStats();
}

function runCode() {
  if (!getCode().trim()) { log('Write some code first!'); return; }
  stopRun();
  resetSim();
  if (!simulator.compileUserCode(getCode())) return;
  running = true;
  const delay = simulator.tickDelay || 300;
  log('▶ Running...');
  stepInterval = setInterval(() => {
    if (!running || simulator.done) { stopRun(); return; }
    simulator.running = true;
    simulator.stepOnce(currentApiMode);
    if (!simulator.running) stopRun();
  }, delay);
}

function stopRun() {
  running = false;
  if (stepInterval) { clearInterval(stepInterval); stepInterval = null; }
  simulator.stop();
}

function stepOnce() {
  if (simulator.done) { log('Already at goal. Reset to try again.'); return; }
  stopRun();
  if (!simulator.compileUserCode(getCode())) return;
  simulator.running = true;
  simulator.stepOnce(currentApiMode);
  simulator.running = false;
  if (simulator.done) log(`✓ Goal reached! Score: ${simulator.score} | Steps: ${simulator.steps}`);
  updateHeaderStats();
  updateStats();
}

function resetSim() {
  stopRun();
  simulator.loadMap(simulator.mapData);
  simulator.apiMode = currentApiMode;
  resetPathPlannerState();
  updateHeaderStats();
  updateStats();
  log('↺ Reset.');
}

function updateHeaderStats() {
  document.getElementById('hdrScore').textContent = simulator.score;
  document.getElementById('hdrSteps').textContent = simulator.steps;
  const dot = document.getElementById('statusDot');
  const status = document.getElementById('hdrStatus');
  dot.className = 'status-dot ';
  if (simulator.done) { dot.classList.add('status-done'); status.textContent = '✓ Complete'; }
  else if (running) { dot.classList.add('status-running'); status.textContent = 'Running...'; }
  else { dot.classList.add('status-ready'); status.textContent = 'Ready'; }
  const eff = document.getElementById('hdrEfficiency');
  if (simulator.steps > 0 && simulator.score >= 0)
    eff.textContent = `${Math.round((simulator.score / simulator.steps) * 100)}%`;
  else if (simulator.done) eff.textContent = '0%';
  else eff.textContent = '—';
}

function updateStats() {
  const a = simulator.analyzeMap();
  const collected = a.objects.filter(o => simulator.collected.includes(`${o.x},${o.y}`)).length;
  document.getElementById('statCollected').textContent = `${collected}/${a.objects.length}`;
  document.getElementById('statHazards').textContent = simulator.hazardsHit || 0;
  if (simulator.done && simulator.steps > 0) {
    const optimal = (typeof window.__rp.optimalSteps !== 'undefined' && window.__rp.optimalSteps > 0) ? window.__rp.optimalSteps : 1;
    const eff = Math.min(100, Math.round((optimal / simulator.steps) * 100));
    document.getElementById('statEfficiency').textContent = `${eff}%`;
    document.getElementById('statPathLen').textContent = `${simulator.steps} (opt: ${optimal})`;
  } else {
    document.getElementById('statEfficiency').textContent = running ? '...' : '—';
    document.getElementById('statPathLen').textContent = running ? '...' : '—';
  }
}

function log(msg) {
  const el = document.getElementById('logOutput');
  const div = document.createElement('div');
  div.textContent = `> ${msg}`;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
}

function populateMapSelect() {
  const sel = document.getElementById('mapSelect');
  sel.innerHTML = '';
  allMaps.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `Lv.${m.complexity} — ${m.name}`;
    sel.appendChild(opt);
  });
}

function populateApiSelect() {
  const sel = document.getElementById('apiSelect');
  [
    { id: 'simple', label: 'Simple Grid API' },
    { id: 'sensor', label: 'Sensor API' },
    { id: 'position', label: 'Position API' },
    { id: 'continuous', label: 'Continuous API' },
  ].forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.label;
    sel.appendChild(opt);
  });
}

function populateMapGrid() {
  const grid = document.getElementById('mapGrid');
  grid.innerHTML = '';
  allMaps.forEach(m => {
    const card = document.createElement('div');
    card.className = 'map-card' + (m.id === currentMapId ? ' active' : '');
    const diffClass = m.complexity <= 3 ? 'easy' : (m.complexity <= 6 ? 'medium' : 'hard');
    const preview = document.createElement('canvas');
    preview.className = 'map-preview';
    preview.width = 130;
    preview.height = 50;
    const pctx = preview.getContext('2d');
    drawMiniMap(pctx, m.grid, 130, 50);
    card.innerHTML = `
      <div class="map-name">${m.name}</div>
      <div class="map-meta">
        <span class="difficulty-badge ${diffClass}">Lv.${m.complexity}</span>
        <span>${m.grid[0].length}×${m.grid.length}</span>
      </div>
    `;
    card.prepend(preview);
    card.addEventListener('click', () => {
      const sel = document.getElementById('mapSelect');
      if (![...sel.options].some(o => parseInt(o.value) === m.id)) {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = `Lv.${m.complexity} — ${m.name}`;
        sel.appendChild(opt);
      }
      sel.value = m.id;
      currentMapId = m.id;
      loadMap(m.id);
    });
    grid.appendChild(card);
  });
}

function drawMiniMap(ctx, grid, w, h) {
  const rows = grid.length, cols = grid[0].length;
  const cw = w / cols, ch = h / rows;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const v = grid[y][x];
      if (v === 1) ctx.fillStyle = '#1c2333';
      else if (v === 2) ctx.fillStyle = '#1a3a2a';
      else if (v === 3) ctx.fillStyle = '#2a1a3a';
      else if (v === 4) ctx.fillStyle = '#1a3a5a';
      else if (v === 5) ctx.fillStyle = '#3a1a1a';
      else ctx.fillStyle = (x + y) % 2 === 0 ? '#0d1117' : '#0f1520';
      ctx.fillRect(x * cw, y * ch, Math.ceil(cw), Math.ceil(ch));
    }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] === 4) {
        ctx.fillStyle = '#58a6ff';
        ctx.beginPath();
        ctx.arc(x * cw + cw/2, y * ch + ch/2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (grid[y][x] === 2) {
        ctx.fillStyle = '#3fb950';
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏁', x * cw + cw/2, y * ch + ch/2);
      }
    }
}

const LB_KEY = 'robot-prep-leaderboard';

function getLeaderboard() {
  try { return JSON.parse(localStorage.getItem(LB_KEY)) || {}; } catch { return {}; }
}

function saveLeaderboardEntry(mapId, mapName, score, steps) {
  const lb = getLeaderboard();
  const key = `${mapId}`;
  const prev = lb[key];
  if (!prev || score > prev.score || (score === prev.score && steps < prev.steps)) {
    lb[key] = { mapId, mapName, score, steps, date: Date.now() };
    localStorage.setItem(LB_KEY, JSON.stringify(lb));
    return true;
  }
  return false;
}

function renderLeaderboard() {
  const lb = getLeaderboard();
  const el = document.getElementById('lbContent');
  const entries = Object.values(lb).sort((a, b) => b.score - a.score || a.steps - b.steps);
  if (entries.length === 0) {
    el.innerHTML = '<div class="lb-row"><span class="lb-empty">No scores yet.</span></div>';
    return;
  }
  el.innerHTML = entries.map(e =>
    `<div class="lb-row">
      <span class="lb-map">${e.mapName}</span>
      <span class="lb-score">${e.score} pts</span>
      <span class="lb-steps">${e.steps} steps</span>
    </div>`
  ).join('');
}

function smartPathPlanner() {
  if (!simulator || !simulator.mapData) { log('Load a map first!'); return; }

  const analysis = simulator.analyzeMap();
  if (!analysis.goal) { log('No goal found on this map!'); return; }

  const btn = document.getElementById('smartPathBtn');
  btn.disabled = true; btn.textContent = '⏳ Planning...';
  resetPathPlannerState();

  setTimeout(() => {
    try {
      const grid = simulator.mapData.grid;
      const start = analysis.start;
      const goal = analysis.goal;
      const objects = analysis.objects;
      const hazards = analysis.hazards;

      const mapInfo = detectMapType(grid, start, goal, objects, hazards);
      log(`🌐 Map: ${mapInfo.type} | Walls:${(mapInfo.wallDensity*100).toFixed(0)}% Apples:${mapInfo.appleCount} Hazards:${mapInfo.hazardCount}`);

      const waypoints = planOptimalRoute(grid, start, goal, objects, mapInfo.avoidHazards);

      if (!waypoints || waypoints.length < 2) {
        log('❌ A* failed. Trying wall follower...');
        setCode(wallFollowerFallback());
        btn.disabled = false; btn.innerHTML = '🧠 Smart Path';
        return;
      }

      // Store optimal steps for efficiency calculation
      const shortestToGoal = aStar(grid, start, goal, false);
      window.__rp.optimalSteps = shortestToGoal ? shortestToGoal.length - 1 : waypoints.length - 1;

      log(`✅ Path: ${waypoints.length - 1} moves`);
      if (objects.length > 0) {
        const collectedInPath = objects.filter(o =>
          waypoints.some(w => w.x === o.x && w.y === o.y)
        ).length;
        log(`🍎 Collects ${collectedInPath}/${objects.length} apples`);
      }

      window.__rp.wp = waypoints.map(p => [p.x, p.y]);

      const code = generatePathCode(waypoints, currentApiMode);
      setCode(code);

      log(`🗺️ ${waypoints.length} waypoints loaded`);
      log(`📝 Auto-running in 500ms...`);
      clearTimeout(window.__rp.autoRunTimer);
      window.__rp.autoRunTimer = setTimeout(() => runCode(), 500);
    } catch (e) {
      log(`❌ Planning error: ${e.message}`);
      console.error(e);
    }

    btn.disabled = false; btn.innerHTML = '🧠 Smart Path';
  }, 50);
}

async function autoOptimize() {
  if (!simulator || !simulator.mapData) { log('Load a map first!'); return; }

  const btn = document.getElementById('autoOptBtn');
  btn.disabled = true; btn.textContent = '⏳ Optimizing...';
  log('🔄 Auto Optimizer started...');

  const analysis = simulator.analyzeMap();
  if (!analysis.goal) { log('No goal on this map!'); btn.disabled = false; btn.innerHTML = '🔄 Auto Optimize'; return; }

  const strategies = [
    { name: 'A* (avoid hazards)', avoidHazards: true },
    { name: 'A* (ignore hazards)', avoidHazards: false },
    { name: 'Wall Follower', avoidHazards: null },
    { name: 'A* + collect all', avoidHazards: false, collectAll: true },
  ];

  let bestScore = -Infinity, bestSteps = Infinity, bestCode = null, bestName = '';

  for (const strat of strategies) {
    log(`  Trying: ${strat.name}...`);
    window.__rp = {};
    const testSim = new RobotSimulator();
    testSim.loadMap(JSON.parse(JSON.stringify(simulator.mapData)));
    const testAnalysis = testSim.analyzeMap();

    let code;
    if (strat.avoidHazards === null) {
      code = `if(robot.canMoveForward()){robot.moveForward();}else{robot.turnLeft();}`;
    } else {
      const path = planOptimalRoute(testSim.mapData.grid, testAnalysis.start, analysis.goal,
        strat.collectAll ? analysis.objects : [], strat.avoidHazards);
      if (!path || path.length < 2) { log(`    ⚠ No path`); continue; }
      code = generatePathCode(path, currentApiMode);
    }

    testSim.compileUserCode(code);
    testSim.running = true;
    let safety = 0;
    while (!testSim.done && safety < 2000) {
      testSim.stepOnce(currentApiMode);
      safety++;
      if (safety % 50 === 0) await new Promise(r => setTimeout(r, 0));
    }

    log(`    → Score:${testSim.score} Steps:${testSim.steps} Collected:${testSim.collected.length}/${analysis.objects.length}`);
    if (testSim.score > bestScore || (testSim.score === bestScore && testSim.steps < bestSteps)) {
      bestScore = testSim.score; bestSteps = testSim.steps; bestCode = code; bestName = strat.name;
    }
    await new Promise(r => setTimeout(r, 10));
  }

  if (bestCode) {
    setCode(bestCode);
    log(`🏆 Best: "${bestName}" — Score:${bestScore} Steps:${bestSteps}`);
    const freshSim = new RobotSimulator();
    freshSim.loadMap(JSON.parse(JSON.stringify(simulator.mapData)));
    const freshAnalysis = freshSim.analyzeMap();
    const optPath = aStar(simulator.mapData.grid, freshAnalysis.start, analysis.goal, false);
    window.__rp.optimalSteps = optPath ? optPath.length - 1 : 1;
    setTimeout(() => runCode(), 100);
  } else {
    log('❌ No working strategy found.');
    setCode(`if(robot.canMoveForward()){robot.moveForward();}else{robot.turnLeft();}`);
  }

  btn.disabled = false; btn.innerHTML = '🔄 Auto Optimize';
}

window.onload = init;
