(() => {
  const canvas = document.getElementById('glow-background');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const palette = [
    [124, 92, 255],
    [34, 211, 238],
    [236, 72, 153],
    [59, 130, 246],
    [167, 139, 250],
    [45, 212, 191]
  ];

  let width = 0;
  let height = 0;
  let dpr = 1;
  let blobs = [];
  let lastTime = performance.now();
  let lastPaint = 0;

  function createBlob() {
    const color = palette[Math.floor(Math.random() * palette.length)];

    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 10,
      vy: (Math.random() - 0.5) * 7,
      radius: 130 + Math.random() * 260,
      alpha: 0.1 + Math.random() * 0.12,
      phase: Math.random() * Math.PI * 2,
      pulse: 0.00018 + Math.random() * 0.00022,
      color
    };
  }

  function createBlobs() {
    const count = Math.max(4, Math.min(6, Math.round((width * height) / 300000)));
    blobs = Array.from({ length: count }, createBlob);
  }

  function resize() {
    dpr = 1;
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    createBlobs();
  }

  function draw(now) {
    requestAnimationFrame(draw);

    if (document.hidden) return;
    if (now - lastPaint < 33) return;

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    lastPaint = now;

    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    for (const blob of blobs) {
      if (!reducedMotion) {
        blob.x += blob.vx * dt;
        blob.y += blob.vy * dt;

        if (blob.x < -blob.radius) blob.x = width + blob.radius;
        if (blob.x > width + blob.radius) blob.x = -blob.radius;
        if (blob.y < -blob.radius) blob.y = height + blob.radius;
        if (blob.y > height + blob.radius) blob.y = -blob.radius;
      }

      const scale = reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(now * blob.pulse + blob.phase);
      const radius = blob.radius * scale;
      const [r, g, b] = blob.color;
      const gradient = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, radius);

      gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${blob.alpha})`);
      gradient.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${blob.alpha * 0.45})`);
      gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(blob.x, blob.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  requestAnimationFrame(draw);
})();
