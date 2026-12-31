window.SnowSprites = (function () {
  function create() {
    const sprites = [];

    const crystal = document.createElement('canvas');
    crystal.width = 32;
    crystal.height = 32;
    const cctx = crystal.getContext('2d');
    cctx.translate(16, 16);
    cctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    cctx.lineCap = 'round';
    cctx.shadowColor = 'rgba(220, 215, 255, 0.8)';
    cctx.shadowBlur = 3;
    for (let i = 0; i < 6; i++) {
      cctx.save();
      cctx.rotate((i * Math.PI) / 3);
      cctx.lineWidth = 1.4;
      cctx.beginPath();
      cctx.moveTo(0, 0);
      cctx.lineTo(0, -11);
      cctx.stroke();

      cctx.lineWidth = 1.0;
      cctx.beginPath();
      cctx.moveTo(0, -5);
      cctx.lineTo(-3.2, -7.8);
      cctx.moveTo(0, -5);
      cctx.lineTo(3.2, -7.8);
      cctx.moveTo(0, -8.2);
      cctx.lineTo(-2.2, -10.2);
      cctx.moveTo(0, -8.2);
      cctx.lineTo(2.2, -10.2);
      cctx.stroke();
      cctx.restore();
    }
    sprites.push(crystal);

    const puff = document.createElement('canvas');
    puff.width = 24;
    puff.height = 24;
    const pctx = puff.getContext('2d');
    const blobs = [
      { x: 12, y: 12, r: 6.5 },
      { x: 9.5, y: 11, r: 4.5 },
      { x: 14.5, y: 12.5, r: 4.5 },
      { x: 12, y: 9.5, r: 4.2 },
    ];
    for (const b of blobs) {
      const g = pctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      g.addColorStop(0.55, 'rgba(236, 232, 252, 0.6)');
      g.addColorStop(1, 'rgba(236, 232, 252, 0)');
      pctx.fillStyle = g;
      pctx.beginPath();
      pctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      pctx.fill();
    }
    sprites.push(puff);

    const grain = document.createElement('canvas');
    grain.width = 16;
    grain.height = 16;
    const gctx = grain.getContext('2d');
    const gg = gctx.createRadialGradient(8, 8, 0, 8, 8, 7);
    gg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    gg.addColorStop(0.45, 'rgba(240, 236, 255, 0.55)');
    gg.addColorStop(1, 'rgba(240, 236, 255, 0)');
    gctx.fillStyle = gg;
    gctx.beginPath();
    gctx.arc(8, 8, 7, 0, Math.PI * 2);
    gctx.fill();
    sprites.push(grain);

    return sprites;
  }

  return { create };
})();
