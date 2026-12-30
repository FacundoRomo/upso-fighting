// Retro arcade pixel particles, hit sparks, dust clouds, and floating combat callouts

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.floatingTexts = [];
    this.ambientDust = [];
    this._seedAmbient();
  }

  _seedAmbient() {
    this.ambientDust = [];
    for (let i = 0; i < 42; i++) {
      this.ambientDust.push({
        x: Math.random() * 1280,
        y: Math.random() * 640,
        size: Math.random() < 0.35 ? 4 : Math.random() < 0.6 ? 3 : 2,
        vx: (Math.random() - 0.5) * 0.35,
        vy: 0.15 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        isCross: Math.random() < 0.25,
      });
    }
  }

  clearCombat() {
    this.particles = [];
    this.floatingTexts = [];
  }

  spawnHitSpark(x, y, color = '#ffd166', heavy = false) {
    const count = heavy ? 18 : 10;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = (heavy ? 5.5 : 3.5) + Math.random() * (heavy ? 8 : 5);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        life: 14 + Math.floor(Math.random() * 12),
        maxLife: 24,
        size: heavy ? 5 + Math.random() * 5 : 4 + Math.random() * 3,
        color: i % 3 === 0 ? '#ffffff' : color,
        gravity: 0.22,
        shape: 'square',
      });
    }
    // Central starburst flash
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: heavy ? 9 : 6,
      maxLife: heavy ? 9 : 6,
      size: heavy ? 54 : 34,
      color,
      gravity: 0,
      shape: 'star',
    });
  }

  spawnBlockSpark(x, y) {
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * 4.5,
        vy: Math.sin(ang) * 4.5,
        life: 12,
        maxLife: 12,
        size: 5,
        color: i % 2 === 0 ? '#38e8ff' : '#ffffff',
        gravity: 0,
        shape: 'square',
      });
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 11,
      maxLife: 11,
      size: 46,
      color: '#38e8ff',
      gravity: 0,
      shape: 'ring',
    });
  }

  spawnDust(x, y, dir = 0, count = 6) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y - Math.random() * 6,
        vx: dir * (1.2 + Math.random() * 2.5) + (Math.random() - 0.5) * 2,
        vy: -0.8 - Math.random() * 2.2,
        life: 16 + Math.floor(Math.random() * 10),
        maxLife: 26,
        size: 6 + Math.random() * 6,
        color: 'rgba(235, 225, 210, 0.72)',
        gravity: -0.05,
        shape: 'square',
      });
    }
  }

  spawnTrail(x, y, color, count = 3) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -0.6 - Math.random() * 1.2,
        life: 12 + Math.floor(Math.random() * 8),
        maxLife: 20,
        size: 4 + Math.random() * 4,
        color,
        gravity: -0.04,
        shape: 'square',
      });
    }
  }

  spawnKoBurst(x, y, color = '#ff6b35') {
    for (let i = 0; i < 42; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 13;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 3,
        life: 28 + Math.floor(Math.random() * 22),
        maxLife: 50,
        size: 5 + Math.random() * 7,
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#ffd166' : color,
        gravity: 0.25,
        shape: 'square',
      });
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 18,
      maxLife: 18,
      size: 130,
      color: '#ffd166',
      gravity: 0,
      shape: 'ring',
    });
  }

  spawnCapacitorExplosion(x, y) {
    // Dramatic fiery core + cyan electric arcs + grey smoke puffs
    const colors = ['#ffffff', '#ffd166', '#ff6b35', '#38e8ff', '#475569'];
    for (let i = 0; i < 32; i++) {
      const ang = (Math.PI * 2 * i) / 32 + (Math.random() - 0.5) * 0.35;
      const spd = 2.8 + Math.random() * 11;
      const isSmoke = i % 5 === 4;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isSmoke ? 3.2 : 1.8),
        life: isSmoke ? 34 : 18 + Math.floor(Math.random() * 14),
        maxLife: isSmoke ? 34 : 32,
        size: isSmoke ? 12 + Math.random() * 8 : 5 + Math.random() * 6,
        color: colors[i % colors.length],
        gravity: isSmoke ? -0.06 : 0.22,
        shape: 'square',
      });
    }
    this.particles.push({
      x, y, vx: 0, vy: 0, life: 12, maxLife: 12, size: 78, color: '#ffd166', gravity: 0, shape: 'star',
    });
    this.particles.push({
      x, y, vx: 0, vy: 0, life: 18, maxLife: 18, size: 125, color: '#38e8ff', gravity: 0, shape: 'ring',
    });
  }

  spawnHealSparkles(x, y) {
    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 68,
        y: y + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -1.8 - Math.random() * 2.8,
        life: 24 + Math.floor(Math.random() * 16),
        maxLife: 40,
        size: i % 2 === 0 ? 7 : 5,
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#4ade80' : '#a7f3d0',
        gravity: -0.04,
        shape: 'square',
      });
    }
    this.particles.push({
      x, y: y + 10, vx: 0, vy: 0, life: 18, maxLife: 18, size: 84, color: '#4ade80', gravity: 0, shape: 'ring',
    });
  }

  spawnBeardSparks(x, y, dir = 1) {
    const colors = ['#3b2416', '#1f120b', '#ff6b35', '#ffd166'];
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 24,
        vx: dir * (3 + Math.random() * 7),
        vy: (Math.random() - 0.5) * 6,
        life: 14 + Math.floor(Math.random() * 10),
        maxLife: 24,
        size: 4 + Math.random() * 5,
        color: colors[i % colors.length],
        gravity: 0.16,
        shape: 'square',
      });
    }
  }

  spawnGrassSpray(x, y, dir = 1) {
    const colors = ['#4ade80', '#22c55e', '#15803d', '#a3e635', '#78350f'];
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y - Math.random() * 12,
        vx: -dir * (3 + Math.random() * 6) + (Math.random() - 0.5) * 3,
        vy: -3 - Math.random() * 6,
        life: 20 + Math.floor(Math.random() * 12),
        maxLife: 32,
        size: 5 + Math.random() * 4,
        color: colors[i % colors.length],
        gravity: 0.28,
        shape: 'square',
      });
    }
  }

  spawnVapePuffs(x, y) {
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 1.8,
        vy: -0.7 - Math.random() * 1.6,
        life: 38 + Math.floor(Math.random() * 24),
        maxLife: 62,
        size: 16 + Math.random() * 18,
        grow: 0.7 + Math.random() * 0.65,
        color: i % 3 === 0 ? '236, 240, 250' : '208, 214, 232',
        gravity: -0.015,
        shape: 'smoke',
      });
    }
  }

  spawnElectricSparks(x, y) {
    const colors = ['#ffffff', '#38e8ff', '#fde047', '#60a5fa'];
    for (let i = 0; i < 14; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 9;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 10 + Math.floor(Math.random() * 10),
        maxLife: 20,
        size: 5 + Math.random() * 4,
        color: colors[i % colors.length],
        gravity: 0.08,
        shape: 'square',
      });
    }
  }

  spawnPaperFlutter(x, y) {
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 36,
        y: y + (Math.random() - 0.5) * 36,
        vx: (Math.random() - 0.5) * 7,
        vy: -2 - Math.random() * 5,
        life: 26 + Math.floor(Math.random() * 18),
        maxLife: 44,
        size: 9 + Math.random() * 4,
        color: i % 4 === 0 ? '#ef4444' : '#f8fafc',
        gravity: 0.14,
        shape: 'square',
      });
    }
  }

  spawnCodeBits(x, y, dir = 1) {
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y + (Math.random() - 0.5) * 18,
        vx: dir * (1.8 + Math.random() * 4.5),
        vy: -1.6 - Math.random() * 3.0,
        life: 16 + Math.floor(Math.random() * 12),
        maxLife: 28,
        size: i % 3 === 0 ? 5 : 4,
        color: i % 3 === 0 ? '#ffffff' : '#38e8ff',
        gravity: 0.06,
        shape: 'square',
      });
    }
  }

  spawnSteamWisps(x, y, count = 5) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 22,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -1.2 - Math.random() * 1.4,
        life: 26 + Math.floor(Math.random() * 16),
        maxLife: 42,
        size: 8 + Math.random() * 6,
        grow: 0.28 + Math.random() * 0.22,
        color: '238, 248, 246',
        gravity: -0.02,
        shape: 'smoke',
      });
    }
  }

  spawnKeycapBurst(x, y) {
    const colors = ['#1e293b', '#334155', '#f8fafc', '#38e8ff'];
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI * (0.12 + Math.random() * 0.76);
      const spd = 4.5 + Math.random() * 9.5;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.2,
        life: 28 + Math.floor(Math.random() * 18),
        maxLife: 46,
        size: i % 4 === 3 ? 5 : 7 + Math.random() * 3,
        color: colors[i % colors.length],
        gravity: 0.32,
        shape: 'square',
      });
    }
  }

  spawnGroundCracks(x, y, color = '#94a3b8') {
    for (let i = 0; i < 14; i++) {
      const isSpark = i % 3 === 0;
      const spread = (Math.random() - 0.5) * 12;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y - 4,
        vx: spread,
        vy: -4.2 - Math.random() * 6.5,
        life: isSpark ? 18 + Math.floor(Math.random() * 10) : 26 + Math.floor(Math.random() * 14),
        maxLife: 40,
        size: isSpark ? 5 + Math.random() * 3 : 6 + Math.random() * 5,
        color: isSpark ? color : i % 2 === 0 ? '#1e293b' : '#475569',
        gravity: 0.34,
        shape: 'square',
      });
    }
    this.particles.push({
      x,
      y: y - 2,
      vx: 0,
      vy: 0,
      life: 16,
      maxLife: 16,
      size: 112,
      color,
      gravity: 0,
      shape: 'ring',
    });
  }

  spawnExhaustPuffs(x, y, dir = 1) {
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 10,
        vx: -dir * (1.4 + Math.random() * 2.2) + (Math.random() - 0.5) * 0.8,
        vy: -1.4 - Math.random() * 1.8,
        life: 24 + Math.floor(Math.random() * 16),
        maxLife: 40,
        size: 9 + Math.random() * 8,
        grow: 0.45 + Math.random() * 0.3,
        color: '90, 96, 112',
        gravity: -0.025,
        shape: 'smoke',
      });
    }
  }

  spawnCallout(x, y, text, color = '#ffd166', size = 24) {
    this.floatingTexts.push({
      x,
      y,
      vy: -1.8,
      text,
      color,
      size,
      life: 38,
      maxLife: 38,
    });
  }

  update(dtScale = 1) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dtScale;
      p.y += p.vy * dtScale;
      p.vy += p.gravity * dtScale;
      if (p.shape === 'smoke') {
        p.size += (p.grow || 0.75) * dtScale;
        p.vx *= 0.985;
      }
      p.life -= dtScale;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y += t.vy * dtScale;
      t.vy *= 0.96;
      t.life -= dtScale;
      if (t.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    for (const d of this.ambientDust) {
      d.x += d.vx;
      d.y += d.vy;
      d.phase += 0.04;
      if (d.y > 650) {
        d.y = -10;
        d.x = Math.random() * 1280;
      }
      if (d.x < -10) d.x = 1290;
      if (d.x > 1290) d.x = -10;
    }
  }

  renderAmbientDust(ctx, time) {
    ctx.save();
    for (const d of this.ambientDust) {
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(d.phase + time * 0.002));
      ctx.globalAlpha = twinkle * 0.85;
      ctx.fillStyle = d.size >= 4 ? '#fff7d6' : '#ffffff';
      if (d.isCross) {
        const s = d.size + 1;
        ctx.fillRect(Math.round(d.x - s), Math.round(d.y), s * 2 + 1, 2);
        ctx.fillRect(Math.round(d.x), Math.round(d.y - s), 2, s * 2 + 1);
      } else {
        ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
      }
    }
    ctx.restore();
  }

  render(ctx) {
    ctx.save();
    for (const p of this.particles) {
      const ratio = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = ratio;
      if (p.shape === 'smoke') {
        const alpha = Math.sin(ratio * Math.PI) * 0.42;
        const r = p.size;
        const grad = ctx.createRadialGradient(p.x, p.y, r * 0.08, p.x, p.y, r);
        grad.addColorStop(0, `rgba(246, 248, 255, ${alpha})`);
        grad.addColorStop(0.48, `rgba(${p.color}, ${alpha * 0.65})`);
        grad.addColorStop(1, `rgba(170, 180, 205, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'square') {
        const s = Math.max(2, Math.round(p.size * (0.4 + ratio * 0.6)));
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
      } else if (p.shape === 'star') {
        const r = p.size * (1.2 - ratio * 0.5);
        ctx.translate(p.x, p.y);
        ctx.rotate(ratio * 0.6);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const rad = i % 2 === 0 ? r : r * 0.35;
          const a = (Math.PI * i) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else if (p.shape === 'ring') {
        const r = p.size * (1.2 - ratio * 0.7);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5 * ratio + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (const t of this.floatingTexts) {
      const ratio = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = Math.min(1, ratio * 1.6);
      ctx.font = `italic 900 ${t.size}px "Anton", "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#12081c';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }
}
