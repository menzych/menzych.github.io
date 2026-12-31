window.GHUtils = (function () {
  const LANG_COLORS = {
    JavaScript: '#f1e05a',
    TypeScript: '#3178c6',
    HTML: '#e34c26',
    CSS: '#563d7c',
    Python: '#3572a5',
    Java: '#b07219',
    Kotlin: '#a97bff',
    'C#': '#178600',
    'C++': '#f34b7d',
    C: '#555555',
    Rust: '#dea584',
    Go: '#00add8',
    Shell: '#89e051',
    Batchfile: '#c1f12e',
    Nix: '#7e7eff',
    Lua: '#000080',
  };

  function pluralize(count, one, few, many) {
    const mod100 = Math.abs(count) % 100;
    const mod10 = mod100 % 10;
    if (mod100 > 10 && mod100 < 20) return many;
    if (mod10 > 1 && mod10 < 5) return few;
    if (mod10 === 1) return one;
    return many;
  }

  function formatSize(bytes) {
    if (typeof bytes !== 'number' || bytes < 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function decodeBase64Utf8(base64Str) {
    const clean = (base64Str || '').replace(/\s/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  function encodePathSegments(path) {
    return (path || '')
      .split('/')
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join('/');
  }

  function resolveRelativePath(baseDir, relPath) {
    const cleanRel = relPath.split('#')[0].split('?')[0].replace(/^\.\//, '');
    const stack = baseDir ? baseDir.split('/').filter(Boolean) : [];
    for (const part of cleanRel.split('/')) {
      if (!part || part === '.') continue;
      if (part === '..') stack.pop();
      else stack.push(part);
    }
    return stack.join('/');
  }

  function readCache(key, ttlMs) {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || Date.now() - parsed.savedAt > ttlMs) return null;
      return parsed.data;
    } catch (e) {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
    } catch (e) {}
  }

  async function fetchJson(url, timeoutMs) {
    const controller = timeoutMs ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: controller ? controller.signal : undefined,
      });
      if (res.status === 204) return { data: [], res };
      if (!res.ok) {
        const err = new Error(`GitHub API ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return { data: await res.json(), res };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function mapExternalUrl(href) {
    if (!href) return null;

    const ghRel = href.match(/^https?:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/releases(?:\/.*)?$/i);
    if (ghRel) return `/htmls/releases?repo=${ghRel[1]}#${ghRel[1]}`;

    const ghRepo = href.match(/^https?:\/\/github\.com\/([\w.-]+\/[\w.-]+)(?:\/(?:tree|blob)\/[^/]+\/(.+))?\/?$/i);
    if (ghRepo) {
      const sub = ghRepo[2] ? `&path=${encodeURIComponent(ghRepo[2])}` : '';
      return `/htmls/repo?repo=${ghRepo[1]}${sub}#${ghRepo[1]}`;
    }

    const ghUser = href.match(/^https?:\/\/github\.com\/([\w.-]+)\/?$/i);
    if (ghUser) return `/htmls/github/${encodeURIComponent(ghUser[1])}`;

    return null;
  }

  function resolveRepoFromLocation() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = (params.get('repo') || '').trim();
    if (/^[\w.-]+\/[\w.-]+$/.test(fromQuery)) return fromQuery;

    const rawHash = decodeURIComponent((window.location.hash || '').replace(/^#/, '').trim());
    if (/^[\w.-]+\/[\w.-]+$/.test(rawHash)) return rawHash;

    try {
      const saved = (sessionStorage.getItem('selected_repo') || '').trim();
      if (/^[\w.-]+\/[\w.-]+$/.test(saved)) return saved;
    } catch (e) {}

    return '';
  }

  function notifyLayoutUpdate() {
    if (window.SmoothScroll && typeof window.SmoothScroll.resize === 'function') {
      window.SmoothScroll.resize();
    }
    if (window.SnowEngine && typeof window.SnowEngine.refreshSurfaces === 'function') {
      window.SnowEngine.refreshSurfaces();
    }
  }

  return {
    LANG_COLORS,
    pluralize,
    formatSize,
    escapeHtml,
    decodeBase64Utf8,
    encodePathSegments,
    resolveRelativePath,
    readCache,
    writeCache,
    fetchJson,
    mapExternalUrl,
    resolveRepoFromLocation,
    notifyLayoutUpdate,
  };
})();
