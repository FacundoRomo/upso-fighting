import { audio } from '../engine/audio.js';
import { drawStringLights } from '../engine/renderer.js';

const DIFFICULTIES = ['easy', 'normal', 'hard'];
const DIFF_LABELS = { easy: 'FÁCIL', normal: 'NORMAL', hard: 'DIFÍCIL' };
const TIMERS = [60, 75, 99];

export class OptionsScreen {
  constructor(app) {
    this.app = app;
    this.cursor = 0;
    this.rowBoxes = [];
  }

  enter() {
    this.cursor = 0;
  }

  _getRows() {
    return [
      { id: 'difficulty', label: 'DIFICULTAD CPU', value: DIFF_LABELS[this.app.options.difficulty] },
      { id: 'timer', label: 'TIEMPO POR ROUND', value: `${this.app.options.timer} SEG` },
      { id: 'bgm', label: 'MÚSICA ARCADE', value: audio.bgmEnabled ? 'ACTIVADA' : 'DESACTIVADA' },
      { id: 'sfx', label: 'SONIDO GENERAL', value: audio.muted ? 'SILENCIADO' : 'ACTIVADO' },
      { id: 'back', label: 'VOLVER AL MENÚ', value: 'ENTER' },
    ];
  }

  _adjust(id, dir) {
    if (id === 'difficulty') {
      const i = DIFFICULTIES.indexOf(this.app.options.difficulty);
      this.app.options.difficulty = DIFFICULTIES[(i + dir + DIFFICULTIES.length) % DIFFICULTIES.length];
    } else if (id === 'timer') {
      const i = TIMERS.indexOf(this.app.options.timer);
      this.app.options.timer = TIMERS[(i + dir + TIMERS.length) % TIMERS.length];
    } else if (id === 'bgm') {
      audio.setBgmEnabled(!audio.bgmEnabled);
    } else if (id === 'sfx') {
      audio.toggleMute();
    } else if (id === 'back') {
      audio.menuBack();
      this.app.goTo('title');
      return;
    }
    audio.menuMove();
  }

  update(input) {
    const rows = this._getRows();
    if (input.wasPressed('Escape')) {
      audio.menuBack();
      this.app.goTo('title');
      return;
    }
    if (input.wasPressed('ArrowUp', 'KeyW')) {
      this.cursor = (this.cursor - 1 + rows.length) % rows.length;
      audio.menuMove();
    }
    if (input.wasPressed('ArrowDown', 'KeyS')) {
      this.cursor = (this.cursor + 1) % rows.length;
      audio.menuMove();
    }
    if (input.wasPressed('ArrowLeft', 'KeyA')) {
      this._adjust(rows[this.cursor].id, -1);
    }
    if (input.wasPressed('ArrowRight', 'KeyD')) {
      this._adjust(rows[this.cursor].id, 1);
    }
    if (input.wasPressed('Enter', 'Space')) {
      this._adjust(rows[this.cursor].id, 1);
    }
  }

  handleMouseMove(x, y) {
    for (let i = 0; i < this.rowBoxes.length; i++) {
      const b = this.rowBoxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        this.cursor = i;
        return;
      }
    }
  }

  handleClick(x, y) {
    audio.unlock();
    const rows = this._getRows();
    for (let i = 0; i < this.rowBoxes.length; i++) {
      const b = this.rowBoxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        this.cursor = i;
        this._adjust(rows[i].id, 1);
        return;
      }
    }
  }

  render(ctx, time) {
    const bg = ctx.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, '#09041c');
    bg.addColorStop(1, '#1c0b3a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1280, 720);
    drawStringLights(ctx, time, 20, 18, 22);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 60px "Anton", sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#0e071c';
    ctx.strokeText('OPCIONES Y CONTROLES', 640, 108);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('OPCIONES Y CONTROLES', 640, 108);
    ctx.restore();

    const rows = this._getRows();
    this.rowBoxes = [];
    rows.forEach((r, i) => {
      const y = 178 + i * 64;
      const sel = i === this.cursor;
      const box = { x: 260, y: y - 24, w: 760, h: 52 };
      this.rowBoxes.push(box);

      ctx.save();
      ctx.fillStyle = sel ? '#ffd166' : 'rgba(20, 12, 42, 0.9)';
      ctx.strokeStyle = sel ? '#ffffff' : '#4f3f73';
      ctx.lineWidth = 3;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.strokeRect(box.x, box.y, box.w, box.h);

      ctx.font = 'italic 900 26px "Anton", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = sel ? '#120624' : '#f8fafc';
      ctx.fillText(r.label, box.x + 28, y + 2);

      ctx.textAlign = 'right';
      ctx.fillStyle = sel ? '#a30013' : '#38e8ff';
      ctx.fillText(r.id === 'back' ? '← ESC' : `◀  ${r.value}  ▶`, box.x + box.w - 28, y + 2);
      ctx.restore();
    });

    // Control reference card
    ctx.save();
    ctx.fillStyle = 'rgba(11, 6, 26, 0.9)';
    ctx.strokeStyle = '#38e8ff';
    ctx.lineWidth = 2;
    ctx.fillRect(190, 514, 900, 168);
    ctx.strokeRect(190, 514, 900, 168);

    ctx.textAlign = 'left';
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38e8ff';
    ctx.fillText('JUGADOR 1  (WASD)', 230, 554);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillText('Mover: W / A / S / D     Dash: Doble toque A o D', 230, 588);
    ctx.fillText('Golpe: F   •   Patada: G   •   Especial: H   •   Súper: R', 230, 620);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('En modo 1P también podés usar Flechas + J/K/L/O o Z/X/C/V', 230, 654);

    ctx.fillStyle = '#ff3b6b';
    ctx.font = '700 18px "Chakra Petch", sans-serif';
    ctx.fillText('JUGADOR 2  (VERSUS LOCAL)', 690, 554);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillText('Mover: Flechas           Dash: Doble toque ← o →', 690, 588);
    ctx.fillText('Golpe: J   •   Patada: K   •   Especial: L   •   Súper: O', 690, 620);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Pausa: ESC / P   •   Silenciar: M', 690, 654);
    ctx.restore();
  }
}
