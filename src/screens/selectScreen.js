import { FIGHTERS } from '../data/fighters.js';
import { STAGES } from '../data/stages.js';
import { assets } from '../engine/assets.js';
import { audio } from '../engine/audio.js';
import { drawStringLights } from '../engine/renderer.js';

const FRAME_SIZE = 256;

export class SelectScreen {
  constructor(app) {
    this.app = app;
    this.p1Idx = 0;
    this.p2Idx = 1;
    this.stageIdx = 0;
    this.phase = 'p1'; // 'p1' | 'p2' (for versus local)
    this.cardBoxes = [];
    this.stageBoxes = [];
    this.confirmBox = { x: 470, y: 632, w: 340, h: 52 };
    this.backBox = { x: 32, y: 24, w: 120, h: 42 };
  }

  enter() {
    this.phase = 'p1';
    this.p1Idx = Math.max(0, FIGHTERS.findIndex((f) => f.id === this.app.p1Id));
    this.p2Idx = Math.max(0, FIGHTERS.findIndex((f) => f.id === this.app.p2Id));
    if (this.app.selectedMode === 'arcade' && this.p2Idx === this.p1Idx) {
      this.p2Idx = (this.p1Idx + 1) % FIGHTERS.length;
    }
    this.stageIdx = Math.max(0, STAGES.findIndex((s) => s.id === this.app.stageId));
  }

  update(input) {
    if (input.wasPressed('Escape')) {
      audio.menuBack();
      if (this.phase === 'p2') {
        this.phase = 'p1';
      } else {
        this.app.goTo('title');
      }
      return;
    }

    if (input.wasPressed('Tab', 'KeyQ', 'KeyE')) {
      this.stageIdx = (this.stageIdx + 1) % STAGES.length;
      audio.menuMove();
    }

    const cols = 4;
    const rows = Math.ceil(FIGHTERS.length / cols);
    if (this.phase === 'p1') {
      if (input.wasPressed('ArrowLeft', 'KeyA')) {
        this.p1Idx = (this.p1Idx - 1 + FIGHTERS.length) % FIGHTERS.length;
        audio.menuMove();
      }
      if (input.wasPressed('ArrowRight', 'KeyD')) {
        this.p1Idx = (this.p1Idx + 1) % FIGHTERS.length;
        audio.menuMove();
      }
      if (input.wasPressed('ArrowUp', 'KeyW')) {
        this.p1Idx = (this.p1Idx - cols + rows * cols) % FIGHTERS.length;
        audio.menuMove();
      }
      if (input.wasPressed('ArrowDown', 'KeyS')) {
        this.p1Idx = (this.p1Idx + cols) % FIGHTERS.length;
        audio.menuMove();
      }
      if (input.wasPressed('Enter', 'Space', 'KeyF')) {
        this._confirmStep();
      }
    } else {
      if (input.wasPressed('ArrowLeft', 'KeyA')) {
        this.p2Idx = (this.p2Idx - 1 + FIGHTERS.length) % FIGHTERS.length;
        audio.menuMove();
      }
      if (input.wasPressed('ArrowRight', 'KeyD')) {
        this.p2Idx = (this.p2Idx + 1) % FIGHTERS.length;
        audio.menuMove();
      }
      if (input.wasPressed('ArrowUp', 'KeyW')) {
        this.p2Idx = (this.p2Idx - cols + rows * cols) % FIGHTERS.length;
        audio.menuMove();
      }
      if (input.wasPressed('ArrowDown', 'KeyS')) {
        this.p2Idx = (this.p2Idx + cols) % FIGHTERS.length;
        audio.menuMove();
      }
      if (input.wasPressed('Enter', 'Space', 'KeyJ', 'KeyF')) {
        this._confirmStep();
      }
    }
  }

  _confirmStep() {
    audio.menuConfirm();
    if (this.app.selectedMode === 'versus' && this.phase === 'p1') {
      this.phase = 'p2';
      if (this.p2Idx === this.p1Idx) {
        this.p2Idx = (this.p1Idx + 1) % FIGHTERS.length;
      }
      return;
    }
    this._launchMatch();
  }

  _launchMatch() {
    const p1 = FIGHTERS[this.p1Idx];
    let p2 = FIGHTERS[this.p2Idx];
    this.app.p1Id = p1.id;
    this.app.stageId = STAGES[this.stageIdx].id;

    if (this.app.selectedMode === 'arcade') {
      // Build 4-fighter tournament ladder excluding player's pick
      const ladder = FIGHTERS.filter((f) => f.id !== p1.id).map((f) => f.id);
      this.app.arcadeLadder = ladder;
      this.app.arcadeStage = 0;
      p2 = FIGHTERS.find((f) => f.id === ladder[0]);
    } else if (this.app.selectedMode === 'training' && p2.id === p1.id) {
      p2 = FIGHTERS[(this.p1Idx + 1) % FIGHTERS.length];
    }

    this.app.p2Id = p2.id;
    this.app.goTo('vs');
  }

  handleMouseMove(x, y) {
    for (let i = 0; i < this.cardBoxes.length; i++) {
      const b = this.cardBoxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (this.phase === 'p1' && this.p1Idx !== i) {
          this.p1Idx = i;
          audio.menuMove();
        } else if (this.phase === 'p2' && this.p2Idx !== i) {
          this.p2Idx = i;
          audio.menuMove();
        }
        return;
      }
    }
  }

  handleClick(x, y) {
    audio.unlock();
    if (this._inBox(x, y, this.backBox)) {
      audio.menuBack();
      if (this.phase === 'p2') this.phase = 'p1';
      else this.app.goTo('title');
      return;
    }
    for (let i = 0; i < this.stageBoxes.length; i++) {
      if (this._inBox(x, y, this.stageBoxes[i])) {
        this.stageIdx = i;
        audio.menuMove();
        return;
      }
    }
    for (let i = 0; i < this.cardBoxes.length; i++) {
      if (this._inBox(x, y, this.cardBoxes[i])) {
        if (this.phase === 'p1') this.p1Idx = i;
        else this.p2Idx = i;
        this._confirmStep();
        return;
      }
    }
    if (this._inBox(x, y, this.confirmBox)) {
      this._confirmStep();
    }
  }

  _inBox(x, y, b) {
    return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  }

  _drawFighterPreview(ctx, fighter, x, floorY, facing, time, label, color) {
    const strip = assets.sprites[fighter.id];
    const bob = Math.sin(time * 0.008) * 3;
    ctx.save();

    // Spotlight glow circle behind fighter
    const rad = ctx.createRadialGradient(x, floorY - 110, 12, x, floorY - 110, 140);
    rad.addColorStop(0, `${color}55`);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(x - 160, floorY - 260, 320, 290);

    // Ground ellipse
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(x, floorY + 2, 64, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    if (strip) {
      const s = 1.15 * (fighter.renderScale || 1);
      ctx.save();
      ctx.translate(x, floorY + bob);
      ctx.scale(facing * s, s);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(strip, 0, 0, FRAME_SIZE, FRAME_SIZE, -128, -246, 256, 256);
      ctx.restore();
    } else if (assets.portraits[fighter.id]) {
      ctx.save();
      ctx.drawImage(assets.portraits[fighter.id], x - 75, floorY - 190, 150, 150);
      ctx.restore();
    }

    // Label pill
    ctx.fillStyle = fighter.isBoss ? '#ffd166' : color;
    ctx.fillRect(x - 56, floorY - 274, 112, 24);
    ctx.font = 'italic 900 15px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#0e071c';
    ctx.textAlign = 'center';
    ctx.fillText(fighter.isBoss ? `${label} • JEFE` : label, x, floorY - 257);

    ctx.font = 'italic 900 40px "Anton", sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#0b0416';
    ctx.strokeText(fighter.name, x, floorY + 38);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(fighter.name, x, floorY + 38);

    // Stat bars
    const bx = x - 115;
    let by = floorY + 52;
    const stats = [
      ['VIDA', fighter.stats.vida, '#4ade80'],
      ['VEL', fighter.stats.velocidad, '#38e8ff'],
      ['POD', fighter.stats.poder, '#ff6b35'],
    ];
    for (const [k, v, c] of stats) {
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'left';
      ctx.fillText(k, bx, by + 11);
      ctx.fillStyle = '#1f1438';
      ctx.fillRect(bx + 42, by + 2, 180, 11);
      ctx.fillStyle = c;
      ctx.fillRect(bx + 42, by + 2, (180 * v) / 100, 11);
      ctx.strokeStyle = '#0d071c';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 42, by + 2, 180, 11);
      by += 18;
    }

    ctx.font = '700 13px "Chakra Petch", sans-serif';
    ctx.fillStyle = fighter.accentColor;
    ctx.textAlign = 'center';
    ctx.fillText(`ESP: ${fighter.special.name}`, x, by + 16);
    if (fighter.special.altName) {
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText(fighter.special.altName, x, by + 33);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`SÚPER: ${fighter.superMove.name}`, x, by + 50);
    } else {
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`SÚPER: ${fighter.superMove.name}`, x, by + 35);
    }
    ctx.restore();
  }

  render(ctx, time) {
    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, '#0d0624');
    bg.addColorStop(0.55, '#1d0d3d');
    bg.addColorStop(1, '#090414');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1280, 720);

    // Subtle diagonal stripe accent
    ctx.fillStyle = 'rgba(163, 0, 19, 0.16)';
    ctx.beginPath();
    ctx.moveTo(420, 0);
    ctx.lineTo(860, 0);
    ctx.lineTo(740, 720);
    ctx.lineTo(300, 720);
    ctx.closePath();
    ctx.fill();

    drawStringLights(ctx, time, 18, 16, 22);

    // Back button
    ctx.save();
    ctx.fillStyle = 'rgba(14,8,30,0.9)';
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 2;
    ctx.fillRect(this.backBox.x, this.backBox.y, this.backBox.w, this.backBox.h);
    ctx.strokeRect(this.backBox.x, this.backBox.y, this.backBox.w, this.backBox.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('← VOLVER', this.backBox.x + this.backBox.w / 2, this.backBox.y + 22);
    ctx.restore();

    // Header
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 54px "Anton", sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0f061f';
    const modeLabel =
      this.app.selectedMode === 'arcade'
        ? 'MODO ARCADE'
        : this.app.selectedMode === 'versus'
        ? 'VERSUS LOCAL'
        : 'ENTRENAMIENTO';
    const title = this.phase === 'p1' ? 'ELEGÍ TU LUCHADOR' : 'ELEGÍ AL JUGADOR 2';
    ctx.strokeText(title, 640, 62);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(title, 640, 62);

    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38e8ff';
    ctx.fillText(modeLabel, 640, 96);
    ctx.restore();

    // Left / Right Fighter Previews
    const p1 = FIGHTERS[this.p1Idx];
    const p2 = FIGHTERS[this.p2Idx];
    this._drawFighterPreview(ctx, p1, 225, 360, 1, time, 'JUGADOR 1', '#38e8ff');
    const rightLabel =
      this.app.selectedMode === 'versus'
        ? 'JUGADOR 2'
        : this.app.selectedMode === 'training'
        ? 'DUMMY'
        : 'RIVAL CPU';
    this._drawFighterPreview(ctx, p2, 1055, 360, -1, time, rightLabel, '#ff3b6b');

    // Roster portrait 4x2 arcade grid centered between previews
    this.cardBoxes = [];
    const cols = 4;
    const cardS = 82;
    const colGap = 14;
    const rowGap = 30;
    const totalW = cols * cardS + (cols - 1) * colGap;
    const startX = (1280 - totalW) / 2;
    const rowY0 = 114;

    FIGHTERS.forEach((f, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (cardS + colGap);
      const ry = rowY0 + row * (cardS + rowGap);
      const isP1 = i === this.p1Idx;
      const isP2 = i === this.p2Idx && (this.app.selectedMode === 'versus' || this.phase === 'p2');
      this.cardBoxes.push({ x, y: ry, w: cardS, h: cardS });

      ctx.save();
      ctx.fillStyle = '#140c29';
      ctx.fillRect(x, ry, cardS, cardS);
      const img = assets.portraits[f.id];
      if (img) ctx.drawImage(img, x + 3, ry + 3, cardS - 6, cardS - 6);

      ctx.lineWidth = isP1 || isP2 ? 5 : 2;
      ctx.strokeStyle = isP1 ? '#38e8ff' : isP2 ? '#ff3b6b' : '#584878';
      ctx.strokeRect(x, ry, cardS, cardS);

      if (isP1) {
        ctx.fillStyle = '#38e8ff';
        ctx.fillRect(x, ry - 18, 36, 17);
        ctx.fillStyle = '#090414';
        ctx.font = '900 12px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('J1', x + 18, ry - 5);
      }
      if (isP2) {
        ctx.fillStyle = '#ff3b6b';
        ctx.fillRect(x + cardS - 36, ry - 18, 36, 17);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 12px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('J2', x + cardS - 18, ry - 5);
      }

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'italic 700 13px "Anton", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.name, x + cardS / 2, ry + cardS + 16);
      ctx.restore();
    });

    // Stage Selector centered under 4x2 roster
    ctx.save();
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText('ESCENARIO  (TAB PARA CAMBIAR)', 640, 356);
    ctx.restore();

    this.stageBoxes = [];
    const sw = 216;
    const sh = 112;
    const sGap = 20;
    const sx0 = (1280 - (STAGES.length * sw + (STAGES.length - 1) * sGap)) / 2;
    const sy = 370;

    STAGES.forEach((st, i) => {
      const x = sx0 + i * (sw + sGap);
      const selected = i === this.stageIdx;
      this.stageBoxes.push({ x, y: sy, w: sw, h: sh });

      ctx.save();
      ctx.fillStyle = '#140c29';
      ctx.fillRect(x, sy, sw, sh);
      const img = assets.stages[st.id];
      if (img) ctx.drawImage(img, x + 3, sy + 3, sw - 6, sh - 6);
      else {
        ctx.fillStyle = st.id === 'upso' ? '#6b0f1a' : '#0f2c4c';
        ctx.fillRect(x + 3, sy + 3, sw - 6, sh - 6);
      }
      ctx.fillStyle = 'rgba(8,4,20,0.68)';
      ctx.fillRect(x + 3, sy + sh - 32, sw - 6, 29);
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = selected ? '#ffd166' : '#f1f5f9';
      ctx.textAlign = 'center';
      ctx.fillText(st.name, x + sw / 2, sy + sh - 13);
      ctx.strokeStyle = selected ? '#ffd166' : '#584878';
      ctx.lineWidth = selected ? 5 : 2;
      ctx.strokeRect(x, sy, sw, sh);
      ctx.restore();
    });

    // Quick Controls box
    ctx.save();
    ctx.fillStyle = 'rgba(13, 8, 28, 0.85)';
    ctx.strokeStyle = '#3f3063';
    ctx.lineWidth = 2;
    ctx.fillRect(390, 502, 500, 108);
    ctx.strokeRect(390, 502, 500, 108);
    ctx.textAlign = 'center';
    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38e8ff';
    ctx.fillText('J1:  WASD mover   |   F golpe   |   G patada   |   H especial   |   R súper', 640, 532);
    ctx.fillStyle = '#ff3b6b';
    ctx.fillText(
      this.app.selectedMode === 'versus'
        ? 'J2:  FLECHAS mover   |   J golpe   |   K patada   |   L especial   |   O súper'
        : '(También podés jugar con FLECHAS + J/K/L/O o Z/X/C/V)',
      640,
      562
    );
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Doble toque ←/→ para Dash  •  Mantener atrás para Bloquear', 640, 592);
    ctx.restore();

    // Confirm button
    const cb = this.confirmBox;
    ctx.save();
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#0e071c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cb.x + 12, cb.y);
    ctx.lineTo(cb.x + cb.w, cb.y);
    ctx.lineTo(cb.x + cb.w - 12, cb.y + cb.h);
    ctx.lineTo(cb.x, cb.y + cb.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = 'italic 900 30px "Anton", sans-serif';
    ctx.fillStyle = '#120624';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const btnText =
      this.app.selectedMode === 'versus' && this.phase === 'p1'
        ? 'CONFIRMAR J1 →'
        : '¡A PELEAR!';
    ctx.fillText(btnText, cb.x + cb.w / 2, cb.y + cb.h / 2 + 2);
    ctx.restore();
  }
}
