import { FIGHTER_MAP } from '../data/fighters.js';
import { STAGE_MAP } from '../data/stages.js';
import { assets } from '../engine/assets.js';
import { audio } from '../engine/audio.js';

export class VsScreen {
  constructor(app) {
    this.app = app;
    this.timer = 0;
    this.duration = 115; // ~1.9 seconds
  }

  enter() {
    this.timer = 0;
    audio.roundBell();
  }

  update(input) {
    this.timer++;
    if (this.timer >= this.duration || input.wasPressed('Enter', 'Space')) {
      this.app.goTo('fight');
    }
  }

  handleClick() {
    this.app.goTo('fight');
  }

  render(ctx, time) {
    const p1 = FIGHTER_MAP[this.app.p1Id];
    const p2 = FIGHTER_MAP[this.app.p2Id];
    const stage = STAGE_MAP[this.app.stageId];

    const t = Math.min(1, this.timer / 20);
    const slide = 1 - Math.pow(1 - t, 3);

    // Background split
    ctx.fillStyle = '#09031c';
    ctx.fillRect(0, 0, 1280, 720);

    // Stage dimmed backdrop
    const stImg = assets.stages[stage.id];
    if (stImg) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.drawImage(stImg, 0, 0, 1280, 720);
      ctx.restore();
    }

    // Left panel (P1)
    ctx.save();
    ctx.translate(-(1 - slide) * 520, 0);
    ctx.fillStyle = '#062c4a';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(700, 0);
    ctx.lineTo(540, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38e8ff';
    ctx.lineWidth = 8;
    ctx.stroke();

    const p1Img = assets.portraits[p1.id];
    if (p1Img) {
      ctx.drawImage(p1Img, 90, 130, 340, 340);
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 6;
      ctx.strokeRect(90, 130, 340, 340);
    }
    ctx.font = 'italic 900 72px "Anton", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#080416';
    ctx.textAlign = 'center';
    ctx.strokeText(p1.name, 260, 540);
    ctx.fillText(p1.name, 260, 540);
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38e8ff';
    ctx.fillText(p1.title.toUpperCase(), 260, 578);
    ctx.restore();

    // Right panel (P2)
    ctx.save();
    ctx.translate((1 - slide) * 520, 0);
    ctx.fillStyle = '#4a0b1d';
    ctx.beginPath();
    ctx.moveTo(740, 0);
    ctx.lineTo(1280, 0);
    ctx.lineTo(1280, 720);
    ctx.lineTo(580, 720);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ff3b6b';
    ctx.lineWidth = 8;
    ctx.stroke();

    const p2Img = assets.portraits[p2.id];
    if (p2Img) {
      ctx.drawImage(p2Img, 850, 130, 340, 340);
      ctx.strokeStyle = '#ff3b6b';
      ctx.lineWidth = 6;
      ctx.strokeRect(850, 130, 340, 340);
    }
    ctx.font = 'italic 900 72px "Anton", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#080416';
    ctx.textAlign = 'center';
    ctx.strokeText(p2.name, 1020, 540);
    ctx.fillText(p2.name, 1020, 540);
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(p2.title.toUpperCase(), 1020, 578);
    ctx.restore();

    // Giant VS emblem
    const pulse = 1 + Math.sin(time * 0.015) * 0.04;
    ctx.save();
    ctx.translate(640, 330);
    ctx.scale(pulse, pulse);
    ctx.transform(1, 0, -0.14, 1, 0, 0);
    ctx.font = 'italic 900 170px "Anton", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#0a0417';
    ctx.strokeText('VS', 0, 0);
    const vg = ctx.createLinearGradient(0, -80, 0, 80);
    vg.addColorStop(0, '#fff7b2');
    vg.addColorStop(0.5, '#ffd166');
    vg.addColorStop(1, '#ea580c');
    ctx.fillStyle = vg;
    ctx.fillText('VS', 0, 0);
    ctx.restore();

    // Stage badge & Arcade progress
    ctx.save();
    ctx.fillStyle = 'rgba(10, 5, 24, 0.9)';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.fillRect(390, 626, 500, 64);
    ctx.strokeRect(390, 626, 500, 64);
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 26px "Anton", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(stage.name, 640, 654);
    ctx.font = '700 16px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#ffd166';
    const sub =
      this.app.selectedMode === 'arcade'
        ? `COMBATE ${this.app.arcadeStage + 1} / ${this.app.arcadeLadder.length}  •  ${stage.subtitle}`
        : stage.subtitle;
    ctx.fillText(sub, 640, 678);
    ctx.restore();
  }
}
