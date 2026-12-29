(() => {
  "use strict";

  // Direction bitmasks: N=1, E=2, S=4, W=8
  const N = 1, E = 2, S = 4, W = 8;
  const OPPOSITE = { [N]: S, [E]: W, [S]: N, [W]: E };
  const DIRS = [
    { bit: N, dr: -1, dc: 0 },
    { bit: E, dr: 0, dc: 1 },
    { bit: S, dr: 1, dc: 0 },
    { bit: W, dr: 0, dc: -1 },
  ];

  // Tile types:
  // type: 'empty' | 'source' | 'anchor' | 'straight' | 'corner' | 'tee' | 'cross'
  const BASE_MASK = {
    empty: 0,
    straight: N | S,
    corner: N | E,
    tee: N | E | W,
    cross: N | E | S | W,
  };

  function rotateMask(mask, steps) {
    let m = mask;
    const s = ((steps % 4) + 4) % 4;
    for (let i = 0; i < s; i++) {
      let next = 0;
      if (m & N) next |= E;
      if (m & E) next |= S;
      if (m & S) next |= W;
      if (m & W) next |= N;
      m = next;
    }
    return m;
  }

  // Handcrafted solvable substation sectors
  // Each cell: [type, initialRot, fixed?, customMask?, portalId?]
  const LEVELS = [
    {
      name: "Sector I — Tutorial",
      size: 4,
      targetWheelStep: 1,
      tutorialHint: "TUTORIAL: Click the outer Star Wheel ring (or press E) to align with the target marker!",
      grid: [
        [["source", 0, true, E], ["straight", 0], ["corner", 0], ["empty", 0, true]],
        [["empty", 0, true], ["empty", 0, true], ["straight", 1], ["empty", 0, true]],
        [["empty", 0, true], ["corner", 2], ["tee", 1], ["anchor", 0, true, W]],
        [["empty", 0, true], ["anchor", 0, true, N], ["empty", 0, true], ["empty", 0, true]],
      ],
    },
    {
      name: "Sector II — Cryo Bus",
      size: 4,
      grid: [
        [["empty", 0, true], ["anchor", 0, true, S], ["empty", 0, true], ["empty", 0, true]],
        [["source", 0, true, E], ["tee", 0], ["straight", 0], ["corner", 1]],
        [["empty", 0, true], ["straight", 1], ["empty", 0, true], ["straight", 0]],
        [["empty", 0, true], ["corner", 3], ["straight", 1], ["anchor", 0, true, N]],
      ],
    },
    {
      name: "Sector III — Portal Conduit",
      size: 5,
      grid: [
        [["empty", 0, true], ["empty", 0, true], ["anchor", 0, true, S], ["empty", 0, true], ["empty", 0, true]],
        [["empty", 0, true], ["corner", 0], ["tee", 2], ["corner", 1], ["empty", 0, true]],
        [["source", 0, true, E], ["tee", 1], ["portal", 0, true, N | E | S | W, "A"], ["empty", 0, true], ["empty", 0, true]],
        [["empty", 0, true], ["corner", 2], ["empty", 0, true], ["portal", 0, true, N | E | S | W, "A"], ["anchor", 0, true, W]],
        [["empty", 0, true], ["empty", 0, true], ["anchor", 0, true, N], ["empty", 0, true], ["empty", 0, true]],
      ],
    },
    {
      name: "Sector IV — Deep Vault",
      size: 5,
      grid: [
        [["source", 0, true, S], ["empty", 0, true], ["anchor", 0, true, S], ["empty", 0, true], ["anchor", 0, true, S]],
        [["corner", 1], ["straight", 0], ["tee", 0], ["straight", 0], ["corner", 2]],
        [["empty", 0, true], ["empty", 0, true], ["straight", 1], ["empty", 0, true], ["empty", 0, true]],
        [["anchor", 0, true, E], ["straight", 1], ["tee", 2], ["straight", 1], ["corner", 3]],
        [["empty", 0, true], ["empty", 0, true], ["empty", 0, true], ["empty", 0, true], ["anchor", 0, true, N]],
      ],
    },
    {
      name: "Sector V — Dual Rift",
      size: 5,
      grid: [
        [["empty", 0, true], ["anchor", 0, true, S], ["empty", 0, true], ["anchor", 0, true, S], ["empty", 0, true]],
        [["empty", 0, true], ["straight", 1], ["empty", 0, true], ["straight", 1], ["empty", 0, true]],
        [["source", 0, true, E], ["tee", 0], ["portal", 0, true, N | E | S | W, "A"], ["tee", 2], ["anchor", 0, true, W]],
        [["empty", 0, true], ["corner", 2], ["straight", 0], ["portal", 0, true, N | E | S | W, "A"], ["empty", 0, true]],
        [["empty", 0, true], ["empty", 0, true], ["anchor", 0, true, N], ["empty", 0, true], ["empty", 0, true]],
      ],
    },
    {
      name: "Sector VI — Substation Core",
      size: 6,
      grid: [
        [["empty", 0, true], ["empty", 0, true], ["anchor", 0, true, S], ["empty", 0, true], ["anchor", 0, true, S], ["empty", 0, true]],
        [["empty", 0, true], ["corner", 0], ["tee", 1], ["straight", 0], ["tee", 3], ["empty", 0, true]],
        [["source", 0, true, E], ["tee", 2], ["cross", 0], ["corner", 1], ["straight", 1], ["anchor", 0, true, W]],
        [["empty", 0, true], ["straight", 1], ["corner", 2], ["tee", 0], ["corner", 0], ["empty", 0, true]],
        [["empty", 0, true], ["corner", 3], ["straight", 1], ["tee", 2], ["straight", 1], ["anchor", 0, true, W]],
        [["empty", 0, true], ["empty", 0, true], ["empty", 0, true], ["anchor", 0, true, N], ["empty", 0, true], ["empty", 0, true]],
      ],
    },
  ];

  // DOM Elements
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const levelDisplay = document.getElementById("level-display");
  const movesDisplay = document.getElementById("moves-display");
  const poweredDisplay = document.getElementById("powered-display");
  const patternDisplay = document.getElementById("pattern-display");
  const victoryOverlay = document.getElementById("victory-overlay");
  const victoryTitle = document.getElementById("victory-title");
  const victoryStats = document.getElementById("victory-stats");
  const helpOverlay = document.getElementById("help-overlay");
  const mainMenu = document.getElementById("main-menu");
  const levelsOverlay = document.getElementById("levels-overlay");
  const levelsGrid = document.getElementById("levels-grid");

  const btnMenu = document.getElementById("btn-menu");
  const btnMenuStart = document.getElementById("btn-menu-start");
  const btnMenuLevels = document.getElementById("btn-menu-levels");
  const btnMenuInstructions = document.getElementById("btn-menu-instructions");
  const btnCloseLevels = document.getElementById("btn-close-levels");
  const btnPrev = document.getElementById("btn-prev");
  const btnReset = document.getElementById("btn-reset");
  const btnSound = document.getElementById("btn-sound");
  const btnHelp = document.getElementById("btn-help");
  const btnReplay = document.getElementById("btn-replay");
  const btnNext = document.getElementById("btn-next");
  const btnCloseHelp = document.getElementById("btn-close-help");

  // Audio (Web Audio API synth)
  let audioCtx = null;
  let soundEnabled = true;

  function playTone(freq, duration = 0.08, type = "sine", gainVal = 0.08) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {
      // Ignore audio errors if blocked
    }
  }

  function playVictoryChime() {
    if (!soundEnabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => playTone(n, 0.25, "triangle", 0.1), idx * 90);
    });
  }

  // Game State
  let currentLevelIdx = 0;
  let board = [];
  let gridSize = 4;
  let moves = 0;
  let won = false;
  let fogClouds = [];
  let particles = [];
  let hoverCell = null;
  let wheelStars = [];
  let wheelStep = 0;
  let wheelTargetAngle = 0;
  let wheelAnimAngle = 0;
  let skyPortalOpen = 0;

  // Layout metrics
  let boardOriginX = 0;
  let boardOriginY = 0;
  let cellSize = 64;

  function initWheelStars() {
    wheelStars = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      wheelStars.push({
        angle: (i * Math.PI * 2) / count,
        size: i % 3 === 0 ? 3.4 : 2.1,
        phase: i * 0.7,
      });
    }
  }

  function initFog() {
    fogClouds = [];
    const colors = [
      "rgba(58, 134, 255, 0.10)",
      "rgba(157, 78, 221, 0.11)",
      "rgba(0, 245, 212, 0.08)",
    ];
    for (let i = 0; i < 14; i++) {
      fogClouds.push({
        x: Math.random(),
        y: Math.random(),
        r: Math.random() * 0.25 + 0.18,
        vx: (Math.random() - 0.5) * 0.00035,
        vy: (Math.random() - 0.5) * 0.00025,
        color: colors[i % colors.length],
      });
    }
  }

  function loadLevel(idx) {
    currentLevelIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
    const lvl = LEVELS[currentLevelIdx];
    gridSize = lvl.size;
    moves = 0;
    won = false;
    skyPortalOpen = 0;
    wheelStep = 0;
    wheelTargetAngle = 0;
    wheelAnimAngle = 0;
    initWheelStars();
    particles = [];
    victoryOverlay.classList.add("hidden");

    board = lvl.grid.map((row) =>
      row.map((cell) => {
        const [type, rot, fixed = false, customMask = null, portalId = null] = cell;
        const base = customMask !== null ? customMask : BASE_MASK[type] || 0;
        return {
          type,
          rot,
          fixed: fixed || type === "empty" || type === "source" || type === "anchor" || type === "cross" || type === "portal",
          baseMask: base,
          portalId,
          powered: false,
          animRot: rot * (Math.PI / 2),
        };
      })
    );

    evaluatePower();
    updateHUD();
  }

  function getCellMask(cell) {
    return rotateMask(cell.baseMask, cell.rot);
  }

  function evaluatePower() {
    let totalAnchors = 0;
    let poweredAnchors = 0;

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        board[r][c].powered = false;
        if (board[r][c].type === "anchor") totalAnchors++;
      }
    }

    const queue = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (board[r][c].type === "source") {
          board[r][c].powered = true;
          queue.push([r, c]);
        }
      }
    }

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const mask = getCellMask(board[r][c]);

      for (const d of DIRS) {
        if (!(mask & d.bit)) continue;
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) continue;
        const neighbor = board[nr][nc];
        if (neighbor.powered) continue;

        const nMask = getCellMask(neighbor);
        if (nMask & OPPOSITE[d.bit]) {
          neighbor.powered = true;
          queue.push([nr, nc]);
        }
      }

      // Teleport power through matching Energy Portals
      const current = board[r][c];
      if (current.type === "portal" && current.portalId) {
        for (let pr = 0; pr < gridSize; pr++) {
          for (let pc = 0; pc < gridSize; pc++) {
            const target = board[pr][pc];
            if (target.type === "portal" && target.portalId === current.portalId && !target.powered) {
              target.powered = true;
              queue.push([pr, pc]);
            }
          }
        }
      }
    }

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        if (board[r][c].type === "anchor" && board[r][c].powered) {
          poweredAnchors++;
        }
      }
    }

    poweredDisplay.textContent = `${poweredAnchors} / ${totalAnchors}`;

    if (totalAnchors > 0 && poweredAnchors === totalAnchors && isPatternMatched() && !won) {
      won = true;
      spawnVictoryParticles();
      playVictoryChime();
      victoryTitle.textContent = `${LEVELS[currentLevelIdx].name} Energized`;
      victoryStats.textContent = `Completed in ${moves} move${moves === 1 ? "" : "s"}`;
      setTimeout(() => {
        if (won) victoryOverlay.classList.remove("hidden");
      }, 900);
    }
  }

  function isPatternMatched() {
    const target = LEVELS[currentLevelIdx].targetWheelStep ?? 0;
    return wheelStep === target;
  }

  function updateHUD() {
    levelDisplay.textContent = `${currentLevelIdx + 1} / ${LEVELS.length}`;
    movesDisplay.textContent = String(moves);
    const matched = isPatternMatched();
    patternDisplay.textContent = matched ? "Matched ✦" : "Align Wheel";
    patternDisplay.style.color = matched ? "#00f5d4" : "#9d4edd";
  }

  function spawnVictoryParticles() {
    const cx = boardOriginX + (gridSize * cellSize) / 2;
    const cy = boardOriginY + (gridSize * cellSize) / 2;
    for (let i = 0; i < 48; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3.5 + 1.2;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        color: i % 2 === 0 ? "#4deeea" : "#ffd166",
      });
    }
  }

  function rotateCell(r, c, delta) {
    if (won) return;
    const cell = board[r][c];
    if (!cell || cell.fixed) return;

    cell.rot = (cell.rot + delta + 4) % 4;
    moves++;
    playTone(320 + cell.rot * 55, 0.06, "sine", 0.06);
    evaluatePower();
    updateHUD();
  }

  // Canvas Sizing
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const minDim = Math.min(rect.width, rect.height);
    const boardPx = minDim * 0.74;
    cellSize = Math.floor(boardPx / gridSize);
    const totalPx = cellSize * gridSize;
    boardOriginX = (rect.width - totalPx) / 2;
    boardOriginY = (rect.height - totalPx) / 2;
  }

  function getCellAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const c = Math.floor((x - boardOriginX) / cellSize);
    const r = Math.floor((y - boardOriginY) / cellSize);
    if (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
      return { r, c };
    }
    return null;
  }

  // Rendering
  function drawBackground(w, h, time) {
    // Subtle subterranean substation floor grid
    ctx.strokeStyle = "rgba(58, 134, 255, 0.05)";
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Dark substation side walls & recessed panels
    const wallW = Math.max(44, Math.min(110, w * 0.11));
    ctx.fillStyle = "rgba(5, 8, 18, 0.85)";
    ctx.fillRect(0, 0, wallW, h);
    ctx.fillRect(w - wallW, 0, wallW, h);

    ctx.strokeStyle = "rgba(58, 134, 255, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wallW, 0);
    ctx.lineTo(wallW, h);
    ctx.moveTo(w - wallW, 0);
    ctx.lineTo(w - wallW, h);
    ctx.stroke();

    // Wall panel seams
    ctx.strokeStyle = "rgba(123, 44, 191, 0.12)";
    ctx.lineWidth = 1;
    for (let y = 64; y < h; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(wallW, y);
      ctx.moveTo(w - wallW, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Relay machines on left & right substation walls
    const machineCount = Math.max(2, Math.floor(h / 180));
    for (let i = 0; i < machineCount; i++) {
      const my = (h / (machineCount + 1)) * (i + 1) - 34;
      const mw = Math.min(48, wallW * 0.65);
      const mh = 68;

      [10, w - wallW + (wallW - mw - 10)].forEach((mx, sideIdx) => {
        ctx.fillStyle = "#0b1124";
        ctx.strokeStyle = "rgba(58, 134, 255, 0.25)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(mx, my, mw, mh, 5);
        ctx.fill();
        ctx.stroke();

        // Cooling vents
        ctx.fillStyle = "rgba(139, 157, 195, 0.12)";
        for (let v = 0; v < 3; v++) {
          ctx.fillRect(mx + 6, my + 10 + v * 7, mw - 12, 3);
        }

        // Blinking relay status LED
        const blink = Math.sin(time * 0.004 + i * 1.7 + sideIdx) > 0;
        ctx.fillStyle = blink ? "#00f5d4" : "#9d4edd";
        ctx.shadowColor = blink ? "#00f5d4" : "#9d4edd";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(mx + mw / 2, my + mh - 14, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });
    }

    // Background glowing plasma wires running along the substation walls
    const plasmaPulse = 0.45 + 0.25 * Math.sin(time * 0.003);
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = `rgba(0, 245, 212, ${plasmaPulse * 0.45})`;
    ctx.shadowColor = "#3a86ff";
    ctx.shadowBlur = 10;

    [wallW + 10, w - wallW - 10].forEach((wx) => {
      ctx.beginPath();
      ctx.moveTo(wx, 0);
      ctx.lineTo(wx, h);
      ctx.stroke();
    });
    ctx.restore();

    // Interactive Circular Star Wheel around the grid
    const cx = w / 2;
    const cy = h / 2;
    const wheelR = (gridSize * cellSize) * 0.72;
    wheelAnimAngle += (wheelTargetAngle - wheelAnimAngle) * 0.14;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wheelAnimAngle);

    // Outer & inner circular rings
    ctx.strokeStyle = "rgba(0, 245, 212, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(157, 78, 221, 0.24)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR - 14, 0, Math.PI * 2);
    ctx.stroke();

    // Degree ticks
    for (let i = 0; i < 36; i++) {
      const a = (i * Math.PI * 2) / 36;
      const r1 = wheelR - (i % 3 === 0 ? 11 : 5);
      ctx.strokeStyle = i % 3 === 0 ? "rgba(0, 245, 212, 0.5)" : "rgba(58, 134, 255, 0.25)";
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * wheelR, Math.sin(a) * wheelR);
      ctx.stroke();
    }

    // Glowing stars on the wheel
    for (const st of wheelStars) {
      const sx = Math.cos(st.angle) * (wheelR - 7);
      const sy = Math.sin(st.angle) * (wheelR - 7);
      const glow = 0.65 + 0.35 * Math.sin(time * 0.005 + st.phase);
      ctx.fillStyle = `rgba(0, 245, 212, ${glow.toFixed(2)})`;
      ctx.shadowColor = "#00f5d4";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(sx, sy, st.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Target pattern alignment marker on the outer wheel
    const targetStep = LEVELS[currentLevelIdx].targetWheelStep ?? 0;
    const targetAngle = targetStep * (Math.PI / 6);
    const tx = cx + Math.cos(targetAngle) * (wheelR + 12);
    const ty = cy + Math.sin(targetAngle) * (wheelR + 12);
    const matched = isPatternMatched();
    ctx.save();
    ctx.fillStyle = matched ? "#00f5d4" : "#9d4edd";
    ctx.shadowColor = matched ? "#00f5d4" : "#9d4edd";
    ctx.shadowBlur = matched ? 16 : 8;
    ctx.beginPath();
    ctx.arc(tx, ty, matched ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Glowing plasma conduit paths between Star Wheel & Substation Cores/Terminals
    const totalPx = gridSize * cellSize;
    const boardCx = boardOriginX + totalPx / 2;
    const boardCy = boardOriginY + totalPx / 2;
    const patternOk = isPatternMatched();

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const cell = board[r][c];
        if (cell.type !== "source" && cell.type !== "anchor") continue;

        const tx = boardOriginX + (c + 0.5) * cellSize;
        const ty = boardOriginY + (r + 0.5) * cellSize;
        const angle = Math.atan2(ty - boardCy, tx - boardCx);
        const sx = boardCx + Math.cos(angle) * (wheelR - 7);
        const sy = boardCy + Math.sin(angle) * (wheelR - 7);

        const active = cell.powered && patternOk;
        ctx.save();
        ctx.lineWidth = active ? 2.6 : 1.4;
        ctx.strokeStyle = active ? "rgba(0, 245, 212, 0.72)" : "rgba(157, 78, 221, 0.22)";
        if (active) {
          ctx.shadowColor = "#3a86ff";
          ctx.shadowBlur = 12;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -time * 0.04;
        }
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Drifting underground blue/purple/cyan fog
    for (const f of fogClouds) {
      f.x += f.vx;
      f.y += f.vy;
      if (f.x < -0.2) f.x = 1.2;
      if (f.x > 1.2) f.x = -0.2;
      if (f.y < -0.2) f.y = 1.2;
      if (f.y > 1.2) f.y = -0.2;

      const fx = f.x * w;
      const fy = f.y * h;
      const fr = f.r * Math.max(w, h);
      const grad = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
      grad.addColorStop(0, f.color);
      grad.addColorStop(1, "rgba(4, 6, 13, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTile(r, c, time) {
    const cell = board[r][c];
    const x = boardOriginX + c * cellSize;
    const y = boardOriginY + r * cellSize;
    const cx = x + cellSize / 2;
    const cy = y + cellSize / 2;

    // Smooth rotation interpolation
    const targetAngle = cell.rot * (Math.PI / 2);
    let diff = targetAngle - cell.animRot;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    cell.animRot += diff * 0.25;

    // Tile background
    const isHovered = hoverCell && hoverCell.r === r && hoverCell.c === c && !cell.fixed;
    ctx.fillStyle = isHovered ? "rgba(38, 24, 72, 0.85)" : "rgba(10, 15, 31, 0.82)";
    ctx.strokeStyle = isHovered ? "rgba(0, 245, 212, 0.75)" : "rgba(123, 44, 191, 0.32)";
    ctx.lineWidth = 1.2;

    const pad = 3;
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, cellSize - pad * 2, cellSize - pad * 2, 8);
    ctx.fill();
    ctx.stroke();

    if (cell.type === "empty") return;

    // Draw glowing wires
    const armLen = cellSize * 0.48;
    const isPowered = cell.powered;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(cell.animRot);

    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(5, cellSize * 0.14);
    ctx.strokeStyle = isPowered ? "#00f5d4" : "#2b3a55";
    if (isPowered) {
      ctx.shadowColor = "#9d4edd";
      ctx.shadowBlur = 16;
    }

    const mask = cell.baseMask;
    ctx.beginPath();
    if (mask & N) {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -armLen);
    }
    if (mask & E) {
      ctx.moveTo(0, 0);
      ctx.lineTo(armLen, 0);
    }
    if (mask & S) {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, armLen);
    }
    if (mask & W) {
      ctx.moveTo(0, 0);
      ctx.lineTo(-armLen, 0);
    }
    ctx.stroke();

    // Center hub
    ctx.fillStyle = isPowered ? "#b8ffff" : "#8093b8";
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, cellSize * 0.1), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Special nodes: Reactor Core (source), Terminal (anchor), Energy Portal (portal)
    if (cell.type === "source") {
      const pulse = 1 + 0.12 * Math.sin(time * 0.006);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = "#3a86ff";
      ctx.shadowColor = "#00f5d4";
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * 0.22 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e0fbfc";
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (cell.type === "anchor") {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = isPowered ? "#00f5d4" : "#7b2cbf";
      ctx.lineWidth = 3;
      if (isPowered) {
        ctx.shadowColor = "#00f5d4";
        ctx.shadowBlur = 18;
      }
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * 0.22, 0, Math.PI * 2);
      ctx.stroke();

      if (isPowered) {
        ctx.fillStyle = "#00f5d4";
        ctx.beginPath();
        ctx.arc(0, 0, cellSize * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (cell.type === "portal") {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.003);
      ctx.strokeStyle = isPowered ? "#00f5d4" : "#9d4edd";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = isPowered ? "#00f5d4" : "#9d4edd";
      ctx.shadowBlur = isPowered ? 20 : 10;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * 0.26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = isPowered ? "rgba(0, 245, 212, 0.35)" : "rgba(157, 78, 221, 0.28)";
      ctx.beginPath();
      ctx.arc(0, 0, cellSize * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function updateAndDrawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.02;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawSkyPortal(w, time) {
    skyPortalOpen += ((won ? 1 : 0) - skyPortalOpen) * 0.08;
    if (skyPortalOpen < 0.01) return;

    const px = w / 2;
    const py = Math.max(46, boardOriginY * 0.48);
    const maxR = Math.min(44, Math.max(26, boardOriginY * 0.36));
    const r = maxR * skyPortalOpen;

    ctx.save();
    ctx.translate(px, py);

    // Outer cyan/purple aura
    const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.4);
    grad.addColorStop(0, "rgba(0, 245, 212, 0.85)");
    grad.addColorStop(0.5, "rgba(157, 78, 221, 0.45)");
    grad.addColorStop(1, "rgba(58, 134, 255, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Swirling portal rings
    ctx.rotate(time * 0.004);
    ctx.strokeStyle = "#00f5d4";
    ctx.lineWidth = 2.5 * skyPortalOpen;
    ctx.shadowColor = "#00f5d4";
    ctx.shadowBlur = 18;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(-time * 0.007);
    ctx.strokeStyle = "#9d4edd";
    ctx.lineWidth = 2 * skyPortalOpen;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function render(time) {
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);

    drawBackground(rect.width, rect.height, time);
    drawSkyPortal(rect.width, time);

    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        drawTile(r, c, time);
      }
    }

    updateAndDrawParticles();

    const hint = LEVELS[currentLevelIdx].tutorialHint;
    if (hint && !won) {
      ctx.save();
      ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      const tw = ctx.measureText(hint).width + 28;
      const bx = rect.width / 2 - tw / 2;
      const by = rect.height - 40;
      ctx.fillStyle = "rgba(10, 15, 31, 0.88)";
      ctx.strokeStyle = "rgba(0, 245, 212, 0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 28, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#00f5d4";
      ctx.fillText(hint, rect.width / 2, by + 18);
      ctx.restore();
    }

    requestAnimationFrame(render);
  }

  // Event Listeners
  canvas.addEventListener("mousemove", (e) => {
    hoverCell = getCellAt(e.clientX, e.clientY);
  });

  canvas.addEventListener("mouseleave", () => {
    hoverCell = null;
  });

  function rotateStarWheel(dir) {
    // Update Star Wheel step & actual star positions
    const stepAngle = Math.PI / 6;
    wheelStep = (wheelStep + dir + 12) % 12;
    wheelTargetAngle += dir * stepAngle;
    for (const st of wheelStars) {
      st.angle += dir * stepAngle;
    }

    // Rotate actual board data 90° (clockwise for dir > 0, counter-clockwise for dir < 0)
    if (!won) {
      const n = gridSize;
      const nextBoard = Array.from({ length: n }, () => Array(n));
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const cell = board[r][c];
          const nr = dir > 0 ? c : n - 1 - c;
          const nc = dir > 0 ? n - 1 - r : r;
          cell.rot = (cell.rot + (dir > 0 ? 1 : 3)) % 4;
          cell.animRot = cell.rot * (Math.PI / 2);
          nextBoard[nr][nc] = cell;
        }
      }
      board = nextBoard;
      moves++;
      evaluatePower();
      updateHUD();
    }

    playTone(dir > 0 ? 440 : 392, 0.07, "triangle", 0.05);
  }

  canvas.addEventListener("click", (e) => {
    const hit = getCellAt(e.clientX, e.clientY);
    if (hit) {
      rotateCell(hit.r, hit.c, e.shiftKey ? -1 : 1);
      return;
    }
    // Clicking outside the grid on the circular Star Wheel rotates it
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - rect.left - rect.width / 2;
    const dy = e.clientY - rect.top - rect.height / 2;
    const dist = Math.hypot(dx, dy);
    const wheelR = (gridSize * cellSize) * 0.72;
    if (Math.abs(dist - wheelR) < 28) {
      rotateStarWheel(e.shiftKey ? -1 : 1);
    }
  });

  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const hit = getCellAt(e.clientX, e.clientY);
    if (!hit) return;
    rotateCell(hit.r, hit.c, -1);
  });

  btnMenu.addEventListener("click", () => {
    victoryOverlay.classList.add("hidden");
    levelsOverlay.classList.add("hidden");
    helpOverlay.classList.add("hidden");
    mainMenu.classList.remove("hidden");
  });

  btnMenuStart.addEventListener("click", () => {
    mainMenu.classList.add("hidden");
    loadLevel(0);
    resizeCanvas();
  });

  btnMenuLevels.addEventListener("click", () => {
    mainMenu.classList.add("hidden");
    levelsOverlay.classList.remove("hidden");
  });

  btnMenuInstructions.addEventListener("click", () => {
    helpOverlay.classList.remove("hidden");
  });

  btnCloseLevels.addEventListener("click", () => {
    levelsOverlay.classList.add("hidden");
    mainMenu.classList.remove("hidden");
  });

  function buildLevelsGrid() {
    levelsGrid.innerHTML = "";
    LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement("button");
      btn.className = "level-btn";
      btn.innerHTML = `<span class="level-btn-num">Sector ${idx + 1} · ${lvl.size}×${lvl.size}</span><span class="level-btn-name">${lvl.name}</span>`;
      btn.addEventListener("click", () => {
        levelsOverlay.classList.add("hidden");
        mainMenu.classList.add("hidden");
        loadLevel(idx);
        resizeCanvas();
      });
      levelsGrid.appendChild(btn);
    });
  }

  btnPrev.addEventListener("click", () => {
    loadLevel(currentLevelIdx - 1);
    resizeCanvas();
  });

  btnReset.addEventListener("click", () => {
    loadLevel(currentLevelIdx);
  });

  btnSound.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    btnSound.textContent = `Sound: ${soundEnabled ? "On" : "Off"}`;
  });

  btnHelp.addEventListener("click", () => {
    helpOverlay.classList.remove("hidden");
  });

  btnCloseHelp.addEventListener("click", () => {
    helpOverlay.classList.add("hidden");
  });

  btnReplay.addEventListener("click", () => {
    loadLevel(currentLevelIdx);
  });

  btnNext.addEventListener("click", () => {
    loadLevel(currentLevelIdx + 1);
    resizeCanvas();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") {
      loadLevel(currentLevelIdx);
    } else if (e.key === "m" || e.key === "M") {
      soundEnabled = !soundEnabled;
      btnSound.textContent = `Sound: ${soundEnabled ? "On" : "Off"}`;
    } else if (e.key === "q" || e.key === "Q") {
      rotateStarWheel(-1);
    } else if (e.key === "e" || e.key === "E") {
      rotateStarWheel(1);
    } else if (e.key === "Escape") {
      helpOverlay.classList.add("hidden");
    }
  });

  window.addEventListener("resize", resizeCanvas);

  // Boot
  initWheelStars();
  initFog();
  buildLevelsGrid();
  loadLevel(0);
  resizeCanvas();
  requestAnimationFrame(render);
})();
