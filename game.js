(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const statusText = document.getElementById("statusText");
  const fpsText = document.getElementById("fpsText");
  const toggleBtn = document.getElementById("toggleBtn");
  const strobeRateInput = document.getElementById("strobeRate");
  const strobeValue = document.getElementById("strobeValue");

  const state = {
    running: true,
    angle: 0,
    shuttlePhase: 0,
    strobeHz: Number(strobeRateInput.value),
    strobeTimer: 0,
    flashAlpha: 0,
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

  function update(dt) {
    if (!state.running) return;

    state.angle += dt * 2.4;
    state.shuttlePhase += dt * 2.8;
    state.strobeTimer += dt;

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

  function drawGear(cx, cy, radius, teeth, angle, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.fillStyle = color;
    ctx.strokeStyle = "#1a120b";
    ctx.lineWidth = 2;

    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.82;
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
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
    const gearR = Math.min(width, height) * 0.08;
    drawGear(width * 0.44, height * 0.34, gearR, 10, state.angle, "#b58938");
    drawGear(width * 0.56, height * 0.44, gearR * 0.8, 8, -state.angle * 1.25, "#8f6a28");

    // Left & Right wooden looms
    const loomW = width * 0.24;
    const loomH = height * 0.54;
    const loomY = height * 0.2;
    drawWoodenLoom(width * 0.14, loomY, loomW, loomH, 12);
    drawWoodenLoom(width * 0.62, loomY, loomW, loomH, 12);

    // Shuttle-weft systems
    drawShuttleWeft(width * 0.17, loomY + loomH * 0.42, loomW - width * 0.06, state.shuttlePhase, "#4fd1c5");
    drawShuttleWeft(width * 0.65, loomY + loomH * 0.58, loomW - width * 0.06, -state.shuttlePhase + 1.2, "#f59e0b");

    // Twin shutter discs
    const discR = Math.min(width, height) * 0.11;
    drawShutterDisc(width * 0.26, height * 0.47, discR, state.angle * 1.6);
    drawShutterDisc(width * 0.74, height * 0.47, discR, -state.angle * 1.6);

    // Two output chutes
    drawOutputChutes(width, height);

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

  toggleBtn.addEventListener("click", () => {
    state.running = !state.running;
    toggleBtn.textContent = state.running ? "Pause" : "Resume";
    statusText.textContent = state.running ? "Running" : "Paused";
  });

  strobeRateInput.addEventListener("input", (e) => {
    state.strobeHz = Number(e.target.value);
    strobeValue.textContent = String(state.strobeHz);
  });

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resizeCanvas).observe(canvas);
  } else {
    window.addEventListener("resize", resizeCanvas);
  }

  resizeCanvas();
  statusText.textContent = "Running";
  requestAnimationFrame(loop);
})();
