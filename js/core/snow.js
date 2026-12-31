window.SnowEngine = (function () {
  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let initialized = false;
  let lastTime = 0;

  let sprites = [];
  let flakes = [];
  let clumps = [];
  let sparkles = [];
  let surfaces = [];
  let avatarEl = null;
  let avatarRect = null;

  const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function spawnLandingSparkle(x, y) {
    if (sparkles.length > 45) return;
    sparkles.push({
      x: x + (Math.random() - 0.5) * 4,
      y: y - Math.random() * 2,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.35,
      size: 2.2 + Math.random() * 2.2,
    });
  }

  function createFlake(randomY) {
    const roll = Math.random();
    let depth = 1;
    if (roll < 0.26) depth = 0;
    else if (roll > 0.74) depth = 2;

    const spriteIdx =
      depth === 2 ? (Math.random() < 0.55 ? 0 : 1) :
      depth === 1 ? (Math.random() < 0.3 ? 0 : Math.random() < 0.75 ? 1 : 2) :
                    2;

    const size =
      depth === 0 ? 2.2 + Math.random() * 1.8 :
      depth === 1 ? 3.8 + Math.random() * 2.6 :
                    6.2 + Math.random() * 3.6;

    const vy =
      depth === 0 ? 26 + Math.random() * 16 :
      depth === 1 ? 46 + Math.random() * 24 :
                    68 + Math.random() * 30;

    return {
      x: Math.random() * (width + 80) - 40,
      y: randomY ? Math.random() * height : -(14 + Math.random() * 50),
      size,
      vy,
      vx: 0,
      vyPush: 0,
      vxBias: (Math.random() - 0.5) * 16,
      depth,
      spriteIdx,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * (spriteIdx === 0 ? 1.8 : 0.7),
      phase: Math.random() * Math.PI * 2,
      swayAmp: depth === 0 ? 9 : depth === 1 ? 15 : 22,
      swaySpeed: 0.9 + Math.random() * 1.1,
      alpha:
        depth === 0 ? 0.3 + Math.random() * 0.2 :
        depth === 1 ? 0.62 + Math.random() * 0.25 :
                      0.8 + Math.random() * 0.18,
      collides: depth >= 1,
      snowAmount: depth === 2 ? 1.7 : 1.1,
    };
  }

  function populateFlakes() {
    const area = width * height;
    const count = Math.min(720, Math.max(340, Math.floor(area / 1800)));
    flakes = Array.from({ length: count }, () => createFlake(true));
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (const surface of surfaces) {
      window.SnowSurfaces.sync(surface, width, height);
    }
    if (!flakes.length) populateFlakes();
  }

  function renderStatic() {
    ctx.clearRect(0, 0, width, height);
    for (const surface of surfaces) {
      window.SnowSurfaces.sync(surface, width, height);
      window.SnowSurfaces.draw(ctx, surface, 0, height);
    }
  }

  function init() {
    if (initialized) return;
    canvas = document.getElementById('snow-canvas');
    if (!canvas || !window.SnowSprites || !window.SnowSurfaces) return;
    ctx = canvas.getContext('2d');
    if (!ctx) return;

    initialized = true;
    sprites = window.SnowSprites.create();
    avatarEl = document.getElementById('pat-avatar');

    surfaces = Array.from(document.querySelectorAll('[data-snow-surface]')).map((el) =>
      window.SnowSurfaces.create(el, false, window.innerWidth, window.innerHeight, clumps, mouse)
    );

    let lastMouseT = performance.now();
    window.addEventListener(
      'mousemove',
      (e) => {
        const now = performance.now();
        const dtSec = Math.max(0.008, (now - lastMouseT) / 1000);
        if (mouse.active) {
          mouse.vx = (e.clientX - mouse.x) / dtSec;
          mouse.vy = (e.clientY - mouse.y) / dtSec;
        }
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.active = true;
        lastMouseT = now;
      },
      { passive: true }
    );

    resize();

    if (prefersReducedMotion()) {
      window.SnowSurfaces.seedReduced(surfaces);
      renderStatic();
    }
  }

  function update(timeMs) {
    if (!initialized || !ctx) return;

    if (prefersReducedMotion()) {
      renderStatic();
      return;
    }

    if (!lastTime) {
      lastTime = timeMs;
      return;
    }
    const dt = Math.min((timeMs - lastTime) / 1000, 0.05);
    lastTime = timeMs;
    const t = timeMs * 0.001;

    mouse.vx *= 0.88;
    mouse.vy *= 0.88;

    avatarRect = avatarEl ? avatarEl.getBoundingClientRect() : null;
    ctx.clearRect(0, 0, width, height);

    for (const surface of surfaces) {
      window.SnowSurfaces.sync(surface, width, height);
      window.SnowSurfaces.relax(surface);
      window.SnowSurfaces.brushWithMouse(surface, mouse, clumps, height);
    }

    const wind = Math.sin(t * 0.24) * 20 + Math.sin(t * 0.63) * 9;

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      const prevY = f.y;
      const depthWind = f.depth === 0 ? 0.4 : f.depth === 1 ? 0.85 : 1.2;
      const sway = Math.sin(t * f.swaySpeed + f.phase) * f.swayAmp;

      if (mouse.active) {
        const dx = f.x - mouse.x;
        const dy = f.y - mouse.y;
        const distSq = dx * dx + dy * dy;
        const radius = f.depth === 0 ? 75 : 120;
        if (distSq < radius * radius && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const influence = 1 - dist / radius;
          const depthScale = f.depth === 0 ? 0.45 : 1.0;
          f.vx += ((dx / dist) * influence * 260 + mouse.vx * influence * 0.45) * depthScale * dt;
          f.vyPush += ((dy / dist) * influence * 180 + mouse.vy * influence * 0.35) * depthScale * dt;
        }
      }

      if (avatarRect && avatarRect.width > 0) {
        const cx = (avatarRect.left + avatarRect.right) * 0.5;
        const cy = (avatarRect.top + avatarRect.bottom) * 0.5 - 8;
        const rx = avatarRect.width * 0.72;
        const ry = avatarRect.height * 0.78;
        const nx = (f.x - cx) / rx;
        const ny = (f.y - cy) / ry;
        const normDistSq = nx * nx + ny * ny;
        if (normDistSq < 1.15) {
          const side = f.x >= cx ? 1 : -1;
          f.vx += side * 320 * dt;
          if (normDistSq < 0.85) f.x = cx + side * rx * 1.05;
        }
      }

      f.vx *= 0.91;
      f.vyPush *= 0.9;
      f.x += (wind * depthWind + f.vxBias + sway + f.vx) * dt;
      f.y += (f.vy + f.vyPush) * dt;
      f.angle += f.spin * dt;

      if (f.collides && f.y > -4 && f.y < height + 8) {
        if (window.SnowSurfaces.tryLand(surfaces, f.x, prevY, f.y, f.snowAmount, true, height, spawnLandingSparkle)) {
          flakes[i] = createFlake(false);
          continue;
        }
      }

      if (f.y > height + 16) {
        flakes[i] = createFlake(false);
        continue;
      }
      if (f.x > width + 36) f.x = -30;
      if (f.x < -36) f.x = width + 30;

      const sprite = sprites[f.spriteIdx];
      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.translate(f.x, f.y);
      if (f.spriteIdx === 0) ctx.rotate(f.angle);
      ctx.drawImage(sprite, -f.size * 0.5, -f.size * 0.5, f.size, f.size);
      ctx.restore();
    }

    for (const surface of surfaces) {
      window.SnowSurfaces.draw(ctx, surface, t, height);
    }

    for (let i = clumps.length - 1; i >= 0; i--) {
      const c = clumps[i];
      const prevY = c.y;
      c.life += dt;
      if (c.life >= c.maxLife || c.y > height + 10) {
        clumps.splice(i, 1);
        continue;
      }
      c.vy += 260 * dt;
      c.vx *= 0.98;
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      if (c.redeposit && c.vy > 0 && c.life > 0.14) {
        if (window.SnowSurfaces.tryLand(surfaces, c.x, prevY, c.y, 1.4, false, height, null)) {
          clumps.splice(i, 1);
          continue;
        }
      }

      const fade = 1 - c.life / c.maxLife;
      ctx.fillStyle = `rgba(248, 246, 255, ${c.alpha * fade})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r * (0.55 + 0.45 * fade), 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        sparkles.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      const alpha = Math.sin(p * Math.PI) * 0.85;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.fillRect(-s.size * 0.5, -0.5, s.size, 1);
      ctx.fillRect(-0.5, -s.size * 0.5, 1, s.size);
      ctx.restore();
    }
  }

  function refreshSurfaces() {
    if (!initialized || !window.SnowSurfaces) return;
    const existingByEl = new Map(surfaces.map((s) => [s.el, s]));
    surfaces = Array.from(document.querySelectorAll('[data-snow-surface]')).map(
      (el) => existingByEl.get(el) || window.SnowSurfaces.create(el, false, width, height, clumps, mouse)
    );
  }

  return { init, resize, update, refreshSurfaces };
})();
