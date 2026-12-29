import { assets } from '../engine/assets.js';
import { audio } from '../engine/audio.js';
import { drawStringLights } from '../engine/renderer.js';

const MENU_ITEMS = [
  { id: 'arcade', label: 'ARCADE' },
  { id: 'versus', label: 'VERSUS LOCAL' },
  { id: 'training', label: 'ENTRENAMIENTO' },
  { id: 'options', label: 'OPCIONES' },
];

export class TitleScreen {
  constructor(app) {
    this.app = app;
    this.cursor = 0;
    this.itemBoxes = [];
    this.soundBox = { x: 1144, y: 642, w: 50, h: 50 };
    this.fullBox = { x: 1206, y: 642, w: 50, h: 50 };
  }

  enter() {
    audio.startBgm('menu');
  }

  update(input) {
    if (input.wasPressed('ArrowUp', 'KeyW')) {
      this.cursor = (this.cursor - 1 + MENU_ITEMS.length) % MENU_ITEMS.length;
      audio.menuMove();
    }
    if (input.wasPressed('ArrowDown', 'KeyS')) {
      this.cursor = (this.cursor + 1) % MENU_ITEMS.length;
      audio.menuMove();
    }
    if (input.wasPressed('Enter', 'Space')) {
      this._activate(MENU_ITEMS[this.cursor].id);
    }
  }

  handleMouseMove(x, y) {
    for (let i = 0; i < this.itemBoxes.length; i++) {
      const b = this.itemBoxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (this.cursor !== i) {
          this.cursor = i;
          audio.menuMove();
        }
        return;
      }
    }
  }

  handleClick(x, y) {
    audio.unlock();
    if (this._inBox(x, y, this.soundBox)) {
      audio.toggleMute();
      return;
    }
    if (this._inBox(x, y, this.fullBox)) {
      this.app.toggleFullscreen();
      return;
    }
    for (let i = 0; i < this.itemBoxes.length; i++) {
      if (this._inBox(x, y, this.itemBoxes[i])) {
        this.cursor = i;
        this._activate(MENU_ITEMS[i].id);
        return;
      }
    }
  }

  _inBox(x, y, b) {
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  }

  _activate(id) {
    audio.unlock();
    audio.menuConfirm();
    if (id === 'options') {
      this.app.goTo('options');
    } else {
      this.app.selectedMode = id;
      this.app.goTo('select');
    }
  }

  render(ctx, time) {
    // Base background illustration (matches Stream Fighting layout)
    if (assets.titleBg) {
      ctx.drawImage(assets.titleBg, 0, 0, 1280, 720);
      // Soft dark left vignette so logo & menu pop effortlessly
      const vig = ctx.createLinearGradient(0, 0, 620, 0);
      vig.addColorStop(0, 'rgba(8, 4, 24, 0.72)');
      vig.addColorStop(0.65, 'rgba(8, 4, 24, 0.35)');
      vig.addColorStop(1, 'rgba(8, 4, 24, 0)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, 620, 720);
    } else {
      // Rich synthwave fallback background with portraits collage
      const sky = ctx.createLinearGradient(0, 0, 0, 720);
      sky.addColorStop(0, '#09031f');
      sky.addColorStop(0.55, '#1d0b44');
      sky.addColorStop(1, '#120729');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1280, 720);

      // Retro striped synthwave sun
      const sunX = 820;
      const sunY = 300;
      const sunR = 230;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();
      const sGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      sGrad.addColorStop(0, '#ff3b7c');
      sGrad.addColorStop(0.5, '#ff7b3b');
      sGrad.addColorStop(1, '#ffd166');
      ctx.fillStyle = sGrad;
      ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
      ctx.fillStyle = '#14082b';
      for (let y = sunY + 20; y < sunY + sunR; y += 28) {
        ctx.fillRect(sunX - sunR, y, sunR * 2, Math.max(4, (y - sunY) * 0.08));
      }
      ctx.restore();

      // City skyline silhouette
      ctx.fillStyle = '#100729';
      for (let x = 0; x < 1280; x += 48) {
        const bh = 90 + ((x * 37) % 190);
        ctx.fillRect(x, 720 - bh, 42, bh);
        ctx.fillStyle = '#38e8ff';
        for (let wy = 720 - bh + 18; wy < 700; wy += 24) {
          if (((x + wy) * 13) % 5 === 0) ctx.fillRect(x + 8, wy, 6, 8);
          if (((x + wy) * 7) % 4 === 0) ctx.fillRect(x + 24, wy, 6, 8);
        }
        ctx.fillStyle = '#100729';
      }

      // Arrange available fighter portraits nicely on the right 62%
      const slots = [
        { id: 'franco', x: 750, y: 120, s: 225, border: '#ff6b35' },
        { id: 'chane', x: 990, y: 145, s: 200, border: '#56ccf2' },
        { id: 'facundo', x: 525, y: 310, s: 235, border: '#38e8ff' },
        { id: 'eze', x: 770, y: 355, s: 235, border: '#4ade80' },
        { id: 'franquito', x: 1015, y: 340, s: 215, border: '#ffd166' },
      ];
      for (const sl of slots) {
        const img = assets.portraits[sl.id];
        ctx.save();
        ctx.fillStyle = '#0d071c';
        ctx.fillRect(sl.x - 5, sl.y - 5, sl.s + 10, sl.s + 10);
        if (img) ctx.drawImage(img, sl.x, sl.y, sl.s, sl.s);
        ctx.strokeStyle = sl.border;
        ctx.lineWidth = 5;
        ctx.strokeRect(sl.x - 3, sl.y - 3, sl.s + 6, sl.s + 6);
        ctx.restore();
      }
      drawStringLights(ctx, time, 24, 24, 24);
    }

    // Subtle twinkling pixel stars over the left dark sky
    ctx.save();
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 79) % 440) + 18;
      const sy = ((i * 53) % 300) + 70;
      const alpha = 0.25 + 0.65 * Math.abs(Math.sin(time * 0.002 + i * 1.4));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = i % 3 === 0 ? '#ffd166' : '#ffffff';
      ctx.fillRect(sx, sy, i % 4 === 0 ? 4 : 2, i % 4 === 0 ? 4 : 2);
    }
    ctx.restore();

    // 3D Skewed Arcade Title Logo: UPSO FIGHTING
    ctx.save();
    ctx.translate(64, 152);
    ctx.transform(1, -0.04, -0.16, 1, 0, 0);

    // UPSO
    ctx.font = 'italic 900 116px "Anton", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#120624';
    ctx.strokeText('UPSO', 0, 0);
    // 3D extrusion
    ctx.fillStyle = '#0c1f3d';
    ctx.fillText('UPSO', 6, 8);
    const upsoGrad = ctx.createLinearGradient(0, -58, 0, 58);
    upsoGrad.addColorStop(0, '#ffffff');
    upsoGrad.addColorStop(0.55, '#d6f5ff');
    upsoGrad.addColorStop(0.56, '#7dd3fc');
    upsoGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = upsoGrad;
    ctx.fillText('UPSO', 0, 0);

    // FIGHTING
    ctx.font = 'italic 900 108px "Anton", sans-serif';
    ctx.strokeText('FIGHTING', 0, 98);
    ctx.fillStyle = '#7c120d';
    ctx.fillText('FIGHTING', 6, 106);
    const fightGrad = ctx.createLinearGradient(0, 44, 0, 152);
    fightGrad.addColorStop(0, '#fff7b2');
    fightGrad.addColorStop(0.45, '#ffd166');
    fightGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = fightGrad;
    ctx.fillText('FIGHTING', 0, 98);

    // Skewed yellow badge (matches "by DOT DAGER" badge!)
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#120624';
    ctx.lineWidth = 4;
    ctx.fillRect(108, 158, 304, 40);
    ctx.strokeRect(108, 158, 304, 40);
    ctx.fillStyle = '#a30013';
    ctx.fillRect(108, 158, 18, 40);
    ctx.font = 'italic 700 22px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#160926';
    ctx.textAlign = 'center';
    ctx.fillText('SEDE BAHÍA BLANCA', 268, 180);
    ctx.restore();

    // Left Arcade Menu
    this.itemBoxes = [];
    const menuX = 76;
    const menuY = 398;
    const rowH = 56;

    MENU_ITEMS.forEach((item, i) => {
      const y = menuY + i * rowH;
      const selected = i === this.cursor;
      const box = { x: menuX - 18, y: y - 22, w: 356, h: 48 };
      this.itemBoxes.push(box);

      ctx.save();
      if (selected) {
        const pulse = 1 + Math.sin(time * 0.01) * 0.015;
        ctx.translate(box.x, box.y + box.h / 2);
        ctx.scale(pulse, pulse);
        ctx.translate(-box.x, -(box.y + box.h / 2));

        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#120624';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(box.x + 8, box.y);
        ctx.lineTo(box.x + box.w, box.y);
        ctx.lineTo(box.x + box.w - 22, box.y + box.h);
        ctx.lineTo(box.x - 4, box.y + box.h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Play arrow indicator
        ctx.fillStyle = '#120624';
        ctx.beginPath();
        ctx.moveTo(box.x + 22, y - 10);
        ctx.lineTo(box.x + 38, y + 2);
        ctx.lineTo(box.x + 22, y + 14);
        ctx.closePath();
        ctx.fill();
      }

      ctx.font = 'italic 900 32px "Anton", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (selected) {
        ctx.fillStyle = '#120624';
        ctx.fillText(item.label, menuX + 34, y + 3);
      } else {
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#100720';
        ctx.strokeText(item.label, menuX + 34, y + 3);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(item.label, menuX + 34, y + 3);
      }
      ctx.restore();
    });

    // Bottom-left key hint pills
    const drawHint = (x, key, text) => {
      ctx.save();
      ctx.font = '700 16px "Chakra Petch", sans-serif';
      const kw = ctx.measureText(key).width + 18;
      ctx.fillStyle = 'rgba(12, 6, 28, 0.85)';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.fillRect(x, 654, kw, 32);
      ctx.strokeRect(x, 654, kw, 32);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(key, x + kw / 2, 671);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(text, x + kw + 10, 671);
      ctx.restore();
      return x + kw + 10 + ctx.measureText(text).width + 26;
    };

    ctx.save();
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    let hx = 32;
    hx = drawHint(hx, '↑↓', 'MOVER');
    drawHint(hx, 'ENTER', 'ELEGIR');
    ctx.restore();

    // Bottom-right Sound & Fullscreen buttons
    const drawIconBtn = (b, drawFn) => {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 8, 30, 0.85)';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      drawFn(b.x + b.w / 2, b.y + b.h / 2);
      ctx.restore();
    };

    drawIconBtn(this.soundBox, (cx, cy) => {
      ctx.fillStyle = audio.muted ? '#ff3b6b' : '#ffd166';
      ctx.fillRect(cx - 12, cy - 6, 8, 12);
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 6);
      ctx.lineTo(cx + 6, cy - 13);
      ctx.lineTo(cx + 6, cy + 13);
      ctx.lineTo(cx - 4, cy + 6);
      ctx.closePath();
      ctx.fill();
      if (audio.muted) {
        ctx.strokeStyle = '#ff3b6b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + 9, cy - 6);
        ctx.lineTo(cx + 18, cy + 6);
        ctx.moveTo(cx + 18, cy - 6);
        ctx.lineTo(cx + 9, cy + 6);
        ctx.stroke();
      }
    });

    drawIconBtn(this.fullBox, (cx, cy) => {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      const d = 12;
      const l = 6;
      ctx.beginPath();
      ctx.moveTo(cx - d, cy - d + l); ctx.lineTo(cx - d, cy - d); ctx.lineTo(cx - d + l, cy - d);
      ctx.moveTo(cx + d - l, cy - d); ctx.lineTo(cx + d, cy - d); ctx.lineTo(cx + d, cy - d + l);
      ctx.moveTo(cx - d, cy + d - l); ctx.lineTo(cx - d, cy + d); ctx.lineTo(cx - d + l, cy + d);
      ctx.moveTo(cx + d - l, cy + d); ctx.lineTo(cx + d, cy + d); ctx.lineTo(cx + d, cy + d - l);
      ctx.stroke();
    });
  }
}
