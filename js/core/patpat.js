window.PatPat = (function () {
  const PAT_DURATION_MS = 200;
  const HOLD_INTERVAL_MS = 200;
  const HAND_HIDE_DELAY_MS = 260;

  const SOUND_SOURCES = [
    '/assets/patpat/pat.ogg',
    '/assets/patpat/pat1.ogg',
    '/assets/patpat/pat2.ogg',
  ];

  let initialized = false;
  let audioPool = [];
  let holdTimer = null;
  let handHideTimer = null;
  let isHolding = false;
  let lastSoundIdx = -1;

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function preloadAssets() {
    const sprite = new Image();
    sprite.src = '/assets/patpat/patpat.png';

    audioPool = SOUND_SOURCES.map((src) => {
      const audio = new Audio(src);
      audio.preload = 'auto';
      audio.volume = 0.7;
      return audio;
    });
  }

  function playPatSound() {
    if (!audioPool.length) return;

    let idx = Math.floor(Math.random() * audioPool.length);
    if (audioPool.length > 1 && idx === lastSoundIdx) {
      idx = (idx + 1) % audioPool.length;
    }
    lastSoundIdx = idx;

    const sound = audioPool[idx].cloneNode(true);
    sound.volume = 0.7;
    sound.playbackRate = 0.94 + Math.random() * 0.14;
    sound.play().catch(() => {});
  }

  function spawnParticle(layer) {
    if (!layer || prefersReducedMotion()) return;

    const isHeart = Math.random() < 0.7;
    const particle = document.createElement('span');
    particle.className = 'pat-particle';

    const startX = (Math.random() - 0.5) * 68;
    const startY = -6 + Math.random() * 20;
    const driftX = (Math.random() - 0.5) * 44;
    const driftY = -(42 + Math.random() * 34);
    const scale = 0.75 + Math.random() * 0.55;
    const rot = (Math.random() - 0.5) * 32;

    particle.style.left = `calc(50% + ${startX}px)`;
    particle.style.top = `${startY}px`;
    particle.style.setProperty('--dx', `${driftX}px`);
    particle.style.setProperty('--dy', `${driftY}px`);
    particle.style.setProperty('--scale', scale.toFixed(2));
    particle.style.setProperty('--rot', `${rot}deg`);

    if (isHeart) {
      particle.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="${Math.random() < 0.5 ? '#f472b6' : '#c084fc'}" aria-hidden="true"><path d="M8 14s-5.5-3.4-6.8-6.6C.3 5 1.8 2.5 4.4 2.5c1.5 0 2.8.8 3.6 2 .8-1.2 2.1-2 3.6-2 2.6 0 4.1 2.5 3.2 4.9C13.5 10.6 8 14 8 14z"/></svg>`;
    } else {
      particle.innerHTML = `<svg viewBox="0 0 16 16" width="12" height="12" fill="#e9d5ff" aria-hidden="true"><path d="M8 1l1.8 5.2L15 8l-5.2 1.8L8 15l-1.8-5.2L1 8l5.2-1.8z"/></svg>`;
    }

    layer.appendChild(particle);
    setTimeout(() => particle.remove(), 750);
  }

  function triggerAnimation(el, className) {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove(className);

    void el.offsetWidth;
    el.classList.add(className);
  }

  function init() {
    if (initialized) return;
    initialized = true;

    const zone = document.getElementById('pat-zone');
    const target = document.getElementById('pat-target');
    const avatar = document.getElementById('pat-avatar');
    if (!zone || !target || !avatar) return;

    preloadAssets();

    const hand = document.createElement('div');
    hand.className = 'pat-hand';
    hand.setAttribute('aria-hidden', 'true');
    zone.appendChild(hand);

    const particles = document.createElement('div');
    particles.className = 'pat-particles';
    particles.setAttribute('aria-hidden', 'true');
    zone.appendChild(particles);

    function doPat() {
      playPatSound();

      triggerAnimation(avatar, 'is-patted');
      hand.classList.add('is-visible');
      triggerAnimation(hand, 'is-patting');

      clearTimeout(handHideTimer);
      handHideTimer = setTimeout(() => {
        if (!isHolding) {
          hand.classList.remove('is-visible', 'is-patting');
        }
      }, PAT_DURATION_MS + HAND_HIDE_DELAY_MS);

      const count = prefersReducedMotion() ? 0 : 1 + (Math.random() < 0.45 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        spawnParticle(particles);
      }
    }

    function stopHold() {
      if (!isHolding) return;
      isHolding = false;
      clearInterval(holdTimer);
      holdTimer = null;

      clearTimeout(handHideTimer);
      handHideTimer = setTimeout(() => {
        if (!isHolding) {
          hand.classList.remove('is-visible', 'is-patting');
        }
      }, HAND_HIDE_DELAY_MS);
    }

    function startHold(e) {
      if (e.button !== undefined && e.button !== 0 && e.button !== 2) return;
      isHolding = true;
      doPat();
      clearInterval(holdTimer);
      holdTimer = setInterval(doPat, HOLD_INTERVAL_MS);
    }

    target.addEventListener('pointerdown', startHold);
    window.addEventListener('pointerup', stopHold);
    window.addEventListener('pointercancel', stopHold);
    target.addEventListener('pointerleave', stopHold);

    target.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    target.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) doPat();
      }
    });
  }

  return { init };
})();
