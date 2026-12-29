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

    state.angle += dt * 3.2;
    state.strobeTimer += dt;

    const interval = 1 / Math.max(1, state.strobeHz);
    if (state.strobeTimer >= interval) {
      state.strobeTimer -= interval;
      state.flashAlpha = 1;
    } else {
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 8);
    }
  }

  function render() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.32;

    ctx.clearRect(0, 0, width, height);

    // Subtle background grid
    ctx.fillStyle = "#07090e";
    ctx.fillRect(0, 0, width, height);

    // Loom stroboscope wheel
    const spokes = 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.angle);

    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      ctx.strokeStyle = i % 2 === 0 ? "#4fd1c5" : "#3b82f6";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#2a3244";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    // Strobe flash overlay
    if (state.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha * 0.14})`;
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
