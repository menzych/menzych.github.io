window.SmoothScroll = (function () {
  let enabled = false;
  let currentY = 0;
  let targetY = 0;
  let lastAppliedY = 0;
  let lastTime = 0;
  let isAnimating = false;
  const EASE_SPEED = 8.5;

  function getMaxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function clamp(val, min, max) {
    return Math.min(Math.max(val, min), max);
  }

  function canChildScroll(target, deltaY) {
    let el = target;
    while (el && el !== document.body && el !== document.documentElement) {
      const style = window.getComputedStyle(el);
      const overflowY = style.overflowY;
      const isScrollable = (overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight;
      if (isScrollable) {
        if ((deltaY < 0 && el.scrollTop > 0) || (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight)) {
          return true;
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  function normalizeDelta(e) {
    let delta = e.deltaY;
    if (e.deltaMode === 1) {
      delta *= 32;
    } else if (e.deltaMode === 2) {
      delta *= window.innerHeight;
    }
    return delta;
  }

  function onWheel(e) {
    if (e.ctrlKey || e.defaultPrevented) return;
    if (document.body.classList.contains('modal-open')) return;
    const delta = normalizeDelta(e);
    if (delta === 0) return;
    if (canChildScroll(e.target, delta)) return;

    e.preventDefault();
    targetY = clamp(targetY + delta, 0, getMaxScroll());
    isAnimating = true;
  }

  function onScroll() {
    const actualY = window.scrollY;
    if (Math.abs(actualY - lastAppliedY) > 2) {
      currentY = actualY;
      targetY = actualY;
      lastAppliedY = actualY;
      isAnimating = false;
    }
  }

  function onAnchorClick(e) {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;

    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;

    let destY = 0;
    if (hash !== '#top') {
      const targetEl = document.querySelector(hash);
      if (!targetEl) return;
      const navbarOffset = 24;
      destY = targetEl.getBoundingClientRect().top + window.scrollY - navbarOffset;
    }

    e.preventDefault();
    targetY = clamp(destY, 0, getMaxScroll());
    isAnimating = true;

    if (window.location.hash !== hash) {
      history.pushState(null, '', hash);
    }
  }

  function resize() {
    if (!enabled) return;
    const max = getMaxScroll();
    currentY = clamp(window.scrollY, 0, max);
    targetY = clamp(targetY, 0, max);
    lastAppliedY = currentY;
  }

  function init() {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    if (prefersReduced || isCoarsePointer) return false;

    enabled = true;

    document.documentElement.classList.remove('scroll-smooth');

    currentY = window.scrollY;
    targetY = window.scrollY;
    lastAppliedY = window.scrollY;

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('click', onAnchorClick);
    return true;
  }

  function update(timeMs) {
    if (!enabled) return;
    if (!lastTime) {
      lastTime = timeMs;
      return;
    }

    const dt = Math.min((timeMs - lastTime) / 1000, 0.05);
    lastTime = timeMs;

    if (!isAnimating) return;

    const diff = targetY - currentY;
    if (Math.abs(diff) < 0.5) {
      currentY = targetY;
      isAnimating = false;
    } else {
      const factor = 1 - Math.exp(-EASE_SPEED * dt);
      currentY += diff * factor;
    }

    lastAppliedY = currentY;
    window.scrollTo({ top: currentY, left: 0, behavior: 'instant' });
  }

  return { init, resize, update };
})();
