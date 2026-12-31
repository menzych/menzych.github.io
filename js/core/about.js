window.AboutSection = (function () {
  const SWITCH_DELAY_MS = 4000;
  const FADE_DURATION_MS = 400;
  let initialized = false;
  let triggered = false;

  function getNewYearGreeting(date) {
    const now = date || new Date();
    const month = now.getMonth();
    const day = now.getDate();

    if (month === 11) {
      return 'С наступающим Новым годом!';
    }
    if (month === 0 && day === 1) {
      return 'С Новым годом!';
    }
    return 'С наступившим Новым годом!';
  }

  function applyGreeting() {
    const greetingEl = document.getElementById('new-year-greeting');
    if (greetingEl) {
      greetingEl.textContent = getNewYearGreeting();
    }
  }

  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function notifyScrollResize() {
    if (window.SmoothScroll && typeof window.SmoothScroll.resize === 'function') {
      window.SmoothScroll.resize();
    }
  }

  function getCharDelay(ch, baseDelay) {
    if (ch === '.' || ch === '!' || ch === '?' || ch === '…') return baseDelay * 5.5;
    if (ch === ',' || ch === ':' || ch === ';') return baseDelay * 2.8;
    if (ch === '—') return baseDelay * 3.2;
    if (ch === ' ') return baseDelay * 0.75;
    return baseDelay;
  }

  function extractTokens(sourceContainer, targetContainer) {
    const tokens = [];
    const parentMap = new Map();
    const liveNodes = new Map();
    liveNodes.set(sourceContainer, targetContainer);

    const paragraphs = Array.from(sourceContainer.children).filter((el) => el.tagName === 'P');
    const roots = paragraphs.length ? paragraphs : [sourceContainer];

    roots.forEach((root, rootIdx) => {
      if (root !== sourceContainer) {
        parentMap.set(root, sourceContainer);
      }

      const textItems = [];

      function collect(node) {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.nodeValue.replace(/\s+/g, ' ');
          if (text) {
            textItems.push({ parentTemplate: node.parentNode, text });
          }
          return;
        }
        if (node.nodeType === Node.ELEMENT_NODE) {
          for (const child of node.childNodes) {
            if (child.nodeType === Node.ELEMENT_NODE) {
              parentMap.set(child, node);
            }
            collect(child);
          }
        }
      }

      collect(root);

      if (textItems.length) {
        textItems[0].text = textItems[0].text.replace(/^ +/, '');
        const last = textItems[textItems.length - 1];
        last.text = last.text.replace(/ +$/, '');
      }

      textItems.forEach((item) => {
        for (const ch of item.text) {
          tokens.push({ parentTemplate: item.parentTemplate, char: ch, pauseAfter: 0 });
        }
      });

      if (tokens.length && rootIdx < roots.length - 1) {
        tokens[tokens.length - 1].pauseAfter = 320;
      }
    });

    return { tokens, parentMap, liveNodes };
  }

  function ensureLiveNode(templateNode, parentMap, liveNodes) {
    if (liveNodes.has(templateNode)) {
      return liveNodes.get(templateNode);
    }

    const parentTemplate = parentMap.get(templateNode);
    if (!parentTemplate) {
      return liveNodes.values().next().value;
    }

    const parentLive = ensureLiveNode(parentTemplate, parentMap, liveNodes);
    const clone = templateNode.cloneNode(false);
    parentLive.appendChild(clone);
    liveNodes.set(templateNode, clone);
    return clone;
  }

  function createCursor() {
    const cursor = document.createElement('span');
    cursor.className = 'typing-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    return cursor;
  }

  function typeContainer(targetContainer, sourceContainer, baseDelay, onDone) {
    if (prefersReducedMotion()) {
      if (targetContainer !== sourceContainer) {
        targetContainer.innerHTML = sourceContainer.innerHTML;
      }
      if (onDone) onDone();
      return;
    }

    const { tokens, parentMap, liveNodes } = extractTokens(sourceContainer, targetContainer);
    if (!tokens.length) {
      if (onDone) onDone();
      return;
    }

    targetContainer.innerHTML = '';
    const cursor = createCursor();
    targetContainer.appendChild(cursor);

    let index = 0;
    let lastResize = 0;

    function step() {
      if (index >= tokens.length) {
        cursor.classList.add('cursor-done');
        notifyScrollResize();
        setTimeout(() => cursor.remove(), 320);
        if (onDone) onDone();
        return;
      }

      const token = tokens[index++];
      const parentLive = ensureLiveNode(token.parentTemplate, parentMap, liveNodes);

      const span = document.createElement('span');
      span.className = 'type-char';
      span.textContent = token.char;
      parentLive.appendChild(span);
      parentLive.appendChild(cursor);

      const now = performance.now();
      if (now - lastResize > 180) {
        lastResize = now;
        notifyScrollResize();
      }

      const delay = getCharDelay(token.char, baseDelay) + token.pauseAfter;
      setTimeout(step, delay);
    }

    step();
  }

  function typeTitle(titleEl, text, baseDelay, onDone) {
    if (prefersReducedMotion()) {
      titleEl.textContent = text;
      if (onDone) onDone();
      return;
    }

    titleEl.textContent = '';
    const cursor = createCursor();
    titleEl.appendChild(cursor);

    const chars = Array.from(text);
    let index = 0;

    function step() {
      if (index >= chars.length) {
        cursor.classList.add('cursor-done');
        setTimeout(() => cursor.remove(), 300);
        if (onDone) onDone();
        return;
      }

      const span = document.createElement('span');
      span.className = 'type-char';
      span.textContent = chars[index++];
      titleEl.insertBefore(span, cursor);

      setTimeout(step, baseDelay);
    }

    step();
  }

  function switchToRecap() {
    const titleEl = document.getElementById('about-title');
    const introEl = document.getElementById('about-intro');
    const recapEl = document.getElementById('about-recap');
    if (!titleEl || !introEl || !recapEl) return;

    titleEl.classList.add('about-hidden');
    introEl.classList.add('about-hidden');

    setTimeout(() => {
      introEl.classList.add('hidden');
      recapEl.classList.remove('hidden');

      if (prefersReducedMotion()) {
        titleEl.textContent = 'Итоги года';
        titleEl.classList.remove('about-hidden');
        recapEl.classList.remove('about-hidden');
        notifyScrollResize();
        return;
      }

      const tempWrap = recapEl.cloneNode(true);
      titleEl.textContent = '';
      titleEl.classList.remove('about-hidden');
      recapEl.innerHTML = '';
      recapEl.classList.remove('about-hidden');

      typeTitle(titleEl, 'Итоги года', 60, () => {
        typeContainer(recapEl, tempWrap, 30);
      });
    }, FADE_DURATION_MS);
  }

  function startSequence() {
    if (triggered) return;
    triggered = true;

    const introEl = document.getElementById('about-intro');
    if (!introEl) return;

    typeContainer(introEl, introEl, 35, () => {
      setTimeout(switchToRecap, SWITCH_DELAY_MS);
    });
  }

  function init() {
    if (initialized) return;
    initialized = true;

    applyGreeting();

    const section = document.getElementById('about');
    const introEl = document.getElementById('about-intro');
    if (!section || !introEl) return;

    const reduced = prefersReducedMotion();
    let introSnapshot = '';
    if (!reduced) {

      introSnapshot = introEl.innerHTML;
      introEl.style.minHeight = `${introEl.offsetHeight}px`;
      introEl.innerHTML = '';
    }

    const run = () => {
      if (reduced) {
        if (!triggered) {
          triggered = true;
          setTimeout(switchToRecap, SWITCH_DELAY_MS);
        }
        return;
      }
      introEl.innerHTML = introSnapshot;
      introEl.style.minHeight = '';
      startSequence();
    };

    if (!('IntersectionObserver' in window)) {
      run();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            observer.disconnect();
            run();
            break;
          }
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(section);
  }

  return { init, getNewYearGreeting };
})();
