window.RepoHighlight = (function () {
  const EXT_TO_LANG = {
    js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript',
    ts: 'typescript', tsx: 'typescript',
    html: 'xml', htm: 'xml', xml: 'xml', svg: 'xml',
    css: 'css', scss: 'scss', less: 'less',
    json: 'json', java: 'java', kt: 'kotlin', kts: 'kotlin',
    cs: 'csharp', py: 'python',
    cpp: 'cpp', cc: 'cpp', cxx: 'cpp', c: 'c', h: 'c', hpp: 'cpp',
    rs: 'rust', go: 'go',
    sh: 'bash', bash: 'bash', zsh: 'bash',
    bat: 'dos', cmd: 'dos', ps1: 'powershell',
    gradle: 'groovy', groovy: 'groovy', properties: 'properties',
    yml: 'yaml', yaml: 'yaml', toml: 'ini', ini: 'ini',
    md: 'markdown', sql: 'sql', lua: 'lua', nix: 'nix', dockerfile: 'dockerfile',
  };

  function detectLanguage(filename) {
    const lower = (filename || '').toLowerCase();
    if (lower === 'dockerfile') return 'dockerfile';
    if (lower === 'gradlew') return 'bash';
    const dot = lower.lastIndexOf('.');
    if (dot === -1) return null;
    return EXT_TO_LANG[lower.slice(dot + 1)] || null;
  }

  function highlightToLines(code, filename) {
    let html = window.GHUtils.escapeHtml(code);

    if (window.hljs) {
      try {
        const lang = detectLanguage(filename);
        if (lang && window.hljs.getLanguage(lang)) {
          html = window.hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
        } else {
          html = window.hljs.highlightAuto(code).value;
        }
      } catch (e) {
        html = window.GHUtils.escapeHtml(code);
      }
    }

    const rawLines = html.split(/\r?\n/);
    const openTags = [];
    return rawLines.map((line) => {
      const prefix = openTags.join('');
      const tagRe = /<(\/?)span([^>]*)>/g;
      let match;
      while ((match = tagRe.exec(line)) !== null) {
        if (match[1] === '/') openTags.pop();
        else openTags.push(`<span${match[2]}>`);
      }
      return prefix + line + '</span>'.repeat(openTags.length);
    });
  }

  function buildCodeTable(codeText, filename) {
    const scrollWrap = document.createElement('div');
    scrollWrap.className = 'gh-code-scroll';

    const table = document.createElement('table');
    table.className = 'gh-code-table';
    const tbody = document.createElement('tbody');

    const lines = highlightToLines(codeText, filename);
    lines.forEach((lineHtml, idx) => {
      const tr = document.createElement('tr');
      const tdNum = document.createElement('td');
      tdNum.className = 'gh-line-num';
      tdNum.textContent = String(idx + 1);

      const tdCode = document.createElement('td');
      tdCode.className = 'gh-line-code';
      tdCode.innerHTML = lineHtml || ' ';

      tr.appendChild(tdNum);
      tr.appendChild(tdCode);
      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    scrollWrap.appendChild(table);
    return scrollWrap;
  }

  return { buildCodeTable };
})();
