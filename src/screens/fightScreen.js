import { FIGHTER_MAP, pickQuote } from '../data/fighters.js';
import { STAGE_MAP } from '../data/stages.js';
import { audio } from '../engine/audio.js';
import { AIController } from '../engine/ai.js';
import { CombatEngine, createFighterState } from '../engine/combat.js';
import { ParticleSystem } from '../engine/particles.js';
import { GameRenderer } from '../engine/renderer.js';

export class FightScreen {
  constructor(app) {
    this.app = app;
    this.particles = new ParticleSystem();
    this.combat = new CombatEngine(audio, this.particles);
    this.ai = new AIController(app.options.difficulty);
    this.f1 = null;
    this.f2 = null;
    this.stage = null;
    this.roundNum = 1;
    this.phaseTimer = 0;
    this.paused = false;
    this.pauseCursor = 0;
    this.postMatch = null; // null | { winnerSlot, champion }
    this.postCursor = 0;
    this.debugHitboxes = false;
    this.dummyActive = false;
    this.pauseBox = { x: 1204, y: 118, w: 48, h: 48 };
    this.overlayBoxes = [];
  }

  enter() {
    this.stage = STAGE_MAP[this.app.stageId];
    const d1 = FIGHTER_MAP[this.app.p1Id];
    const d2 = FIGHTER_MAP[this.app.p2Id];
    this.f1 = createFighterState(d1, 0, 350, this.stage.floorY);
    this.f2 = createFighterState(d2, 1, 930, this.stage.floorY);
    this.ai = new AIController(this.app.options.difficulty);
    this.roundNum = 1;
    this.paused = false;
    this.postMatch = null;
    this.pauseCursor = 0;
    this.postCursor = 0;
    this.dummyActive = false;
    this.particles.clearCombat();
    audio.startBgm('fight');
    this._startRound();
  }

  _startRound() {
    const isTraining = this.app.selectedMode === 'training';
    this.combat.resetRound(this.f1, this.f2, this.app.options.timer, isTraining);
    this.combat.roundPhase = 'intro';
    this.phaseTimer = 0;
    const label = isTraining ? 'ENTRENAMIENTO' : `ROUND ${this.roundNum}`;
    this.combat.setBanner(label, this.stage.name, 75, '#ffd166');
    audio.roundBell();
  }

  _getPauseOptions() {
    return ['CONTINUAR', 'REINICIAR PELEA', 'ELEGIR LUCHADOR', 'MENÚ PRINCIPAL'];
  }

  _getPostOptions() {
    if (this.app.selectedMode === 'arcade') {
      if (this.postMatch.winnerSlot === 0 && !this.postMatch.champion) {
        return ['SIGUIENTE RIVAL', 'ELEGIR LUCHADOR', 'MENÚ PRINCIPAL'];
      }
      return ['JUGAR DE NUEVO', 'ELEGIR LUCHADOR', 'MENÚ PRINCIPAL'];
    }
    return ['REVANCHA', 'ELEGIR LUCHADOR', 'MENÚ PRINCIPAL'];
  }

  update(input) {
    if (input.wasPressed('KeyM')) {
      audio.toggleMute();
    }

    // Post-match overlay controls
    if (this.postMatch) {
      const opts = this._getPostOptions();
      if (input.wasPressed('ArrowUp', 'KeyW')) {
        this.postCursor = (this.postCursor - 1 + opts.length) % opts.length;
        audio.menuMove();
      }
      if (input.wasPressed('ArrowDown', 'KeyS')) {
        this.postCursor = (this.postCursor + 1) % opts.length;
        audio.menuMove();
      }
      if (input.wasPressed('Enter', 'Space')) {
        this._choosePost(this.postCursor);
      }
      return;
    }

    // Pause toggle
    if (input.wasPressed('Escape', 'KeyP')) {
      this.paused = !this.paused;
      this.pauseCursor = 0;
      audio.menuConfirm();
      return;
    }

    if (this.paused) {
      const opts = this._getPauseOptions();
      if (input.wasPressed('ArrowUp', 'KeyW')) {
        this.pauseCursor = (this.pauseCursor - 1 + opts.length) % opts.length;
        audio.menuMove();
      }
      if (input.wasPressed('ArrowDown', 'KeyS')) {
        this.pauseCursor = (this.pauseCursor + 1) % opts.length;
        audio.menuMove();
      }
      if (input.wasPressed('Enter', 'Space')) {
        this._choosePause(this.pauseCursor);
      }
      return;
    }

    // Training toggles
    if (this.app.selectedMode === 'training') {
      if (input.wasPressed('KeyT')) {
        this.debugHitboxes = !this.debugHitboxes;
        audio.menuMove();
      }
      if (input.wasPressed('KeyB')) {
        this.dummyActive = !this.dummyActive;
        audio.menuMove();
      }
    }

    // Handle round intro / fight / KO / timeout transitions
    if (this.combat.roundPhase === 'intro') {
      this.phaseTimer++;
      this.combat.step(this.f1, this.f2, this._emptyInput(), this._emptyInput(), false);
      if (this.phaseTimer === 76) {
        this.combat.setBanner('¡DALE!', '', 46, '#ffd166');
        audio.roundBell();
      }
      if (this.phaseTimer >= 112) {
        this.combat.roundPhase = 'fight';
        this.phaseTimer = 0;
      }
      return;
    }

    const isVersus = this.app.selectedMode === 'versus';
    const isTraining = this.app.selectedMode === 'training';

    const inp1 = input.getFighterInput(0, isVersus);
    const inp2 = isVersus
      ? input.getFighterInput(1, true)
      : this.ai.update(this.f2, this.f1, this.combat.projectiles, isTraining && !this.dummyActive);

    this.combat.step(this.f1, this.f2, inp1, inp2, isTraining);

    if (this.combat.roundPhase === 'ko' || this.combat.roundPhase === 'timeout') {
      this.phaseTimer++;
      if (this.phaseTimer === 60) {
        const winner = this.f1.hp >= this.f2.hp ? this.f1 : this.f2;
        winner.wins++;
        winner.state = 'victory';
        winner.quote = pickQuote(winner.def, 'victory', '¡Victoria!');
        winner.quoteTimer = 180;
        audio.victoryFanfare();
        if (winner.wins >= 2) {
          const isChampion =
            this.app.selectedMode === 'arcade' &&
            winner.slot === 0 &&
            this.app.arcadeStage >= this.app.arcadeLadder.length - 1;
          this.combat.setBanner(
            isChampion ? '¡CAMPEÓN!' : `¡GANA ${winner.def.name}!`,
            isChampion ? 'REY DE LA UPSO BAHÍA BLANCA' : '',
            110,
            '#ffd166'
          );
        } else {
          this.combat.setBanner(`¡GANA ${winner.def.name}!`, '', 85, '#ffd166');
        }
      }
      if (this.phaseTimer >= 150) {
        const winner = this.f1.hp >= this.f2.hp ? this.f1 : this.f2;
        if (winner.wins >= 2) {
          const champion =
            this.app.selectedMode === 'arcade' &&
            winner.slot === 0 &&
            this.app.arcadeStage >= this.app.arcadeLadder.length - 1;
          this.combat.roundPhase = 'over';
          this.postMatch = { winnerSlot: winner.slot, champion };
          this.postCursor = 0;
        } else {
          this.roundNum++;
          this._startRound();
        }
      }
    }
  }

  _emptyInput() {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      dashLeft: false,
      dashRight: false,
      light: false,
      heavy: false,
      special: false,
      superBtn: false,
    };
  }

  _choosePause(idx) {
    audio.menuConfirm();
    if (idx === 0) this.paused = false;
    else if (idx === 1) this.enter();
    else if (idx === 2) this.app.goTo('select');
    else this.app.goTo('title');
  }

  _choosePost(idx) {
    audio.menuConfirm();
    const isArcade = this.app.selectedMode === 'arcade';
    if (idx === 0) {
      if (isArcade && this.postMatch.winnerSlot === 0 && !this.postMatch.champion) {
        this.app.arcadeStage++;
        this.app.p2Id = this.app.arcadeLadder[this.app.arcadeStage];
        this.app.goTo('vs');
      } else {
        if (isArcade) {
          this.app.arcadeStage = 0;
          this.app.p2Id = this.app.arcadeLadder[0];
        }
        this.enter();
      }
    } else if (idx === 1) {
      this.app.goTo('select');
    } else {
      this.app.goTo('title');
    }
  }

  handleMouseMove(x, y) {
    if (!this.paused && !this.postMatch) return;
    for (let i = 0; i < this.overlayBoxes.length; i++) {
      const b = this.overlayBoxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (this.paused) this.pauseCursor = i;
        else this.postCursor = i;
        return;
      }
    }
  }

  handleClick(x, y) {
    audio.unlock();
    if (!this.paused && !this.postMatch) {
      const b = this.pauseBox;
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        this.paused = true;
        this.pauseCursor = 0;
        audio.menuConfirm();
      }
      return;
    }
    for (let i = 0; i < this.overlayBoxes.length; i++) {
      const b = this.overlayBoxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (this.paused) this._choosePause(i);
        else this._choosePost(i);
        return;
      }
    }
  }

  render(ctx, time) {
    const renderer = new GameRenderer(ctx);

    ctx.save();
    // Screen shake offset
    if (this.combat.shake > 0.2) {
      const sx = (Math.random() - 0.5) * this.combat.shake * 2;
      const sy = (Math.random() - 0.5) * this.combat.shake * 1.6;
      ctx.translate(sx, sy);
    }

    renderer.drawStage(this.stage, this.f1, this.f2, time);
    if (this.stage.dustSparkles) {
      this.particles.renderAmbientDust(ctx, time);
    }

    // Shadows & reflections first
    renderer.drawFighterShadowAndReflection(this.f1, this.stage, time);
    renderer.drawFighterShadowAndReflection(this.f2, this.stage, time);

    // Draw attacking fighter on top
    const drawOrder = this.f1.isAttacking() ? [this.f2, this.f1] : [this.f1, this.f2];
    for (const f of drawOrder) {
      renderer.drawFighter(f, time, this.debugHitboxes, this.combat);
    }

    renderer.drawProjectiles(this.combat.projectiles, time);
    this.particles.render(ctx);

    // Impact / KO white flash
    if (this.combat.flashScreen > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.55, this.combat.flashScreen * 0.045);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-30, -30, 1340, 780);
      ctx.restore();
    }
    ctx.restore();

    // HUD sits unshaken on top
    renderer.drawHUD(this.f1, this.f2, this.combat, this.app.selectedMode, time);

    // Training mode status strip
    if (this.app.selectedMode === 'training' && !this.paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 5, 24, 0.78)';
      ctx.fillRect(425, 98, 430, 30);
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.fillText(
        `[T] HITBOXES: ${this.debugHitboxes ? 'ON' : 'OFF'}   •   [B] IA DUMMY: ${
          this.dummyActive ? 'ON' : 'OFF'
        }   •   [ESC] PAUSA`,
        640,
        118
      );
      ctx.restore();
    }

    // Pause or Post-Match overlay menu
    if (this.paused || this.postMatch) {
      const isPause = this.paused;
      const title = isPause
        ? 'PAUSA'
        : this.postMatch.champion
        ? '¡CAMPEÓN DE LA UPSO!'
        : this.postMatch.winnerSlot === 0
        ? `¡GANA ${this.f1.def.name}!`
        : `¡GANA ${this.f2.def.name}!`;
      const subtitle = isPause
        ? `${this.stage.name}`
        : this.postMatch.champion
        ? 'Dominaste a todos en Sede Bahía Blanca'
        : this.postMatch.winnerSlot === 0
        ? this.f1.quote
        : this.f2.quote;
      const opts = isPause ? this._getPauseOptions() : this._getPostOptions();
      const cursor = isPause ? this.pauseCursor : this.postCursor;

      ctx.save();
      ctx.fillStyle = 'rgba(7, 3, 18, 0.78)';
      ctx.fillRect(0, 0, 1280, 720);

      ctx.fillStyle = '#140b29';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      ctx.fillRect(360, 150, 560, 420);
      ctx.strokeRect(360, 150, 560, 420);

      ctx.textAlign = 'center';
      ctx.font = 'italic 900 54px "Anton", sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.fillText(title, 640, 224);

      ctx.font = '700 19px "Chakra Petch", sans-serif';
      ctx.fillStyle = '#38e8ff';
      ctx.fillText(subtitle, 640, 266);

      this.overlayBoxes = [];
      opts.forEach((label, i) => {
        const y = 326 + i * 58;
        const bx = 430;
        const bw = 420;
        const bh = 46;
        this.overlayBoxes.push({ x: bx, y: y - 23, w: bw, h: bh });
        const sel = i === cursor;
        ctx.fillStyle = sel ? '#ffd166' : '#21153e';
        ctx.strokeStyle = sel ? '#ffffff' : '#584878';
        ctx.lineWidth = 3;
        ctx.fillRect(bx, y - 23, bw, bh);
        ctx.strokeRect(bx, y - 23, bw, bh);
        ctx.font = 'italic 900 26px "Anton", sans-serif';
        ctx.fillStyle = sel ? '#120624' : '#f8fafc';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 640, y + 1);
      });
      ctx.restore();
    }
  }
}
