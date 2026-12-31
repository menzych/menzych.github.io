window.SnowSurfaces = (function () {
  const BIN_SIZE = 4;
  const MAX_SLOPE = 0.85;

  function getEdgeLimit(surface, binIdx) {
    if (surface.isGround) return surface.maxHeight;
    const usableWidth = Math.max(1, surface.rect.width - surface.inset * 2);
    const x = binIdx * BIN_SIZE;
    const distFromEdge = Math.min(x, usableWidth - x);
    const edgeSpan = Math.min(surface.cornerRadius * 1.1, usableWidth * 0.24);
    if (edgeSpan <= 0) return surface.maxHeight;
    const t = Math.min(1, Math.max(0, distFromEdge / edgeSpan));
    const curve = Math.sin(t * Math.PI * 0.5);
    return surface.maxHeight * (0.22 + 0.78 * curve);
  }

  function getSurfaceTopOffset(surface, localX) {
    if (surface.isGround) return 0;
    const totalW = surface.rect.width;
    const r = Math.min(surface.cornerRadius, totalW * 0.5, surface.rect.height * 0.5);
    if (r <= 0) return 0;
    if (localX < r) {
      const dx = r - localX;
      return r - Math.sqrt(Math.max(0, r * r - dx * dx));
    }
    if (localX > totalW - r) {
      const dx = localX - (totalW - r);
      return r - Math.sqrt(Math.max(0, r * r - dx * dx));
    }
    return 0;
  }

  function sync(surface, viewportW, viewportH) {
    const rect = surface.isGround
      ? { left: 0, right: viewportW, top: viewportH, bottom: viewportH, width: viewportW, height: 1 }
      : surface.el.getBoundingClientRect();

    surface.rect = rect;
    const usableWidth = Math.max(0, rect.width - surface.inset * 2);
    const neededBins = usableWidth > 0 ? Math.max(2, Math.ceil(usableWidth / BIN_SIZE)) : 0;

    if (surface.bins !== neededBins) {
      const next = new Float32Array(neededBins);
      if (surface.heights.length && neededBins > 0) {
        const scale = surface.heights.length / neededBins;
        for (let i = 0; i < neededBins; i++) {
          const srcIdx = Math.min(surface.heights.length - 1, Math.floor(i * scale));
          next[i] = surface.heights[srcIdx];
        }
      }
      surface.heights = next;
      surface.bins = neededBins;
    }
  }

  function deposit(surface, binIdx, amount) {
    const h = surface.heights;
    const len = h.length;
    if (binIdx < 0 || binIdx >= len) return;

    const kernel = [
      { o: -3, w: 0.14 },
      { o: -2, w: 0.34 },
      { o: -1, w: 0.65 },
      { o: 0, w: 1.0 },
      { o: 1, w: 0.65 },
      { o: 2, w: 0.34 },
      { o: 3, w: 0.14 },
    ];

    for (const { o, w } of kernel) {
      const idx = binIdx + o;
      if (idx >= 0 && idx < len) {
        const cap = getEdgeLimit(surface, idx);
        h[idx] = Math.min(cap, h[idx] + amount * w);
      }
    }
  }

  function relax(surface) {
    const h = surface.heights;
    const len = h.length;
    if (len < 2) return;

    for (let i = 0; i < len - 1; i++) {
      const diff = h[i] - h[i + 1];
      if (diff > MAX_SLOPE) {
        const transfer = (diff - MAX_SLOPE) * 0.32;
        h[i] -= transfer;
        h[i + 1] = Math.min(getEdgeLimit(surface, i + 1), h[i + 1] + transfer);
      } else if (diff < -MAX_SLOPE) {
        const transfer = (-diff - MAX_SLOPE) * 0.32;
        h[i + 1] -= transfer;
        h[i] = Math.min(getEdgeLimit(surface, i), h[i] + transfer);
      }
    }
  }

  function shake(surface, fraction, clumpCount, clumps, mouse) {
    const now = performance.now();
    if (now - surface.lastShake < 150) return;
    surface.lastShake = now;

    const h = surface.heights;
    let total = 0;
    for (let i = 0; i < h.length; i++) {
      total += h[i];
      h[i] *= 1 - fraction;
    }
    if (total < 12) return;

    const rect = surface.rect;
    for (let i = 0; i < clumpCount; i++) {
      const x = rect.left + surface.inset + Math.random() * Math.max(1, rect.width - surface.inset * 2);
      const y = rect.top + getSurfaceTopOffset(surface, x - rect.left) - Math.random() * 5;
      clumps.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 80 + mouse.vx * 0.14,
        vy: -(30 + Math.random() * 65),
        r: 1.1 + Math.random() * 1.4,
        alpha: 0.85 + Math.random() * 0.15,
        life: 0,
        maxLife: 0.8 + Math.random() * 0.6,
        redeposit: true,
      });
    }
  }

  function create(el, isGround, viewportW, viewportH, clumps, mouse) {
    const maxHeight = isGround ? 10 : (parseFloat(el.dataset.snowMax) || 8);
    const cornerRadius = isGround ? 0 : (parseFloat(el.dataset.snowRadius) || 22);
    const inset = isGround ? 0 : (parseFloat(el.dataset.snowInset) || 8);

    const surface = {
      el,
      isGround: Boolean(isGround),
      maxHeight,
      cornerRadius,
      inset,
      bins: 0,
      heights: new Float32Array(0),
      lipSeed: Math.random() * 100,
      rect: { left: 0, right: viewportW, top: viewportH, bottom: viewportH, width: viewportW, height: 1 },
      lastShake: 0,
    };

    sync(surface, viewportW, viewportH);

    if (!isGround && el) {
      const isInteractive =
        el.tagName === 'A' ||
        el.tagName === 'BUTTON' ||
        el.getAttribute('role') === 'button';

      if (isInteractive) {
        el.addEventListener('pointerenter', () => shake(surface, 0.3, 8, clumps, mouse));
        el.addEventListener('pointerdown', () => shake(surface, 0.65, 14, clumps, mouse));
      }
    }

    return surface;
  }

  function brushWithMouse(surface, mouse, clumps, viewportH) {
    if (!mouse.active) return;
    const speed = Math.hypot(mouse.vx, mouse.vy);
    if (speed < 25) return;

    const rect = surface.rect;
    if (surface.bins < 2 || rect.width <= 0) return;

    const topBound = rect.top - surface.maxHeight - 14;
    const bottomBound = surface.isGround ? viewportH + 10 : rect.top + 16;
    if (
      mouse.x < rect.left + surface.inset - 8 ||
      mouse.x > rect.right - surface.inset + 8 ||
      mouse.y < topBound ||
      mouse.y > bottomBound
    ) {
      return;
    }

    const binIdx = Math.floor((mouse.x - rect.left - surface.inset) / BIN_SIZE);
    const h = surface.heights;
    const pushDir = mouse.vx >= 0 ? 1 : -1;
    const clearStrength = Math.min(0.95, 0.5 + speed / 700);
    let wipedTotal = 0;

    for (let o = -5; o <= 5; o++) {
      const idx = binIdx + o;
      if (idx < 0 || idx >= h.length || h[idx] < 0.2) continue;

      const falloff = 1 - Math.abs(o) / 6;
      const taken = h[idx] * clearStrength * falloff;
      h[idx] = Math.max(0, h[idx] - taken);
      if (h[idx] < 0.35) h[idx] = 0;
      wipedTotal += taken;

      const edgeIdx = idx + pushDir * 5;
      if (Math.abs(o) >= 3 && edgeIdx >= 0 && edgeIdx < h.length) {
        h[edgeIdx] = Math.min(getEdgeLimit(surface, edgeIdx), h[edgeIdx] + taken * 0.14);
      }
    }

    if (wipedTotal > 0.5 && clumps.length < 130) {
      const spawnCount = Math.min(5, Math.ceil(wipedTotal * 0.6));
      for (let i = 0; i < spawnCount; i++) {
        clumps.push({
          x: mouse.x + (Math.random() - 0.5) * 18,
          y: Math.min(rect.top - 1, mouse.y),
          vx: Math.max(-240, Math.min(240, mouse.vx * 0.32)) + (Math.random() - 0.5) * 50,
          vy: -(20 + Math.random() * 50) + Math.min(0, mouse.vy * 0.12),
          r: 1.0 + Math.random() * 1.3,
          alpha: 0.85,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.4,
          redeposit: false,
        });
      }
    }
  }

  function tryLand(surfaces, x, prevY, y, amount, allowSparkle, viewportH, onSparkle) {
    for (const surface of surfaces) {
      const rect = surface.rect;
      if (surface.bins < 2 || rect.width <= 0) continue;
      if (!surface.isGround && (rect.bottom < 0 || rect.top > viewportH)) continue;
      if (x < rect.left + surface.inset || x > rect.right - surface.inset) continue;

      const localX = x - rect.left;
      const binIdx = Math.floor((localX - surface.inset) / BIN_SIZE);
      if (binIdx < 0 || binIdx >= surface.bins) continue;

      const snowTopY = rect.top + getSurfaceTopOffset(surface, localX) - surface.heights[binIdx];
      if (prevY <= snowTopY + 6 && y >= snowTopY - 1.5) {
        deposit(surface, binIdx, amount);
        if (allowSparkle && Math.random() < 0.35 && onSparkle) {
          onSparkle(x, snowTopY);
        }
        return true;
      }
    }
    return false;
  }

  function draw(ctx, surface, t, viewportH) {
    const rect = surface.rect;
    if (rect.width <= 0 || surface.bins < 2) return;
    if (!surface.isGround && (rect.bottom < -30 || rect.top > viewportH + 30)) return;

    const h = surface.heights;
    const len = h.length;

    let maxH = 0;
    for (let i = 0; i < len; i++) {
      if (h[i] > maxH) maxH = h[i];
    }
    if (maxH < 0.6) return;

    const startX = rect.left + surface.inset;
    const points = [];
    for (let i = 0; i < len; i++) {
      const px = startX + i * BIN_SIZE;
      const edgeOffset = getSurfaceTopOffset(surface, px - rect.left);
      const baseTop = rect.top + edgeOffset;
      const lipWave = surface.isGround
        ? 0
        : Math.min(h[i] * 0.34, 5.5) * (0.55 + 0.45 * Math.sin(i * 0.34 + surface.lipSeed));
      points.push({
        x: px,
        topY: baseTop - h[i],
        bottomY: surface.isGround ? viewportH + 2 : baseTop + 1.5 + lipWave,
      });
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].bottomY);
    ctx.lineTo(points[0].x, points[0].topY);
    for (let i = 0; i < len - 1; i++) {
      const curr = points[i];
      const next = points[i + 1];
      ctx.quadraticCurveTo(curr.x, curr.topY, (curr.x + next.x) * 0.5, (curr.topY + next.topY) * 0.5);
    }
    const last = points[len - 1];
    ctx.lineTo(last.x, last.topY);
    ctx.lineTo(last.x, last.bottomY);

    if (surface.isGround) {
      ctx.lineTo(points[0].x, viewportH + 2);
    } else {
      for (let i = len - 2; i >= 0; i--) {
        const curr = points[i];
        const next = points[i + 1];
        ctx.quadraticCurveTo(next.x, next.bottomY, (curr.x + next.x) * 0.5, (curr.bottomY + next.bottomY) * 0.5);
      }
    }
    ctx.closePath();

    if (!surface.isGround) {
      ctx.shadowColor = 'rgba(8, 5, 22, 0.45)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2.5;
    }

    const gradTop = rect.top - maxH - 2;
    const gradBottom = surface.isGround ? viewportH : rect.top + 6;
    const grad = ctx.createLinearGradient(0, gradTop, 0, gradBottom);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#edeaf9');
    grad.addColorStop(1, '#c3bbd9');
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].topY + 0.5);
    for (let i = 0; i < len - 1; i++) {
      const curr = points[i];
      const next = points[i + 1];
      ctx.quadraticCurveTo(curr.x, curr.topY + 0.5, (curr.x + next.x) * 0.5, (curr.topY + next.topY) * 0.5 + 0.5);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    if (maxH > 3) {
      for (let i = 2; i < len - 2; i += 7) {
        if (h[i] < 2.5) continue;
        const twinkle = Math.sin(t * 2.6 + i * 1.9 + surface.lipSeed);
        if (twinkle > 0.92) {
          const p = points[i];
          const alpha = (twinkle - 0.92) / 0.08;
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
          ctx.fillRect(p.x - 1, p.topY + 1, 2, 2);
        }
      }
    }

    ctx.restore();
  }

  function seedReduced(surfaces) {
    for (const surface of surfaces) {
      const h = surface.heights;
      for (let i = 0; i < h.length; i++) {
        const wave = 0.6 + 0.4 * Math.sin(i * 0.19 + surface.lipSeed);
        h[i] = getEdgeLimit(surface, i) * 0.55 * wave;
      }
      relax(surface);
    }
  }

  return { create, sync, relax, brushWithMouse, tryLand, draw, seedReduced };
})();
