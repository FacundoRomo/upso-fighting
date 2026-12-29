import { assets } from './engine/assets.js';
import { audio } from './engine/audio.js';
import { InputManager } from './engine/input.js';
import { TitleScreen } from './screens/titleScreen.js';
import { SelectScreen } from './screens/selectScreen.js';
import { VsScreen } from './screens/vsScreen.js';
import { FightScreen } from './screens/fightScreen.js';
import { OptionsScreen } from './screens/optionsScreen.js';

const CANVAS_W = 1280;
const CANVAS_H = 720;

class UpsoFightingApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.input = new InputManager();
    this.input.onFirstInteraction = () => audio.unlock();

    this.selectedMode = 'arcade'; // 'arcade' | 'versus' | 'training'
    this.p1Id = 'facundo';
    this.p2Id = 'franco';
    this.stageId = 'upso';
    this.arcadeLadder = ['franco', 'franquito', 'chane', 'eze'];
    this.arcadeStage = 0;
    this.options = {
      difficulty: 'normal',
      timer: 75,
    };

    this.screens = {
      title: new TitleScreen(this),
      select: new SelectScreen(this),
      vs: new VsScreen(this),
      fight: new FightScreen(this),
      options: new OptionsScreen(this),
    };
    this.activeKey = 'loading';
    this.lastTime = 0;
    this.acc = 0;
    this.stepMs = 1000 / 60;

    this._bindPointer();
    this._loop = this._loop.bind(this);
  }

  _canvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  }

  _bindPointer() {
    this.canvas.addEventListener('mousemove', (e) => {
      const s = this.screens[this.activeKey];
      if (!s || !s.handleMouseMove) return;
      const { x, y } = this._canvasCoords(e);
      s.handleMouseMove(x, y);
    });
    this.canvas.addEventListener('mousedown', (e) => {
      audio.unlock();
      const s = this.screens[this.activeKey];
      if (!s || !s.handleClick) return;
      const { x, y } = this._canvasCoords(e);
      s.handleClick(x, y);
    });
  }

  toggleFullscreen() {
    const el = document.getElementById('stage-frame');
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  goTo(key) {
    this.activeKey = key;
    const s = this.screens[key];
    if (s && s.enter) s.enter();
  }

  async start() {
    requestAnimationFrame(this._loop);
    await assets.loadAll();
    this.goTo('title');
  }

  _renderLoading(ctx) {
    ctx.fillStyle = '#09031f';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 68px "Anton", sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('UPSO FIGHTING', 640, 300);

    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#38e8ff';
    ctx.fillText('CARGANDO SEDE BAHÍA BLANCA...', 640, 360);

    const bw = 460;
    const bx = (CANVAS_W - bw) / 2;
    ctx.fillStyle = '#1b1136';
    ctx.fillRect(bx, 396, bw, 24);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(bx, 396, bw * assets.progress, 24);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, 396, bw, 24);
  }

  _loop(now) {
    if (!this.lastTime) this.lastTime = now;
    const dt = Math.min(64, now - this.lastTime);
    this.lastTime = now;
    this.acc += dt;

    const screen = this.screens[this.activeKey];
    while (this.acc >= this.stepMs) {
      if (screen && screen.update) {
        screen.update(this.input);
      }
      this.input.tick();
      this.acc -= this.stepMs;
    }

    this.ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    if (this.activeKey === 'loading') {
      this._renderLoading(this.ctx);
    } else if (screen && screen.render) {
      screen.render(this.ctx, now);
    }

    requestAnimationFrame(this._loop);
  }
}

const app = new UpsoFightingApp();
app.start();
