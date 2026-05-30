class MapRenderer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.cellSize = 40;
    this.padding = 20;

    // Smooth interpolation
    this.lerpX = 0;
    this.lerpY = 0;
    this.lerpFactor = 0.12;

    // Particles
    this.collectParticles = [];
  }

  setCellSize(mapW, mapH) {
    const maxW = this.canvas.width - this.padding * 2;
    const maxH = this.canvas.height - this.padding * 2;
    this.cellSize = Math.max(16, Math.min(Math.floor(maxW / mapW), Math.floor(maxH / mapH), 52));
  }

  addCollectParticles(x, y) {
    const cx = x * this.cellSize + this.padding + this.cellSize / 2;
    const cy = y * this.cellSize + this.padding + this.cellSize / 2;
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 / 16) * i + Math.random() * 0.3;
      const speed = 1.5 + Math.random() * 3;
      this.collectParticles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.015 + Math.random() * 0.015,
        size: Math.random() * 5 + 2,
        color: ['#ffd700', '#ffaa00', '#ff8800', '#ff4444', '#ffffff'][Math.floor(Math.random() * 5)]
      });
    }
  }

  render(sim) {
    if (!sim || !sim.mapData) return;
    const ctx = this.ctx;
    const grid = sim.mapData.grid;
    const rows = grid.length;
    const cols = grid[0].length;

    this.setCellSize(cols, rows);
    const cs = this.cellSize;
    const px = this.padding;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Background gradient
    const grad = ctx.createRadialGradient(
      this.canvas.width/2, this.canvas.height/2, 0,
      this.canvas.width/2, this.canvas.height/2, this.canvas.width * 0.7
    );
    grad.addColorStop(0, '#0f1520');
    grad.addColorStop(1, '#090a0f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw cells
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cell = grid[y][x];
        const cx = px + x * cs;
        const cy = px + y * cs;

        if (cell === 1) {
          ctx.fillStyle = '#1c2333';
          ctx.fillRect(cx, cy, cs, cs);
          ctx.strokeStyle = '#2d3548';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx, cy, cs, cs);
          ctx.fillStyle = '#21283a';
          ctx.fillRect(cx + 2, cy + 2, cs - 4, 1);
          ctx.fillRect(cx + 2, cy + 2, 1, cs - 4);
        } else if (cell === 2) {
          ctx.fillStyle = '#0f1f1a';
          ctx.fillRect(cx, cy, cs, cs);
          ctx.strokeStyle = '#1a3a2a';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx, cy, cs, cs);
          const pulse = Math.sin(Date.now() / 500) * 0.15 + 0.85;
          ctx.fillStyle = `rgba(63, 185, 80, ${pulse * 0.12})`;
          ctx.fillRect(cx + 2, cy + 2, cs - 4, cs - 4);
          ctx.fillStyle = '#3fb950';
          ctx.font = `${cs * 0.55}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🏁', cx + cs/2, cy + cs/2);
        } else if (cell === 3) {
          const key = `${x},${y}`;
          const collected = sim.collected.includes(key);
          ctx.fillStyle = collected ? '#0d1117' : '#1a1520';
          ctx.fillRect(cx, cy, cs, cs);
          ctx.strokeStyle = collected ? '#1c2333' : '#2a1a3a';
          ctx.lineWidth = collected ? 0.5 : 1;
          ctx.strokeRect(cx, cy, cs, cs);
          if (!collected) {
            const glow = Math.sin(Date.now() / 400 + x + y) * 0.1 + 0.9;
            ctx.fillStyle = `rgba(255, 215, 0, ${glow * 0.08})`;
            ctx.fillRect(cx + 2, cy + 2, cs - 4, cs - 4);
            ctx.fillStyle = '#ffd700';
            ctx.font = `${cs * 0.45}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🍎', cx + cs/2, cy + cs/2);
          }
        } else if (cell === 5) {
          ctx.fillStyle = '#1a0f0f';
          ctx.fillRect(cx, cy, cs, cs);
          ctx.strokeStyle = '#2a1a1a';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx, cy, cs, cs);
          const hPulse = Math.sin(Date.now() / 300 + x * 2) * 0.15 + 0.85;
          ctx.fillStyle = `rgba(248, 81, 73, ${hPulse * 0.08})`;
          ctx.fillRect(cx + 2, cy + 2, cs - 4, cs - 4);
          ctx.fillStyle = '#ff4444';
          ctx.font = `${cs * 0.45}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚡', cx + cs/2, cy + cs/2);
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#0d1117' : '#0f1520';
          ctx.fillRect(cx, cy, cs, cs);
        }
      }
    }

    // Grid lines
    ctx.strokeStyle = '#1c2333';
    ctx.lineWidth = 0.5;
    for (let y = 0; y <= rows; y++) {
      ctx.beginPath();
      ctx.moveTo(px, px + y * cs);
      ctx.lineTo(px + cols * cs, px + y * cs);
      ctx.stroke();
    }
    for (let x = 0; x <= cols; x++) {
      ctx.beginPath();
      ctx.moveTo(px + x * cs, px);
      ctx.lineTo(px + x * cs, px + rows * cs);
      ctx.stroke();
    }

    // Robot
    if (sim.robot) {
      const targetX = px + sim.robot.x * cs + cs / 2;
      const targetY = px + sim.robot.y * cs + cs / 2;

      // Smooth lerp toward target
      if (this.lerpX === 0 && this.lerpY === 0) {
        this.lerpX = targetX;
        this.lerpY = targetY;
      }
      this.lerpX += (targetX - this.lerpX) * this.lerpFactor;
      this.lerpY += (targetY - this.lerpY) * this.lerpFactor;

      const rx = this.lerpX;
      const ry = this.lerpY;
      const size = cs * 0.35;

      // Glow
      const grad2 = ctx.createRadialGradient(rx, ry, 0, rx, ry, size * 2.5);
      grad2.addColorStop(0, 'rgba(88, 166, 255, 0.15)');
      grad2.addColorStop(1, 'rgba(88, 166, 255, 0)');
      ctx.fillStyle = grad2;
      ctx.beginPath();
      ctx.arc(rx, ry, size * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.beginPath();
      ctx.arc(rx, ry, size, 0, Math.PI * 2);
      const bodyGrad = ctx.createRadialGradient(rx - size*0.3, ry - size*0.3, 0, rx, ry, size);
      bodyGrad.addColorStop(0, '#79c0ff');
      bodyGrad.addColorStop(0.6, '#58a6ff');
      bodyGrad.addColorStop(1, '#1a6dff');
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = '#1a4a8a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Direction indicator
      const dirAngle = [0, Math.PI/2, Math.PI, -Math.PI/2][sim.robot.dir];
      const tipX = rx + Math.cos(dirAngle) * size * 1.3;
      const tipY = ry + Math.sin(dirAngle) * size * 1.3;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(tipX, tipY);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Direction triangle overlay (fallback if emoji doesn't render)
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(dirAngle);
      ctx.beginPath();
      ctx.moveTo(-size * 0.4, -size * 0.35);
      ctx.lineTo(-size * 0.4, size * 0.35);
      ctx.lineTo(size * 0.7, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fill();
      ctx.restore();

      // Face emoji
      ctx.fillStyle = '#ffffff';
      ctx.font = `${size * 0.8}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🤖', rx, ry);
    }

    // Particles
    this.collectParticles = this.collectParticles.filter(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04;
      p.vx *= 0.98;
      p.life -= p.decay || 0.02;
      if (p.life > 0) {
        ctx.globalAlpha = p.life * 0.8;
        ctx.fillStyle = p.color;
        const s = p.size * (0.5 + p.life * 0.5);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        return true;
      }
      return false;
    });

    // ─── PLANNED PATH OVERLAY ───
    const _wp = window.__rp && window.__rp.wp;
    const _pp = window.__rp && window.__rp.pp;
    if (_wp && _wp.length > 1) {
      ctx.strokeStyle = 'rgba(88, 166, 255, 0.2)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      for (let i = 0; i < _wp.length; i++) {
        const wx = px + _wp[i][0] * cs + cs / 2;
        const wy = px + _wp[i][1] * cs + cs / 2;
        if (i === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Highlight next waypoint
      const nxtIdx = _pp ? _pp.i + 1 : 0;
      if (nxtIdx < _wp.length) {
        const wx = px + _wp[nxtIdx][0] * cs + cs / 2;
        const wy = px + _wp[nxtIdx][1] * cs + cs / 2;
        ctx.fillStyle = 'rgba(255, 215, 0, 0.5)';
        ctx.beginPath();
        ctx.arc(wx, wy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 215, 0, 0.8)';
        ctx.font = '7px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', wx, wy);
      }
    }

    // ─── STATUS OVERLAY (bottom-left) ───
    ctx.fillStyle = 'rgba(9, 10, 15, 0.8)';
    ctx.fillRect(px, px + rows * cs - 26, 220, 22);
    ctx.fillStyle = '#8b949e';
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (sim.robot) {
      const dirNames = ['N','E','S','W'];
      const dirStr = dirNames[sim.robot.dir] || '?';
      const stepInfo = (_pp && _wp) ? ` wp:${_pp.i}/${_wp.length-1}` : '';
      ctx.fillText(`(${sim.robot.x},${sim.robot.y}) ${dirStr}  steps:${sim.steps} score:${sim.score}${stepInfo}`, px + 8, px + rows * cs - 15);
    }

    // ─── TOP-LEFT OVERLAY ───
    ctx.fillStyle = 'rgba(9, 10, 15, 0.75)';
    ctx.fillRect(px, 6, 180, 22);
    ctx.fillStyle = sim.done ? '#3fb950' : '#8b949e';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Lv.${sim.mapData.complexity}  ${sim.mapData.name}`, px + 10, 17);

    if (sim.done) {
      ctx.fillStyle = 'rgba(63, 185, 80, 0.15)';
      ctx.fillRect(px + cols * cs - 90, 6, 80, 22);
      ctx.fillStyle = '#3fb950';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓ COMPLETE', px + cols * cs - 12, 17);
    }
  }
}
