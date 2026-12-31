window.GitHubContribGraph = (function () {
  const COLS = 52;
  const ROWS = 7;
  let contribGrid = [];
  let contribMonths = [];

  function setData(contributions) {
    contribGrid = Array.from({ length: COLS }, () => Array(ROWS).fill(0));
    contribMonths = [];
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    if (Array.isArray(contributions) && contributions.length) {
      const recent = contributions.slice(-COLS * ROWS);
      let lastMonth = -1;

      recent.forEach((day, idx) => {
        const col = Math.floor(idx / ROWS);
        const row = idx % ROWS;
        if (col < COLS && row < ROWS) {
          contribGrid[col][row] = Math.min(4, Math.max(0, day.level || 0));
          if (row === 0 && day.date) {
            const m = new Date(day.date).getMonth();
            if (m !== lastMonth) {
              contribMonths.push({ col, label: monthNames[m] });
              lastMonth = m;
            }
          }
        }
      });
    } else {
      for (let m = 0; m < 12; m++) {
        contribMonths.push({ col: Math.floor((m * COLS) / 12), label: monthNames[m] });
      }
      for (let c = 0; c < COLS; c++) {
        for (let r = 0; r < ROWS; r++) {
          const seed = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
          const v = seed - Math.floor(seed);
          contribGrid[c][r] = v > 0.88 ? 3 : v > 0.76 ? 2 : v > 0.62 ? 1 : 0;
        }
      }
    }

    draw();
  }

  function draw() {
    const canvas = document.getElementById('ghp-contrib-canvas');
    if (!canvas || !contribGrid.length) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const padLeft = 28;
    const padTop = 18;
    const gap = 3;
    const cell = Math.max(
      4,
      Math.min((w - padLeft - gap * (COLS - 1)) / COLS, (h - padTop - gap * (ROWS - 1)) / ROWS)
    );
    const gridW = COLS * cell + (COLS - 1) * gap;
    const startX = padLeft + Math.max(0, (w - padLeft - gridW) * 0.5);

    const levelColors = [
      'rgba(255, 255, 255, 0.055)',
      'rgba(139, 92, 246, 0.30)',
      'rgba(167, 139, 250, 0.55)',
      'rgba(192, 132, 252, 0.80)',
      '#d8b4fe',
    ];

    ctx.fillStyle = '#71717a';
    ctx.font = '10px "JetBrains Mono", monospace';
    for (const m of contribMonths) {
      ctx.fillText(m.label, startX + m.col * (cell + gap), 11);
    }

    const dayLabels = [
      { row: 1, label: 'Mon' },
      { row: 3, label: 'Wed' },
      { row: 5, label: 'Fri' },
    ];
    for (const d of dayLabels) {
      ctx.fillText(d.label, 0, padTop + d.row * (cell + gap) + cell * 0.8);
    }

    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const x = startX + c * (cell + gap);
        const y = padTop + r * (cell + gap);
        ctx.fillStyle = levelColors[contribGrid[c][r] || 0];
        ctx.beginPath();
        ctx.roundRect(x, y, cell, cell, 2.5);
        ctx.fill();
      }
    }
  }

  return { setData, draw };
})();
