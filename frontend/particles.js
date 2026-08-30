/**
 * particles.js — Lightweight floating particle animation
 * Auto-init saat DOMContentLoaded
 */
(function () {
  const COUNT  = 30;
  const COLORS = ['#7c6ff7', '#f472b6', '#34d399', '#a89ffc', '#60a5fa'];

  const canvas = document.createElement('canvas');
  canvas.style.cssText =
    'position:fixed;top:0;left:0;width:100%;height:100%;' +
    'pointer-events:none;z-index:0;opacity:0.30;';

  const init = () => {
    document.body.prepend(canvas);
    start();
  };

  let W, H, pts;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function rnd(a, b) { return Math.random() * (b - a) + a; }

  function mkParticles() {
    pts = Array.from({ length: COUNT }, () => ({
      x:  rnd(0, W), y: rnd(0, H),
      r:  rnd(1, 3),
      dx: rnd(-0.2, 0.2),
      dy: rnd(-0.45, -0.08),
      col: COLORS[Math.floor(Math.random() * COLORS.length)],
      a:  rnd(0.25, 0.75),
    }));
  }

  function tick() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.col;
      ctx.globalAlpha = p.a;
      ctx.fill();
      p.x += p.dx;
      p.y += p.dy;
      if (p.y < -8)    { p.y = H + 8;  p.x = rnd(0, W); }
      if (p.x < -8)      p.x = W + 8;
      if (p.x > W + 8)   p.x = -8;
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  }

  function start() {
    resize();
    mkParticles();
    tick();
    window.addEventListener('resize', () => { resize(); mkParticles(); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
