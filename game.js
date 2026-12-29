(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const statusText = document.getElementById("statusText");
  const scoreText = document.getElementById("scoreText");
  const fpsText = document.getElementById("fpsText");
  const toggleBtn = document.getElementById("toggleBtn");
  const restartBtn = document.getElementById("restartBtn");
  const strobeRateInput = document.getElementById("strobeRate");
  const strobeValue = document.getElementById("strobeValue");

  const keys = new Set();

  const state = {
    running: true,
    score: 0,
    angle: 0,
    shuttlePhase: 0,
    strobeHz: Number(strobeRateInput.value),
    strobeTimer: 0,
    flashAlpha: 0,
    beamTimer: 0,
    selectedNode: 0, // 0 = Node A (left), 1 = Node B (right)
    player: { x: 0.5, y: 0.65, speed: 0.45 }, // normalized 0..1
    aim: { x: 0.5, y: 0.47 }, // normalized 0..1
    gears: [
      { x: 0.44, y: 0.34, rScale: 0.08, teeth: 10, angle: 0, speed: 2.2, freezeTimer: 0, safeLocked: false, color: "#b58938" },
      { x: 0.56, y: 0.44, rScale: 0.064, teeth: 8, angle: 0, speed: -2.8, freezeTimer: 0, safeLocked: false, color: "#8f6a28" },
    ],
    lastTime: performance.now(),
    fpsFrames: 0,
    fpsTimer: 0,
  };

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function togglePause() {
    state.running = !state.running;
    toggleBtn.textContent = state.running ? "Pause" : "Resume";
    statusText.textContent = state.running ? `Node ${state.selectedNode === 0 ? "A" : "B"}` : "Paused";
  }

  function isGapAligned(angle) {
    // Normalize angle to [0, 2*PI) and check if safe gap (at -PI/2) is near top boarding zone
    const norm = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return norm < 0.45 || norm > Math.PI * 2 - 0.45;
  }

  function triggerShutterFlash() {
    if (!state.running) return;
    state.flashAlpha = 1;
    state.beamTimer = 0.22;
    state.strobeTimer = 0;

    // Check if aim is directed at either rotating gear
    for (const gear of state.gears) {
      const dist = Math.hypot(state.aim.x - gear.x, state.aim.y - gear.y);
      if (dist <= 0.14) {
        gear.freezeTimer = 2.5;
        gear.safeLocked = isGapAligned(gear.angle);
        if (gear.safeLocked) {
          state.score += 100;
          scoreText.textContent = `Score: ${state.score}`;
          statusText.textContent = "Safe Gap Locked!";
        } else {
          statusText.textContent = "Gear Frozen";
        }
      }
    }
  }

  function selectNode(index) {
    state.selectedNode = index;
    if (state.running) {
      statusText.textContent = `Node ${index === 0 ? "A" : "B"}`;
    }
  }

  function restartGame() {
    state.running = true;
    state.score = 0;
    state.angle = 0;
    state.shuttlePhase = 0;
    state.strobeTimer = 0;
    state.flashAlpha = 0;
    state.beamTimer = 0;
    state.selectedNode = 0;
    state.player.x = 0.5;
    state.player.y = 0.65;
    for (const gear of state.gears) {
      gear.angle = 0;
      gear.freezeTimer = 0;
      gear.safeLocked = false;
    }
    toggleBtn.textContent = "Pause";
    scoreText.textContent = "Score: 0";
    statusText.textContent = "Node A";
  }

  function update(dt) {
    if (!state.running) return;

    // Player movement (WASD / Arrow keys)
    let dx = 0;
    let dy = 0;
    if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      state.player.x = Math.min(0.95, Math.max(0.05, state.player.x + (dx / len) * state.player.speed * dt));
      state.player.y = Math.min(0.88, Math.max(0.12, state.player.y + (dy / len) * state.player.speed * dt));
    }

    state.angle += dt * 2.4;
    state.shuttlePhase += dt * 2.8;
    state.strobeTimer += dt;
    state.beamTimer = Math.max(0, state.beamTimer - dt);

    for (const gear of state.gears) {
      if (gear.freezeTimer > 0) {
        gear.freezeTimer = Math.max(0, gear.freezeTimer - dt);
        if (gear.freezeTimer === 0) {
          gear.safeLocked = false;
        }
      } else {
        gear.angle += dt * gear.speed;
      }
    }

    const interval = 1 / Math.max(1, state.strobeHz);
    if (state.strobeTimer >= interval) {
      state.strobeTimer -= interval;
      state.flashAlpha = 1;
    } else {
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 8);
    }
  }

  function drawLoftBackground(w, h) {
    const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
    wallGrad.addColorStop(0, "#121015");
    wallGrad.addColorStop(0.7, "#1c171a");
    wallGrad.addColorStop(1, "#261b14");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Loft rafters
    ctx.strokeStyle = "#2e2017";
    ctx.lineWidth = Math.max(4, h * 0.014);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.16);
    ctx.lineTo(w * 0.5, h * 0.03);
    ctx.lineTo(w, h * 0.16);
    ctx.stroke();

    // Wooden floor
    const floorY = h * 0.84;
    ctx.fillStyle = "#2b1d14";
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = "#3d291c";
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 4; i++) {
      const y = floorY + ((h - floorY) * i) / 5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  function drawGear(cx, cy, radius, gear) {
    // Top boarding target marker
    ctx.beginPath();
    ctx.arc(cx, cy - radius - 6, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#4ade80";
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(gear.angle);

    const isFrozen = gear.freezeTimer > 0;
    ctx.fillStyle = isFrozen ? (gear.safeLocked ? "#22c55e" : "#eab308") : gear.color;
    ctx.strokeStyle = isFrozen ? "#ffffff" : "#1a120b";
    ctx.lineWidth = isFrozen ? 2.5 : 2;

    ctx.beginPath();
    for (let i = 0; i < gear.teeth * 2; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.82;
      const a = (i / (gear.teeth * 2)) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Safe boarding gap arc at top (-PI/2)
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.65, -Math.PI / 2 - 0.35, -Math.PI / 2 + 0.35);
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = "#141013";
    ctx.fill();
    ctx.restore();
  }

  function drawWoodenLoom(x, y, w, h, warpCount) {
    // Frame posts and beams
    ctx.fillStyle = "#5c3a21";
    ctx.strokeStyle = "#2e1b0e";
    ctx.lineWidth = 2;

    const postW = Math.max(8, w * 0.08);
    ctx.fillRect(x, y, postW, h);
    ctx.fillRect(x + w - postW, y, postW, h);
    ctx.fillRect(x - postW * 0.3, y, w + postW * 0.6, postW * 1.1);
    ctx.fillRect(x - postW * 0.3, y + h - postW * 1.1, w + postW * 0.6, postW * 1.1);

    // Vertical warp threads
    ctx.strokeStyle = "rgba(235, 220, 195, 0.55)";
    ctx.lineWidth = 1.2;
    const innerX = x + postW * 1.4;
    const innerW = w - postW * 2.8;
    for (let i = 0; i < warpCount; i++) {
      const tx = innerX + (innerW * i) / Math.max(1, warpCount - 1);
      ctx.beginPath();
      ctx.moveTo(tx, y + postW);
      ctx.lineTo(tx, y + h - postW);
      ctx.stroke();
    }
  }

  function drawShuttleWeft(x, y, w, phase, weftColor) {
    const t = (Math.sin(phase) + 1) * 0.5;
    const sx = x + t * w;

    // Weft thread trail
    ctx.strokeStyle = weftColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(sx, y);
    ctx.stroke();

    // Wooden shuttle
    ctx.save();
    ctx.translate(sx, y);
    ctx.fillStyle = "#a86b32";
    ctx.strokeStyle = "#3b220d";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawShutterDisc(cx, cy, radius, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(22, 27, 38, 0.85)";
    ctx.fill();
    ctx.strokeStyle = "#4fd1c5";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const slots = 8;
    for (let i = 0; i < slots; i++) {
      const a = (i / slots) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * radius * 0.28, Math.sin(a) * radius * 0.28);
      ctx.lineTo(Math.cos(a) * radius * 0.9, Math.sin(a) * radius * 0.9);
      ctx.strokeStyle = i % 2 === 0 ? "#4fd1c5" : "#f59e0b";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawOutputChutes(w, h) {
    const floorY = h * 0.84;
    const chuteW = w * 0.14;
    const chuteH = h * 0.12;

    const chutes = [
      { x: w * 0.2, label: "CHUTE A", tilt: -0.18 },
      { x: w * 0.66, label: "CHUTE B", tilt: 0.18 },
    ];

    for (const c of chutes) {
      ctx.save();
      ctx.translate(c.x + chuteW / 2, floorY + chuteH * 0.35);
      ctx.rotate(c.tilt);

      ctx.fillStyle = "#473121";
      ctx.strokeStyle = "#c48a47";
      ctx.lineWidth = 2;
      ctx.fillRect(-chuteW / 2, -chuteH / 2, chuteW, chuteH);
      ctx.strokeRect(-chuteW / 2, -chuteH / 2, chuteW, chuteH);

      ctx.fillStyle = "#e6ecf5";
      ctx.font = `600 ${Math.max(10, Math.floor(h * 0.022))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.label, 0, 0);
      ctx.restore();
    }
  }

  function render() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    ctx.clearRect(0, 0, width, height);
    drawLoftBackground(width, height);

    // Rotating gears behind looms
    const baseSize = Math.min(width, height);
    for (const gear of state.gears) {
      drawGear(width * gear.x, height * gear.y, baseSize * gear.rScale, gear);
    }

    // Left & Right wooden looms
    const loomW = width * 0.24;
    const loomH = height * 0.54;
    const loomY = height * 0.2;
    drawWoodenLoom(width * 0.14, loomY, loomW, loomH, 12);
    drawWoodenLoom(width * 0.62, loomY, loomW, loomH, 12);

    // Shuttle-weft systems
    drawShuttleWeft(width * 0.17, loomY + loomH * 0.42, loomW - width * 0.06, state.shuttlePhase, "#4fd1c5");
    drawShuttleWeft(width * 0.65, loomY + loomH * 0.58, loomW - width * 0.06, -state.shuttlePhase + 1.2, "#f59e0b");

    // Twin shutter discs (Node A = 0, Node B = 1)
    const discR = Math.min(width, height) * 0.11;
    drawShutterDisc(width * 0.26, height * 0.47, discR, state.angle * 1.6);
    drawShutterDisc(width * 0.74, height * 0.47, discR, -state.angle * 1.6);

    // Highlight selected node
    const nodeX = state.selectedNode === 0 ? width * 0.26 : width * 0.74;
    const nodeY = height * 0.47;
    ctx.beginPath();
    ctx.arc(nodeX, nodeY, discR + 6, 0, Math.PI * 2);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Two output chutes
    drawOutputChutes(width, height);

    // Player & aiming reticle
    const px = state.player.x * width;
    const py = state.player.y * height;
    const ax = state.aim.x * width;
    const ay = state.aim.y * height;

    ctx.strokeStyle = "rgba(79, 209, 197, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.setLineDash([]);

    // Player marker
    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#4fd1c5";
    ctx.fill();
    ctx.strokeStyle = "#071316";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Aim reticle
    ctx.beginPath();
    ctx.arc(ax, ay, 8, 0, Math.PI * 2);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Strobe beam from selected shutter disc to aim target
    if (state.beamTimer > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${Math.min(1, state.beamTimer * 4)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(nodeX, nodeY);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.restore();
    }

    // Strobe flash overlay
    if (state.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha * 0.16})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - state.lastTime) / 1000);
    state.lastTime = now;

    state.fpsFrames += 1;
    state.fpsTimer += dt;
    if (state.fpsTimer >= 0.5) {
      const fps = Math.round(state.fpsFrames / state.fpsTimer);
      fpsText.textContent = `${fps} FPS`;
      state.fpsFrames = 0;
      state.fpsTimer = 0;
    }

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  toggleBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", restartGame);

  strobeRateInput.addEventListener("input", (e) => {
    state.strobeHz = Number(e.target.value);
    strobeValue.textContent = String(state.strobeHz);
  });

  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "Space") {
      e.preventDefault();
      triggerShutterFlash();
    } else if (e.code === "Digit1") {
      selectNode(0);
    } else if (e.code === "Digit2") {
      selectNode(1);
    } else if (e.code === "KeyP" || e.code === "Escape") {
      togglePause();
    } else if (e.code === "KeyR") {
      restartGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.aim.x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    state.aim.y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
  });

  canvas.addEventListener("mousedown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    // Select node if clicked near Node A (0.26, 0.47) or Node B (0.74, 0.47)
    if (Math.hypot(nx - 0.26, ny - 0.47) < 0.12) {
      selectNode(0);
    } else if (Math.hypot(nx - 0.74, ny - 0.47) < 0.12) {
      selectNode(1);
    }
    triggerShutterFlash();
  });

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener("resize", resizeCanvas);
  }

  resizeCanvas();
  statusText.textContent = "Node A";
  requestAnimationFrame(loop);
})();
