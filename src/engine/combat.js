import { GRAVITY, STAGE_LEFT, STAGE_RIGHT, getHurtbox, rectsOverlap, resolvePushbox } from './physics.js';
import { pickQuote } from '../data/fighters.js';

export const ATTACK_DATA = {
  light: {
    startup: 4,
    active: 5,
    recovery: 9,
    damage: 54,
    chip: 8,
    range: 118,
    height: 62,
    yOffset: -136,
    hitstun: 14,
    blockstun: 8,
    knockbackX: 5.2,
    knockbackY: 0,
    hitstop: 4,
    shake: 4,
    meterGain: 22,
  },
  heavy: {
    startup: 8,
    active: 7,
    recovery: 15,
    damage: 102,
    chip: 16,
    range: 142,
    height: 82,
    yOffset: -146,
    hitstun: 22,
    blockstun: 13,
    knockbackX: 9.8,
    knockbackY: -6.5,
    hitstop: 7,
    shake: 9,
    meterGain: 34,
  },
};

export function createFighterState(def, slot, x, floorY) {
  return {
    def,
    slot,
    x,
    y: floorY,
    vx: 0,
    vy: 0,
    floorY,
    facing: slot === 0 ? 1 : -1,
    onGround: true,
    hp: def.hp,
    maxHp: def.hp,
    displayHp: def.hp,
    meter: 0, // 0..300 (3 bars of 100)
    maxMeter: 300,
    state: 'idle',
    stateTimer: 0,
    animTimer: 0,
    attackHit: false,
    hitConfirmed: false,
    flashTimer: 0,
    comboCount: 0,
    comboTimer: 0,
    specialCooldown: 0,
    drinkCooldown: 0,
    slowTimer: 0,
    shockTimer: 0,
    glitchTimer: 0,
    moveStep: 0,
    afterimages: [],
    quote: pickQuote(def, 'intro', '¡Dale!'),
    quoteTimer: 190,
    wins: 0,
    isAttacking() {
      return (
        this.state === 'attackLight' ||
        this.state === 'attackHeavy' ||
        this.state === 'special' ||
        this.state === 'super'
      );
    },
    canAct() {
      return (
        this.state === 'idle' ||
        this.state === 'walk' ||
        this.state === 'crouch' ||
        this.state === 'block' ||
        (this.state === 'jump' && this.y < this.floorY - 4)
      );
    },
    superActive: false,
    superHitsDone: 0,
    superOriginX: x,
    superSlamX: x,
    superTargetX: x,
    superTimer: 0,
  };
}

export class CombatEngine {
  constructor(audio, particles) {
    this.audio = audio;
    this.particles = particles;
    this.projectiles = [];
    this.hitstop = 0;
    this.shake = 0;
    this.superFreeze = 0;
    this.superBanner = null; // { fighter, timer, maxTimer }
    this.bsodOverlay = null; // { timer, maxTimer, progress, attackerSlot }
    this.flashScreen = 0;
    this.koSlowMo = 0;
    this.roundPhase = 'intro'; // 'intro' | 'fight' | 'ko' | 'timeout' | 'over'
    this.roundBanner = null; // { text, sub, timer, color }
    this.roundTimerFrames = 75 * 60;
    this.infiniteTimer = false;
  }

  resetRound(f1, f2, timerSeconds = 75, infinite = false) {
    this.projectiles = [];
    this.hitstop = 0;
    this.shake = 0;
    this.superFreeze = 0;
    this.superBanner = null;
    this.bsodOverlay = null;
    this.flashScreen = 0;
    this.koSlowMo = 0;
    this.infiniteTimer = infinite;
    this.roundTimerFrames = timerSeconds * 60;

    const resetOne = (f, startX, facing) => {
      f.x = startX;
      f.y = f.floorY;
      f.vx = 0;
      f.vy = 0;
      f.facing = facing;
      f.onGround = true;
      f.hp = f.maxHp;
      f.displayHp = f.maxHp;
      f.state = 'idle';
      f.stateTimer = 0;
      f.animTimer = 0;
      f.attackHit = false;
      f.hitConfirmed = false;
      f.flashTimer = 0;
      f.comboCount = 0;
      f.comboTimer = 0;
      f.specialCooldown = 0;
      f.drinkCooldown = 0;
      f.slowTimer = 0;
      f.shockTimer = 0;
      f.glitchTimer = 0;
      f.moveStep = 0;
      f.afterimages = [];
      f.superActive = false;
      f.superHitsDone = 0;
      f.superOriginX = startX;
      f.superSlamX = startX;
      f.superTargetX = startX;
      f.superTimer = 0;
      f.quote = pickQuote(f.def, 'intro', '¡Dale!');
      f.quoteTimer = 180;
    };

    resetOne(f1, 350, 1);
    resetOne(f2, 930, -1);
  }

  setBanner(text, sub = '', timer = 60, color = '#ffd166') {
    this.roundBanner = { text, sub, timer, maxTimer: timer, color };
  }

  getActiveHitbox(f) {
    if (f.state === 'attackLight' || f.state === 'attackHeavy') {
      const data = f.state === 'attackLight' ? ATTACK_DATA.light : ATTACK_DATA.heavy;
      if (f.stateTimer >= data.startup && f.stateTimer < data.startup + data.active) {
        const macBonus = f.def.weapon === 'macbook' ? (f.state === 'attackHeavy' ? 36 : 22) : 0;
        const reachBonus = f.def.reachBonus || 0;
        const range = data.range + macBonus + reachBonus;
        return {
          x: f.facing > 0 ? f.x + 12 : f.x - 12 - range,
          y: f.y + data.yOffset,
          w: range,
          h: data.height,
          data,
        };
      }
    } else if (
      f.state === 'special' &&
      (f.def.special.type === 'beardWhip' || f.def.special.type === 'cableWhip')
    ) {
      const sp = f.def.special;
      if (f.stateTimer >= sp.startup && f.stateTimer < sp.startup + sp.active) {
        const t = (f.stateTimer - sp.startup) / sp.active;
        const ext = Math.sin(t * Math.PI);
        const reach = Math.max(48, Math.round(sp.range * ext));
        return {
          x: f.facing > 0 ? f.x + 16 : f.x - 16 - reach,
          y: sp.type === 'cableWhip' ? f.y - 188 : f.y - 168,
          w: reach,
          h: sp.type === 'cableWhip' ? 112 : 92,
          data: {
            damage: sp.damage,
            chip: sp.chip,
            knockbackX: sp.type === 'cableWhip' ? 9.5 : 11.5,
            knockbackY: -5.2,
            hitstun: 26,
            blockstun: 14,
            hitstop: 8,
            shake: 12,
          },
        };
      }
    }
    return null;
  }

  _startSuper(f, opp) {
    f.meter = 0;
    f.state = 'super';
    f.stateTimer = 0;
    f.superActive = true;
    f.superHitsDone = 0;
    f.moveStep = 0;
    f.superTimer = 0;
    f.attackHit = false;
    f.superOriginX = f.x;
    f.superSlamX = f.x;
    f.superTargetX = opp.x;
    f.vx = 0;
    f.quote = pickQuote(f.def, 'super', f.def.superMove.name);
    f.quoteTimer = 130;

    this.superFreeze = 36;
    this.flashScreen = 10;
    this.shake = 12;
    this.superBanner = {
      fighter: f,
      timer: 56,
      maxTimer: 56,
    };
    this.audio.superActivate();
    this.particles.spawnHitSpark(f.x, f.y - 110, f.def.superMove.color, true);
  }

  _applyDamage(attacker, defender, amount, chip, knockX, knockY, hitstun, blockstun, hitstop, shake, isProjectile = false, hitX = null, hitY = null) {
    const px = hitX ?? (attacker.x + defender.x) / 2;
    const py = hitY ?? defender.y - 115;

    const isBlocking =
      defender.state === 'block' ||
      (defender.onGround &&
        defender.canAct() &&
        defender._holdingBack &&
        !defender.isAttacking());

    if (isBlocking && defender.state !== 'super') {
      const chipDmg = Math.max(1, Math.round(chip * (attacker.def.power || 1)));
      defender.hp = Math.max(1, defender.hp - chipDmg);
      defender.state = 'block';
      defender.stateTimer = blockstun;
      defender.vx = -defender.facing * knockX * 0.55;
      defender.meter = Math.min(defender.maxMeter, defender.meter + 12);
      attacker.meter = Math.min(attacker.maxMeter, attacker.meter + 10);
      this.hitstop = Math.max(3, hitstop - 2);
      this.shake = Math.max(2, shake * 0.45);
      this.particles.spawnBlockSpark(px, py);
      this.particles.spawnCallout(px, py - 30, '¡BLOQUEO!', '#38e8ff', 20);
      this.audio.block();
      return false;
    }

    // Apply full damage
    const finalDmg = Math.round(amount * (isProjectile ? 1 : attacker.def.power));
    defender.hp = Math.max(0, defender.hp - finalDmg);
    defender.flashTimer = 7;
    defender.state = 'hitstun';
    defender.stateTimer = hitstun;
    defender.vx = (defender.x >= attacker.x ? 1 : -1) * knockX;
    if (knockY < 0) {
      defender.vy = knockY;
      defender.onGround = false;
    }

    attacker.hitConfirmed = true;
    attacker.comboCount++;
    attacker.comboTimer = 95;
    attacker.meter = Math.min(attacker.maxMeter, attacker.meter + (isProjectile ? 16 : 24));
    defender.meter = Math.min(defender.maxMeter, defender.meter + 14);

    if (attacker.comboCount >= 3) {
      this.particles.spawnCallout(
        defender.x,
        defender.y - 205,
        `${attacker.comboCount} HITS!`,
        '#ffd166',
        26
      );
    }

    if (finalDmg >= 90 && Math.random() < 0.65) {
      defender.quote = pickQuote(defender.def, 'hurt', '¡Uh!');
      defender.quoteTimer = 85;
    }

    this.hitstop = hitstop;
    this.shake = Math.max(this.shake, shake);
    this.particles.spawnHitSpark(px, py, attacker.def.accentColor, hitstop >= 7);

    if (hitstop >= 7) {
      this.audio.kickHeavy();
    } else {
      this.audio.punchLight();
    }

    if (defender.hp <= 0) {
      this._triggerKO(attacker, defender);
    }
    return true;
  }

  _triggerKO(winner, loser) {
    if (this.roundPhase !== 'fight') return;
    this.roundPhase = 'ko';
    this.koSlowMo = 46;
    this.hitstop = 14;
    this.shake = 22;
    this.flashScreen = 16;
    loser.state = 'ko';
    loser.vy = -12.5;
    loser.vx = (loser.x >= winner.x ? 1 : -1) * 11;
    loser.onGround = false;
    loser.stateTimer = 0;
    winner.quote = pickQuote(winner.def, 'victory', '¡Victoria!');
    winner.quoteTimer = 260;
    this.particles.spawnKoBurst(loser.x, loser.y - 110, winner.def.accentColor);
    this.audio.koExplosion();
    this.setBanner('¡K.O.!', '', 110, '#ffd166');
  }

  _spawnProjectile(f, override = null) {
    const sp = override || f.def.special;
    const isSuperWave = Boolean(override?.isSuper);
    const kind = sp.projectileKind;
    const startX = override?.x ?? f.x + f.facing * (isSuperWave ? 78 : 62);
    const startY =
      override?.y ??
      (kind === 'quake' || kind === 'tsunami' || kind === 'beardWave'
        ? f.floorY - (isSuperWave ? 68 : 36)
        : kind === 'gitTerminal'
        ? f.floorY - 124
        : kind === 'vapeCloud'
        ? f.y - 118
        : f.y - 126);

    const vy =
      override?.vy !== undefined
        ? override.vy
        : kind === 'capacitor'
        ? -7.6
        : kind === 'mate'
        ? -3.4
        : kind === 'hammer'
        ? -2.4
        : kind === 'basketball'
        ? -2.2
        : 0;
    const gravity =
      override?.gravity !== undefined
        ? override.gravity
        : kind === 'capacitor'
        ? 0.34
        : kind === 'mate'
        ? 0.14
        : kind === 'hammer'
        ? 0.12
        : kind === 'basketball'
        ? 0.28
        : 0;

    const isLargeSuperWave =
      isSuperWave && kind !== 'capacitor' && kind !== 'workPaper' && kind !== 'folder';
    const w =
      kind === 'gitTerminal'
        ? 220
        : kind === 'vapeCloud'
        ? 240
        : isLargeSuperWave
        ? 158
        : kind === 'water'
        ? 74
        : kind === 'macbook' || kind === 'folder'
        ? 60
        : kind === 'workPaper'
        ? 44
        : 48;
    const h =
      kind === 'gitTerminal'
        ? 195
        : kind === 'vapeCloud'
        ? 175
        : isLargeSuperWave
        ? 170
        : kind === 'quake'
        ? 68
        : kind === 'macbook' || kind === 'folder'
        ? 46
        : 48;

    const puffs =
      kind === 'vapeCloud'
        ? Array.from({ length: 26 }, (_, k) => ({
            ox: (Math.random() - 0.5) * 44,
            oy: (Math.random() - 0.5) * 32,
            r: 18 + Math.random() * 20,
            grow: 0.48 + Math.random() * 0.52,
            vx: (Math.random() - 0.5) * 0.9,
            vy: -0.25 - Math.random() * 0.55,
            phase: k * 0.7 + Math.random() * Math.PI,
            alpha: 0.24 + Math.random() * 0.22,
          }))
        : null;

    this.projectiles.push({
      ownerSlot: f.slot,
      kind,
      x: startX,
      y: startY,
      vx: override?.vx ?? f.facing * sp.speed,
      vy,
      accelX: override?.accelX ?? 0,
      radius: isSuperWave ? 62 : 28,
      w,
      h,
      damage: sp.damage,
      chip: sp.chip || 14,
      color: sp.color,
      accent: sp.accent || '#ffffff',
      label: sp.label || '',
      life: kind === 'vapeCloud' ? 200 : isSuperWave ? 130 : kind === 'capacitor' ? 68 : 140,
      maxLife: kind === 'vapeCloud' ? 200 : isSuperWave ? 130 : kind === 'capacitor' ? 68 : 140,
      hitDone: false,
      multiHit: isSuperWave && kind !== 'capacitor' && kind !== 'workPaper' && kind !== 'folder',
      maxHits: override?.maxHits ?? (kind === 'vapeCloud' ? 5 : kind === 'tsunami' ? 3 : 99),
      hitsLanded: 0,
      hitCooldown: 0,
      facing: f.facing,
      isSuper: isSuperWave,
      gravity,
      floorY: f.floorY,
      rot: 0,
      explosive: kind === 'capacitor',
      knockXOverride: override?.knockX,
      slowOnHit: kind === 'vapeCloud',
      puffs,
    });
    if (kind === 'macbook' || kind === 'hammer') {
      this.audio.macClang();
    } else if (kind === 'folder' || kind === 'workPaper') {
      this.audio.paperWhoosh();
    } else if (kind === 'beardWave') {
      this.audio.beardWhip();
    } else if (kind === 'vapeCloud') {
      // sound played on inhale
    } else {
      this.audio.projectile();
    }
    this.particles.spawnTrail(startX, startY, sp.color, 6);
  }

  _explodeCapacitor(p, attacker, defender) {
    this.particles.spawnCapacitorExplosion(p.x, p.y);
    this.audio.explosion();
    this.shake = Math.max(this.shake, 14);
    this.flashScreen = Math.max(this.flashScreen, 5);
    this.particles.spawnCallout(p.x, p.y - 34, '¡BOOM 4700µF!', '#ffd166', 22);

    const dist = Math.hypot(defender.x - p.x, defender.y - 95 - p.y);
    if (defender.state !== 'ko' && dist < 138) {
      this._applyDamage(
        attacker,
        defender,
        p.damage,
        p.chip,
        10.5,
        -6.8,
        24,
        13,
        7,
        14,
        true,
        defender.x,
        defender.y - 102
      );
    }
  }

  updateFighter(f, opp, inp, dtScale, fightActive) {
    f.animTimer += dtScale;
    if (f.flashTimer > 0) f.flashTimer -= dtScale;
    if (f.specialCooldown > 0) f.specialCooldown -= dtScale;
    if (f.drinkCooldown > 0) f.drinkCooldown -= dtScale;
    if (f.slowTimer > 0) f.slowTimer -= dtScale;
    if (f.shockTimer > 0) f.shockTimer -= dtScale;
    if (f.glitchTimer > 0) f.glitchTimer -= dtScale;
    if (f.quoteTimer > 0) f.quoteTimer -= dtScale;
    if (f.comboTimer > 0) {
      f.comboTimer -= dtScale;
      if (f.comboTimer <= 0) f.comboCount = 0;
    }

    // Smooth delayed red damage bar
    if (f.displayHp > f.hp) {
      f.displayHp = Math.max(f.hp, f.displayHp - 4.2 * dtScale);
    } else {
      f.displayHp = f.hp;
    }

    // Fade afterimages
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= 0.08 * dtScale;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    // Face opponent when idle/moving on ground
    if (f.onGround && f.canAct() && this.roundPhase === 'fight') {
      f.facing = opp.x >= f.x ? 1 : -1;
    }

    const holdingBack = (f.facing > 0 && inp.left) || (f.facing < 0 && inp.right);
    f._holdingBack = holdingBack;

    // Handle active states
    if (f.state === 'ko') {
      f.stateTimer += dtScale;
      f.x += f.vx * dtScale;
      f.vx *= 0.94;
      f.vy += GRAVITY * dtScale;
      f.y += f.vy * dtScale;
      if (f.y >= f.floorY) {
        if (f.vy > 4) {
          this.shake = Math.max(this.shake, 8);
          this.particles.spawnDust(f.x, f.floorY, 0, 10);
          this.audio.land();
          f.vy = -f.vy * 0.25;
        } else {
          f.y = f.floorY;
          f.vy = 0;
        }
      }
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
      return;
    }

    if (f.state === 'victory') {
      f.stateTimer += dtScale;
      f.vx *= 0.85;
      return;
    }

    if (f.state === 'hitstun' || f.state === 'block') {
      f.stateTimer -= dtScale;
      f.x += f.vx * dtScale;
      f.vx *= 0.86;
      if (!f.onGround) {
        f.vy += GRAVITY * dtScale;
        f.y += f.vy * dtScale;
        if (f.y >= f.floorY) {
          f.y = f.floorY;
          f.vy = 0;
          f.onGround = true;
          this.particles.spawnDust(f.x, f.floorY, 0, 6);
          this.audio.land();
        }
      }
      if (f.stateTimer <= 0 && f.onGround) {
        f.state = 'idle';
        f.vx = 0;
      }
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
      return;
    }

    if (f.state === 'drinkMate') {
      f.stateTimer += dtScale;
      if (!f.attackHit && f.stateTimer >= 14) {
        f.attackHit = true;
        const heal = 115;
        f.hp = Math.min(f.maxHp, f.hp + heal);
        f.meter = Math.min(f.maxMeter, f.meter + 45);
        this.audio.slurpHeal();
        this.particles.spawnHealSparkles(f.x, f.y - 115);
        this.particles.spawnCallout(f.x, f.y - 195, `+${heal} HP ¡MATE!`, '#4ade80', 24);
        f.quote = pickQuote(f.def, 'drink', 'Mmm… ¡qué buen mate!');
        f.quoteTimer = 115;
      }
      if (f.stateTimer >= 32) {
        f.state = 'idle';
        f.stateTimer = 0;
      }
      return;
    }

    if (f.state === 'super') {
      this._updateSuperState(f, opp, dtScale);
      return;
    }

    if (f.state === 'dash') {
      f.stateTimer -= dtScale;
      f.x += f.vx * dtScale;
      if (Math.floor(f.animTimer) % 2 === 0) {
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.45, pose: 1, color: f.def.accentColor });
      }
      if (f.stateTimer <= 0) {
        f.state = 'idle';
        f.vx = 0;
      }
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
      return;
    }

    if (f.state === 'attackLight' || f.state === 'attackHeavy') {
      const data = f.state === 'attackLight' ? ATTACK_DATA.light : ATTACK_DATA.heavy;
      f.stateTimer += dtScale;
      if (f.stateTimer < data.startup) {
        f.x += f.facing * (f.state === 'attackHeavy' ? 2.2 : 1.0) * dtScale;
      }
      if (!f.attackHit) {
        const hb = this.getActiveHitbox(f);
        if (hb && rectsOverlap(hb, getHurtbox(opp)) && opp.state !== 'ko') {
          f.attackHit = true;
          this._applyDamage(
            f,
            opp,
            data.damage,
            data.chip,
            data.knockbackX,
            data.knockbackY,
            data.hitstun,
            data.blockstun,
            data.hitstop,
            data.shake,
            false,
            hb.x + (f.facing > 0 ? hb.w * 0.72 : hb.w * 0.28),
            hb.y + hb.h * 0.5
          );
          if (f.def.weapon === 'macbook') {
            this.audio.macClang();
          }
        }
      }

      // Cancel light -> heavy or normal -> special on hit confirm
      if (fightActive && f.hitConfirmed) {
        if (f.state === 'attackLight' && inp.heavy) {
          f.state = 'attackHeavy';
          f.stateTimer = 0;
          f.attackHit = false;
          f.hitConfirmed = false;
          this.audio.whoosh();
          return;
        }
        if (inp.special && f.specialCooldown <= 0) {
          this._enterSpecial(f);
          return;
        }
        if (inp.superBtn && f.meter >= 300) {
          this._startSuper(f, opp);
          return;
        }
      }

      // Keep airborne attacks falling
      if (!f.onGround) {
        f.vy += GRAVITY * dtScale;
        f.y += f.vy * dtScale;
        f.x += f.vx * dtScale;
        if (f.y >= f.floorY) {
          f.y = f.floorY;
          f.vy = 0;
          f.onGround = true;
          this.particles.spawnDust(f.x, f.floorY, 0, 5);
        }
      }

      const total = data.startup + data.active + data.recovery;
      if (f.stateTimer >= total) {
        f.state = f.onGround ? 'idle' : 'jump';
        f.stateTimer = 0;
      }
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
      return;
    }

    if (f.state === 'special') {
      this._updateSpecialState(f, opp, dtScale);
      return;
    }

    // Free control when fight is active
    if (fightActive) {
      if (inp.superBtn && f.meter >= 300) {
        this._startSuper(f, opp);
        return;
      }
      if (inp.special) {
        // Eze can crouch + Special to DRINK MATE and heal HP + gain meter!
        if (f.def.id === 'eze' && inp.down && f.onGround && f.drinkCooldown <= 0) {
          f.state = 'drinkMate';
          f.stateTimer = 0;
          f.attackHit = false;
          f.drinkCooldown = 180;
          f.vx = 0;
          return;
        }
        if (f.specialCooldown <= 0) {
          this._enterSpecial(f);
          return;
        }
      }
      if (inp.heavy) {
        f.state = 'attackHeavy';
        f.stateTimer = 0;
        f.attackHit = false;
        f.hitConfirmed = false;
        this.audio.whoosh();
        return;
      }
      if (inp.light) {
        f.state = 'attackLight';
        f.stateTimer = 0;
        f.attackHit = false;
        f.hitConfirmed = false;
        this.audio.whoosh();
        return;
      }

      if (f.onGround && (inp.dashLeft || inp.dashRight)) {
        const dir = inp.dashRight ? 1 : -1;
        f.state = 'dash';
        f.stateTimer = 11;
        f.vx = dir * f.def.speed * 2.4;
        this.particles.spawnDust(f.x, f.floorY, -dir, 7);
        this.audio.whoosh();
        return;
      }

      if (f.onGround) {
        const slowMult = f.slowTimer > 0 ? 0.55 : 1.0;
        if (inp.up) {
          f.vy = f.def.jumpVel * (f.slowTimer > 0 ? 0.88 : 1.0);
          f.onGround = false;
          f.state = 'jump';
          f.vx = inp.left ? -f.def.speed * 1.05 * slowMult : inp.right ? f.def.speed * 1.05 * slowMult : 0;
          this.particles.spawnDust(f.x, f.floorY, 0, 7);
          this.audio.jump();
        } else if (inp.down) {
          f.state = 'crouch';
          f.vx = 0;
        } else if (inp.left && !inp.right) {
          f.vx = -f.def.speed * slowMult * (holdingBack ? 0.82 : 1.0);
          f.state = 'walk';
        } else if (inp.right && !inp.left) {
          f.vx = f.def.speed * slowMult * (holdingBack ? 0.82 : 1.0);
          f.state = 'walk';
        } else {
          f.vx = 0;
          f.state = 'idle';
        }
      }
    } else {
      f.vx = 0;
      f.state = 'idle';
    }

    // Apply motion & gravity
    f.x += f.vx * dtScale;
    if (!f.onGround) {
      f.vy += GRAVITY * dtScale;
      f.y += f.vy * dtScale;
      if (f.y >= f.floorY) {
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.state = 'idle';
        this.particles.spawnDust(f.x, f.floorY, 0, 6);
        this.audio.land();
      }
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
  }

  _enterSpecial(f) {
    f.state = 'special';
    f.stateTimer = 0;
    f.moveStep = 0;
    f.attackHit = false;
    f.hitConfirmed = false;
    f.vx = 0;
    f.specialCooldown = f.def.special.cooldown;
    this.audio.whoosh();
  }

  _updateSpecialState(f, opp, dtScale) {
    const sp = f.def.special;
    const id = f.def.id;
    f.stateTimer += dtScale;
    const t = f.stateTimer;

    // Distinct per-fighter wind-up ticks, anticipation steps & release physics
    if (id === 'facundo') {
      if (t >= 2 && f.moveStep === 0) {
        f.moveStep = 1;
        this.audio.keystroke();
        this.particles.spawnCodeBits(f.x + f.facing * 42, f.y - 122, f.facing);
      } else if (t >= 5 && f.moveStep === 1) {
        f.moveStep = 2;
        this.audio.keystroke();
        this.particles.spawnCodeBits(f.x + f.facing * 44, f.y - 120, f.facing);
      } else if (t >= 8 && f.moveStep === 2) {
        f.moveStep = 3;
        this.audio.keystroke();
        this.particles.spawnCodeBits(f.x + f.facing * 46, f.y - 118, f.facing);
      }
      if (t >= sp.startup && f.moveStep < 4) {
        f.moveStep = 4;
        f.attackHit = true;
        f.vx = f.facing * 5.8;
        this.particles.spawnDust(f.x - f.facing * 18, f.floorY, -f.facing, 6);
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.45, pose: 2, color: '#38e8ff' });
        this._spawnProjectile(f, {
          ...sp,
          x: f.x + f.facing * 68,
          y: f.y - 122,
          speed: sp.speed * 0.78,
          accelX: 0.35 * f.facing,
        });
        f.quote = pickQuote(f.def, 'special', sp.name);
        f.quoteTimer = 85;
      }
      if (t >= sp.startup) f.vx *= 0.82;
    } else if (id === 'franco') {
      if (t >= 2 && f.moveStep === 0) {
        f.moveStep = 1;
        this.particles.spawnDust(f.x, f.floorY, -f.facing, 5);
      }
      if (t >= sp.startup) {
        if (f.moveStep < 2) {
          f.moveStep = 2;
          f.vx = f.facing * 4.2;
          this.audio.beardWhip();
          this.particles.spawnBeardSparks(f.x + f.facing * 32, f.y - 134, f.facing);
          f.quote = pickQuote(f.def, 'special', sp.name);
          f.quoteTimer = 90;
        }
        if (!f.attackHit) {
          const hb = this.getActiveHitbox(f);
          if (hb && rectsOverlap(hb, getHurtbox(opp)) && opp.state !== 'ko') {
            f.attackHit = true;
            this.particles.spawnBeardSparks(opp.x, opp.y - 115, f.facing);
            this.particles.spawnCallout(opp.x, opp.y - 190, '¡BARBAZO!', '#ff6b35', 26);
            this._applyDamage(
              f,
              opp,
              hb.data.damage,
              hb.data.chip,
              hb.data.knockbackX,
              hb.data.knockbackY,
              hb.data.hitstun,
              hb.data.blockstun,
              hb.data.hitstop,
              hb.data.shake,
              false,
              opp.x,
              opp.y - 118
            );
          }
        }
        f.vx *= 0.82;
      }
    } else if (id === 'franquito') {
      if (t >= 3 && f.moveStep === 0) {
        f.moveStep = 1;
        this.particles.spawnElectricSparks(f.x - f.facing * 18, f.y - 152);
      }
      if (t >= sp.startup && f.moveStep < 2) {
        f.moveStep = 2;
        f.attackHit = true;
        if (f.onGround) {
          f.vy = -5.4;
          f.onGround = false;
          f.vx = f.facing * 5.0;
          this.particles.spawnDust(f.x, f.floorY, -f.facing, 6);
        }
        // Aim smoothly toward opponent's distance so capacitor lands reliably in play
        const distToOpp = Math.max(150, Math.min(480, Math.abs(opp.x - f.x)));
        const aimedSpeed = Math.max(5.5, Math.min(10.8, distToOpp / 40));
        this._spawnProjectile(f, {
          ...sp,
          x: f.x + f.facing * 56,
          y: f.y - 146,
          speed: aimedSpeed,
          vy: -7.6,
          gravity: 0.35,
        });
        f.quote = pickQuote(f.def, 'special', sp.name);
        f.quoteTimer = 85;
      }
      if (t >= sp.startup) f.vx *= 0.86;
    } else if (id === 'chane') {
      if (t < 6) {
        f.vx = -f.facing * 1.4;
      } else if (t < sp.startup) {
        f.vx *= 0.7;
      } else if (f.moveStep === 0) {
        f.moveStep = 1;
        f.attackHit = true;
        f.vx = f.facing * 7.2;
        this.particles.spawnDust(f.x - f.facing * 16, f.floorY, -f.facing, 7);
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.45, pose: 3, color: '#38bdf8' });
        this._spawnProjectile(f, {
          ...sp,
          x: f.x + f.facing * 66,
          y: f.y - 128,
          speed: 14.2,
          vy: -0.4,
          gravity: 0.02,
        });
        f.quote = pickQuote(f.def, 'special', sp.name);
        f.quoteTimer = 85;
      } else {
        f.vx *= 0.82;
      }
    } else if (id === 'eze') {
      if (t < 6) {
        f.vx = -f.facing * 1.5;
        if (t >= 2 && f.moveStep === 0) {
          f.moveStep = 1;
          this.particles.spawnSteamWisps(f.x + f.facing * 18, f.y - 134, 4);
        }
      } else if (t < sp.startup) {
        f.vx *= 0.7;
      } else if (f.moveStep < 2) {
        f.moveStep = 2;
        f.attackHit = true;
        f.vx = f.facing * 3.0;
        this.particles.spawnSteamWisps(f.x + f.facing * 50, f.y - 132, 5);
        this._spawnProjectile(f, {
          ...sp,
          x: f.x + f.facing * 58,
          y: f.y - 134,
          vy: -4.2,
          gravity: 0.16,
        });
        f.quote = pickQuote(f.def, 'special', sp.name);
        f.quoteTimer = 85;
      } else {
        f.vx *= 0.82;
      }
    } else if (id === 'julito') {
      if (t >= 3 && f.moveStep === 0) {
        f.moveStep = 1;
        this.particles.spawnDust(f.x, f.floorY, -f.facing, 6);
      }
      if (t >= sp.startup && f.moveStep < 2) {
        f.moveStep = 2;
        f.attackHit = true;
        f.vx = f.facing * 6.2;
        this.particles.spawnDust(f.x - f.facing * 16, f.floorY, -f.facing, 8);
        this._spawnProjectile(f, {
          ...sp,
          x: f.x + f.facing * 54,
          y: f.y - 158,
          vy: -3.2,
          gravity: 0.16,
        });
        f.quote = pickQuote(f.def, 'special', sp.name);
        f.quoteTimer = 85;
      }
      if (t >= sp.startup) f.vx *= 0.82;
    } else if (id === 'alfre') {
      if (t >= 4 && f.moveStep === 0) {
        f.moveStep = 1;
        this.particles.spawnTrail(f.x, f.y - 110, '#ffd166', 4);
      }
      if (t >= sp.startup && f.moveStep < 2) {
        f.moveStep = 2;
        f.attackHit = true;
        f.vx = f.facing * 3.4;
        this.particles.spawnDust(f.x, f.floorY, -f.facing, 4);
        this.particles.spawnPaperFlutter(f.x + f.facing * 42, f.y - 128);
        this._spawnProjectile(f, {
          ...sp,
          x: f.x + f.facing * 64,
          y: f.y - 128,
          speed: 13.4,
          vy: 0,
          gravity: 0,
        });
        f.quote = pickQuote(f.def, 'special', sp.name);
        f.quoteTimer = 85;
      }
      if (t >= sp.startup) f.vx *= 0.82;
    } else if (id === 'luquitas') {
      if (t >= 3 && f.moveStep === 0) {
        f.moveStep = 1;
        this.particles.spawnElectricSparks(f.x + f.facing * 8, f.y - 186);
      }
      if (t >= sp.startup) {
        if (f.moveStep < 2) {
          f.moveStep = 2;
          f.vx = f.facing * 6.6;
          this.particles.spawnDust(f.x - f.facing * 16, f.floorY, -f.facing, 6);
          f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.4, pose: 2, color: '#38e8ff' });
          this.audio.cableCrack();
          this.audio.electricShock();
          f.quote = pickQuote(f.def, 'special', sp.name);
          f.quoteTimer = 90;
        }
        if (!f.attackHit) {
          const hb = this.getActiveHitbox(f);
          if (hb && rectsOverlap(hb, getHurtbox(opp)) && opp.state !== 'ko') {
            f.attackHit = true;
            opp.shockTimer = 14;
            this.particles.spawnElectricSparks(opp.x, opp.y - 115);
            this.particles.spawnCallout(opp.x, opp.y - 190, '¡CHISPAZO!', '#38e8ff', 26);
            this._applyDamage(
              f,
              opp,
              hb.data.damage,
              hb.data.chip,
              hb.data.knockbackX,
              hb.data.knockbackY,
              hb.data.hitstun,
              hb.data.blockstun,
              hb.data.hitstop,
              hb.data.shake,
              false,
              opp.x,
              opp.y - 118
            );
          }
        }
        f.vx *= 0.82;
      }
    }

    // Apply horizontal lunge/friction and gravity for hopping specials (e.g. Franquito)
    f.x += f.vx * dtScale;
    if (!f.onGround) {
      f.vy += GRAVITY * dtScale;
      f.y += f.vy * dtScale;
      if (f.y >= f.floorY) {
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        this.particles.spawnDust(f.x, f.floorY, 0, 6);
        this.audio.land();
      }
    }
    if (f.stateTimer >= sp.startup + sp.active + sp.recovery) {
      f.state = f.onGround ? 'idle' : 'jump';
      f.stateTimer = 0;
      f.vx = 0;
      f.moveStep = 0;
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
  }

  _updateSuperState(f, opp, dtScale) {
    f.stateTimer += dtScale;
    const t = f.stateTimer;
    const sm = f.def.superMove;
    const id = f.def.id;

    if (id === 'facundo') {
      // Rapid holographic hacking -> hop & [ENTER] slam -> BSOD takeover! (total 64)
      if (t < 17) {
        const stepGoal = Math.floor(t / 4) + 1;
        if (stepGoal > f.moveStep && stepGoal <= 4) {
          f.moveStep = stepGoal;
          this.audio.keystroke();
          this.particles.spawnCodeBits(f.x + f.facing * 42, f.y - 122, f.facing);
        }
      }
      if (t >= 22 && f.moveStep < 5) {
        f.moveStep = 5;
        this.bsodOverlay = { timer: 40, maxTimer: 40, progress: 0, attackerSlot: f.slot };
        this.audio.bsodCrash();
        this.particles.spawnGroundCracks(f.x + f.facing * 40, f.floorY, '#38e8ff');
        this.shake = 18;
        this.flashScreen = 10;
      }
      const hitFrames = [28, 36, 44, 52];
      const msgs = ['¡SEGFAULT!', '¡NULL POINTER!', '¡404 HP NOT FOUND!', '¡FATAL ERROR!'];
      if (f.superHitsDone < hitFrames.length && t >= hitFrames[f.superHitsDone]) {
        const idx = f.superHitsDone++;
        const isFinal = f.superHitsDone === hitFrames.length;
        this.shake = isFinal ? 22 : 10;
        this.flashScreen = isFinal ? 12 : 4;
        if (opp.state !== 'ko') {
          opp.glitchTimer = isFinal ? 26 : 16;
          this.particles.spawnElectricSparks(opp.x, opp.y - 110);
          this.particles.spawnCallout(opp.x, opp.y - 195, msgs[idx], idx % 2 === 0 ? '#38e8ff' : '#ffffff', 25);
          this._applyDamage(
            f,
            opp,
            Math.round(sm.damage / sm.hits),
            18,
            isFinal ? 14 : 2.5,
            isFinal ? -10 : 0,
            isFinal ? 30 : 18,
            12,
            isFinal ? 10 : 4,
            isFinal ? 20 : 8,
            true,
            opp.x,
            opp.y - 110
          );
        }
      }
      if (t >= 64) {
        f.state = 'idle';
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.vx = 0;
        f.superActive = false;
      }
    } else if (id === 'franco') {
      // Deep inhale -> pressure hold -> violent lung-busting exhale recoil! (total 58)
      if (t >= 1 && f.moveStep === 0) {
        f.moveStep = 1;
        this.audio.vapePuff();
      }
      if (t >= 14 && t < 27 && Math.floor(t) % 3 === 0) {
        this.particles.spawnVapePuffs(f.x + f.facing * 24, f.y - 140);
      }
      if (t >= 28 && f.moveStep < 2) {
        f.moveStep = 2;
        f.attackHit = true;
        f.vx = -f.facing * 3.8;
        this.particles.spawnDust(f.x, f.floorY, -f.facing, 6);
        this._spawnProjectile(f, {
          projectileKind: 'vapeCloud',
          x: f.x + f.facing * 46,
          y: f.y - 140,
          speed: 10.2,
          damage: Math.round(sm.damage / 4.2),
          chip: 18,
          color: sm.color,
          accent: sm.accent,
          isSuper: true,
        });
        this.particles.spawnVapePuffs(f.x + f.facing * 62, f.y - 130);
        this.particles.spawnCallout(f.x + f.facing * 60, f.y - 205, '¡COF COF! LENTO', '#e2e8f0', 24);
        this.shake = 14;
      }
      if (t >= 28 && t < 49) {
        f.x += f.vx * dtScale;
        f.vx *= 0.84;
      }
      if (t >= 58) {
        f.state = 'idle';
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.vx = 0;
        f.superActive = false;
      }
    } else if (id === 'franquito') {
      // Crouch -> acrobatic leap -> mid-air capacitor bombardment -> soft landing (total 54)
      if (t >= 5 && f.moveStep === 0) {
        f.moveStep = 1;
        f.onGround = false;
        this.audio.jump();
        this.particles.spawnDust(f.x, f.floorY, 0, 8);
      }
      if (t >= 5 && t < 46) {
        if (t < 12) {
          const u = (t - 5) / 7;
          f.y = f.floorY - Math.sin(u * Math.PI * 0.5) * 158;
          f.x -= f.facing * 2.2 * dtScale;
        } else if (t < 40) {
          f.y = f.floorY - 158 + Math.sin((t - 12) * 0.25) * 8;
        } else {
          const u = (t - 40) / 6;
          f.y = f.floorY - 158 * (1 - u * u);
        }
        if (Math.floor(t) % 3 === 0) {
          f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.38, pose: 4, color: '#ffd166' });
        }
      }
      const tossFrames = [12, 18, 24, 30, 36];
      const offsets = [-110, -40, 25, 95, 165];
      if (f.superHitsDone < tossFrames.length && t >= tossFrames[f.superHitsDone]) {
        const idx = f.superHitsDone++;
        const hx = f.x + f.facing * 42;
        const hy = f.y - 122;
        const baseDist = Math.max(120, Math.min(540, Math.abs(opp.x - hx)));
        const targetDist = Math.max(70, baseDist + offsets[idx]);
        const speed = Math.max(2.6, Math.min(13.5, targetDist / 45));
        this.particles.spawnElectricSparks(hx, hy);
        f.x -= f.facing * 3.5;
        this._spawnProjectile(f, {
          projectileKind: 'capacitor',
          x: hx,
          y: hy,
          speed,
          vy: -3.0 - (idx % 2) * 1.0,
          gravity: 0.38,
          damage: 78,
          chip: 16,
          color: idx % 2 === 0 ? '#38e8ff' : '#ffd166',
          accent: '#ffffff',
          label: '4700µF',
          isSuper: true,
        });
      }
      if (t >= 46 && f.moveStep < 2) {
        f.moveStep = 2;
        f.y = f.floorY;
        f.onGround = true;
        this.audio.land();
        this.particles.spawnDust(f.x, f.floorY, 0, 10);
      }
      if (t >= 54) {
        f.state = 'idle';
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.vx = 0;
        f.superActive = false;
      }
    } else if (id === 'chane') {
      // Power crouch -> somersault homing rise -> steep meteor dive -> crater slam! (total 54)
      if (t >= 2 && f.moveStep === 0) {
        f.moveStep = 1;
        this.particles.spawnDust(f.x, f.floorY, 0, 8);
      }
      if (t >= 9 && t < 25) {
        f.onGround = false;
        const dx = opp.x - f.x;
        f.x += Math.sign(dx) * Math.min(Math.abs(dx) * 0.16, 16) * dtScale;
        const u = (t - 9) / 16;
        f.y = f.floorY - Math.sin(u * Math.PI * 0.5) * 255;
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.5, pose: 4, color: sm.color });
      } else if (t >= 25 && t < 31) {
        const u = (t - 25) / 6;
        f.y = f.floorY - 255 * (1 - u * u);
        this.particles.spawnTrail(f.x, f.y - 105, '#38e8ff', 2);
      }
      if (t >= 31 && f.moveStep < 2) {
        f.moveStep = 2;
        f.y = f.floorY;
        f.onGround = true;
        f.superSlamX = f.x;
        this.shake = 24;
        this.flashScreen = 10;
        this.audio.macSlam();
        this.particles.spawnGroundCracks(f.x + f.facing * 40, f.floorY, '#38e8ff');
        this.particles.spawnKeycapBurst(f.x + f.facing * 40, f.floorY - 28);
        this.particles.spawnCallout(f.x, f.floorY - 175, '¡KERNEL PANIC!', '#38e8ff', 26);
        if (Math.abs(opp.x - f.x) >= 285) {
          this.attackHit = true;
          this._spawnProjectile(f, {
            projectileKind: 'macbook',
            speed: 17,
            damage: Math.round(sm.damage * 0.65),
            chip: 24,
            color: sm.color,
            accent: sm.accent,
            isSuper: true,
          });
        }
      }
      const slamHits = [31, 36, 41];
      if (!this.attackHit && f.moveStep === 2 && f.superHitsDone < slamHits.length && t >= slamHits[f.superHitsDone]) {
        f.superHitsDone++;
        const isFinal = f.superHitsDone === slamHits.length;
        if (Math.abs(opp.x - f.x) < 285 && opp.state !== 'ko') {
          this._applyDamage(
            f,
            opp,
            Math.round(sm.damage / slamHits.length),
            16,
            isFinal ? 13 : 3.5,
            isFinal ? -10 : -2,
            isFinal ? 32 : 16,
            14,
            isFinal ? 10 : 4,
            isFinal ? 20 : 10,
            true,
            opp.x,
            opp.y - 100
          );
        }
      }
      if (t >= 54) {
        f.state = 'idle';
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.vx = 0;
        f.superActive = false;
      }
    } else if (id === 'eze') {
      // Quick power-sip -> 3 staggered mate throws -> deep lunge Contigo tsunami (total 56)
      if (t >= 4 && f.moveStep === 0) {
        f.moveStep = 1;
        f.hp = Math.min(f.maxHp, f.hp + 75);
        this.particles.spawnHealSparkles(f.x, f.y - 110);
        this.particles.spawnSteamWisps(f.x + f.facing * 20, f.y - 138, 6);
        this.audio.slurpHeal();
        this.particles.spawnCallout(f.x, f.y - 200, '+75 HP ¡CEBANDO!', '#4ade80', 22);
      }
      const mateFrames = [14, 20, 26];
      const mateSpeeds = [11.5, 13.8, 16.0];
      const mateVys = [-3.8, -6.2, -8.5];
      if (f.superHitsDone < mateFrames.length && t >= mateFrames[f.superHitsDone]) {
        const idx = f.superHitsDone++;
        f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + f.facing * 14));
        this.particles.spawnSteamWisps(f.x + f.facing * 42, f.y - 130, 4);
        this._spawnProjectile(f, {
          projectileKind: 'mate',
          x: f.x + f.facing * 52,
          y: f.y - 134,
          speed: mateSpeeds[idx],
          vy: mateVys[idx],
          gravity: 0.22,
          damage: 38,
          chip: 10,
          color: '#4ade80',
          accent: '#a7f3d0',
          isSuper: false,
        });
      }
      if (t >= 33 && f.moveStep < 2) {
        f.moveStep = 2;
        f.attackHit = true;
        f.vx = f.facing * 5.0;
        this.particles.spawnDust(f.x, f.floorY, -f.facing, 7);
        this.particles.spawnSteamWisps(f.x + f.facing * 70, f.y - 110, 10);
        this._spawnProjectile(f, {
          projectileKind: 'tsunami',
          speed: 14.2,
          damage: 78,
          maxHits: 3,
          chip: 24,
          color: sm.color,
          accent: sm.accent,
          label: '85°C',
          isSuper: true,
        });
        this.shake = 18;
      }
      if (t >= 33 && t < 47) {
        f.x += f.vx * dtScale;
        f.vx *= 0.84;
      }
      if (t >= 56) {
        f.state = 'idle';
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.vx = 0;
        f.superActive = false;
      }
    } else if (id === 'julito') {
      // Crouch grip -> pull starter cord (piola) -> ignition -> sprint charge -> skid brake (total 64)
      if (t >= 5 && f.moveStep === 0) {
        f.moveStep = 1;
        this.audio.cordPull();
      }
      if (t >= 12 && f.moveStep < 2) {
        f.moveStep = 2;
        this.audio.mowerRoar();
        this.particles.spawnExhaustPuffs(f.x + f.facing * 74, f.floorY - 68, f.facing);
        this.shake = 10;
        this.particles.spawnCallout(f.x + f.facing * 42, f.y - 195, '¡ARRANCÓ!', '#ffd166', 24);
      }
      if (t >= 17 && t < 51) {
        f.x += f.facing * 16.5 * dtScale;
        if (Math.floor(t) % 2 === 0) {
          this.particles.spawnGrassSpray(f.x + f.facing * 52, f.floorY - 6, f.facing);
          f.afterimages.push({
            x: f.x,
            y: f.y,
            facing: f.facing,
            alpha: 0.38,
            pose: 1,
            color: '#ef4444',
          });
        }
        if (Math.floor(t) % 5 === 0) {
          this.particles.spawnExhaustPuffs(f.x + f.facing * 74, f.floorY - 68, f.facing);
        }
        const hitGap = 6;
        if (
          Math.abs(opp.x - f.x) < 170 &&
          f.superHitsDone < sm.hits &&
          t >= 18 + f.superHitsDone * hitGap &&
          opp.state !== 'ko'
        ) {
          f.superHitsDone++;
          const isFinal = f.superHitsDone === sm.hits;
          if (isFinal) {
            this.particles.spawnCallout(opp.x, opp.y - 195, '¡CORTE AL RAS!', '#4ade80', 26);
          }
          this._applyDamage(
            f,
            opp,
            Math.round(sm.damage / sm.hits),
            16,
            isFinal ? 13 : 9,
            isFinal ? -10 : -2,
            isFinal ? 30 : 16,
            12,
            isFinal ? 9 : 3,
            isFinal ? 18 : 8,
            true,
            opp.x,
            opp.y - 90
          );
        }
      } else if (t >= 51 && t < 64) {
        f.x += f.facing * Math.max(0, (64 - t) * 0.45) * dtScale;
        if (t >= 52 && f.moveStep < 3) {
          f.moveStep = 3;
          this.particles.spawnDust(f.x + f.facing * 32, f.floorY, f.facing, 7);
          this.particles.spawnGrassSpray(f.x + f.facing * 50, f.floorY - 6, f.facing);
        } else if (t >= 56 && f.moveStep < 4) {
          f.moveStep = 4;
          this.particles.spawnDust(f.x + f.facing * 20, f.floorY, f.facing, 6);
        }
      }
      if (t >= 64) {
        f.state = 'idle';
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.vx = 0;
        f.superActive = false;
      }
    } else if (id === 'alfre') {
      // Boss levitation -> red stamp slam -> rhythmic paper & folder storm -> descend (total 62)
      if (t >= 13 && f.moveStep === 0) {
        f.moveStep = 1;
        this.audio.stampSlam();
        this.shake = 14;
        this.flashScreen = 6;
        this.particles.spawnCallout(f.x, f.y - 210, '¡PARA AYER!', '#ffd166', 28);
        this.particles.spawnPaperFlutter(f.x, f.y - 140);
      }
      const spawnInterval = 3.2;
      if (t >= 18 && f.superHitsDone < 10 && t >= 18 + f.superHitsDone * spawnInterval) {
        const idx = f.superHitsDone++;
        const fromSky = idx % 2 === 1;
        if (fromSky) {
          const dropX = Math.max(120, Math.min(1160, opp.x + (Math.random() - 0.5) * 260));
          this._spawnProjectile(f, {
            projectileKind: 'workPaper',
            x: dropX,
            y: 40,
            vx: f.facing * (2.5 + Math.random() * 2.5),
            vy: 6.5 + Math.random() * 3.0,
            gravity: 0.16,
            damage: 34,
            chip: 8,
            color: '#ffd166',
            accent: '#ef4444',
            isSuper: true,
          });
        } else {
          this._spawnProjectile(f, {
            projectileKind: idx % 4 === 0 ? 'folder' : 'workPaper',
            x: f.x + f.facing * 58,
            y: f.y - 134,
            speed: 12.2 + Math.random() * 4.0,
            vy: -1.6 + Math.random() * 2.2,
            gravity: 0.06,
            damage: 36,
            chip: 9,
            color: '#ffd166',
            accent: '#ef4444',
            isSuper: true,
          });
        }
        this.particles.spawnPaperFlutter(f.x + f.facing * 45, f.y - 120);
      }
      if (t >= 62) {
        f.state = 'idle';
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.vx = 0;
        f.superActive = false;
      }
    } else if (id === 'luquitas') {
      // Overhead leap -> plunge cables into floor -> ground bolt surge -> twin eruption! (total 66)
      if (t >= 1 && f.moveStep === 0) {
        f.moveStep = 1;
        this.audio.jump();
        f.superOriginX = f.x;
        f.superTargetX = Math.max(160, Math.min(1120, opp.x));
      }
      if (t >= 12 && f.moveStep < 2) {
        f.moveStep = 2;
        this.audio.cableCrack();
        this.audio.electricShock();
        this.particles.spawnGroundCracks(f.x + f.facing * 26, f.floorY, '#38e8ff');
        this.particles.spawnElectricSparks(f.x + f.facing * 26, f.floorY - 12);
        this.shake = 14;
        f.superOriginX = f.x + f.facing * 26;
        f.superTargetX = Math.max(160, Math.min(1120, opp.x));
      }
      if (t >= 13 && t < 22) {
        const u = (t - 13) / 9;
        const bx = f.superOriginX + (f.superTargetX - f.superOriginX) * u;
        if (Math.floor(t) % 2 === 0) {
          this.particles.spawnElectricSparks(bx, f.floorY - 10);
        }
      }
      if (t >= 22 && f.moveStep < 3) {
        f.moveStep = 3;
        this.particles.spawnGroundCracks(f.superTargetX, f.floorY, '#fde047');
        this.particles.spawnCallout(f.superTargetX, f.floorY - 220, '¡220V DEL PISO!', '#fde047', 28);
        this.shake = 16;
      }
      const hitFrames = [23, 30, 37, 44, 51];
      if (f.superHitsDone < hitFrames.length && t >= hitFrames[f.superHitsDone]) {
        f.superHitsDone++;
        this.audio.electricShock();
        this.particles.spawnElectricSparks(f.superTargetX, f.floorY - 95);
        this.shake = Math.max(this.shake, 11);
        const inTrap = Math.abs(opp.x - f.superTargetX) < 140 && opp.state !== 'ko';
        if (inTrap) {
          const isFinal = f.superHitsDone === hitFrames.length;
          opp.shockTimer = isFinal ? 22 : 14;
          this._applyDamage(
            f,
            opp,
            Math.round(sm.damage / sm.hits),
            16,
            isFinal ? 12 : 1.5,
            isFinal ? -10 : 0,
            isFinal ? 30 : 18,
            12,
            isFinal ? 10 : 3,
            isFinal ? 20 : 9,
            true,
            opp.x,
            opp.y - 110
          );
        }
      }
      if (t >= 66) {
        f.state = 'idle';
        f.y = f.floorY;
        f.vy = 0;
        f.onGround = true;
        f.vx = 0;
        f.superActive = false;
      }
    } else {
      f.state = 'idle';
      f.y = f.floorY;
      f.vy = 0;
      f.onGround = true;
      f.vx = 0;
      f.superActive = false;
    }
    f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x));
  }

  updateProjectiles(f1, f2, dtScale) {
    const fighters = [f1, f2];
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.accelX) {
        p.vx += p.accelX * dtScale;
        if (Math.abs(p.vx) > 22) p.vx = Math.sign(p.vx) * 22;
      }
      p.x += p.vx * dtScale;
      p.y += p.vy * dtScale;
      p.vy += p.gravity * dtScale;
      if (p.kind === 'vapeCloud') {
        p.vx *= 0.978;
        if (p.puffs) {
          for (const pf of p.puffs) {
            pf.ox += pf.vx * dtScale;
            pf.oy += pf.vy * dtScale;
            pf.r += pf.grow * dtScale;
            pf.phase += 0.04 * dtScale;
          }
        }
      }
      p.rot += (p.kind === 'macbook' || p.kind === 'capacitor' ? 0.32 : 0.24) * p.facing * dtScale;
      p.life -= dtScale;
      if (p.hitCooldown > 0) p.hitCooldown -= dtScale;

      const attacker = fighters[p.ownerSlot];
      const defender = fighters[1 - p.ownerSlot];

      // Ensure explosive capacitor hits cleanly on proximity or fuse end
      if (p.explosive && (p.y >= p.floorY - 18 || p.life <= 0)) {
        p.y = Math.min(p.y, p.floorY - 18);
        this._explodeCapacitor(p, attacker, defender);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'basketball' && p.y > p.floorY - 26) {
        p.y = p.floorY - 26;
        p.vy = -Math.abs(p.vy) * 0.72;
        this.particles.spawnDust(p.x, p.floorY, 0, 3);
      }

      if (p.kind === 'vapeCloud') {
        if (Math.random() < 0.45) this.particles.spawnVapePuffs(p.x, p.y);
      } else if (p.kind === 'mate') {
        if (Math.random() < 0.45) this.particles.spawnSteamWisps(p.x, p.y - 6, 1);
      } else if (p.kind === 'folder') {
        if (Math.random() < 0.25) this.particles.spawnTrail(p.x, p.y, '#f8fafc', 1);
      } else if (p.kind === 'capacitor' && p.life < 26) {
        if (Math.random() < 0.65) this.particles.spawnElectricSparks(p.x, p.y);
      } else if (Math.random() < 0.72) {
        this.particles.spawnTrail(p.x, p.y, p.color, 1);
      }

      const pRect = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };

      if (
        defender.state !== 'ko' &&
        rectsOverlap(pRect, getHurtbox(defender)) &&
        (!p.hitDone || (p.multiHit && p.hitCooldown <= 0))
      ) {
        if (p.explosive) {
          this._explodeCapacitor(p, attacker, defender);
          this.projectiles.splice(i, 1);
          continue;
        }
        const isPaperStorm = p.kind === 'workPaper' || (p.kind === 'folder' && p.isSuper);
        const hitLanded = this._applyDamage(
          attacker,
          defender,
          p.damage,
          p.chip,
          p.knockXOverride ?? (p.isSuper ? (isPaperStorm ? 5.5 : 12) : 7),
          p.isSuper ? (isPaperStorm ? -2 : -7) : 0,
          p.isSuper ? (isPaperStorm ? 16 : 26) : 18,
          12,
          isPaperStorm ? 3 : p.isSuper ? 8 : 5,
          isPaperStorm ? 6 : p.isSuper ? 15 : 8,
          true,
          p.x,
          p.y
        );
        if (hitLanded && p.slowOnHit) {
          defender.slowTimer = 180;
        }
        if (p.kind === 'macbook' || p.kind === 'hammer') {
          this.audio.macClang();
        } else if (p.kind === 'folder' || p.kind === 'workPaper') {
          this.particles.spawnPaperFlutter(p.x, p.y);
          this.audio.paperWhoosh();
        }
        if (p.multiHit) {
          p.hitsLanded = (p.hitsLanded || 0) + 1;
          p.hitCooldown = p.kind === 'vapeCloud' ? 22 : p.kind === 'tsunami' ? 18 : 14;
          if (p.hitsLanded >= p.maxHits) {
            p.hitDone = true;
          }
        } else {
          p.hitDone = true;
          p.life = 0;
        }
      }

      if (p.life <= 0 || p.x < -180 || p.x > 1460) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  step(f1, f2, inp1, inp2, trainingMode = false) {
    if (this.flashScreen > 0) this.flashScreen--;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 1.15);

    if (this.superBanner) {
      this.superBanner.timer--;
      if (this.superBanner.timer <= 0) this.superBanner = null;
    }

    if (this.bsodOverlay) {
      this.bsodOverlay.timer--;
      this.bsodOverlay.progress = Math.min(
        100,
        Math.round((1 - this.bsodOverlay.timer / this.bsodOverlay.maxTimer) * 100)
      );
      if (this.bsodOverlay.timer <= 0) this.bsodOverlay = null;
    }

    if (this.superFreeze > 0) {
      this.superFreeze--;
      this.particles.update(0.35);
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop--;
      this.particles.update(0.45);
      return;
    }

    let dtScale = 1;
    if (this.koSlowMo > 0) {
      this.koSlowMo--;
      dtScale = 0.28;
    }

    if (this.roundBanner) {
      this.roundBanner.timer--;
      if (this.roundBanner.timer <= 0) this.roundBanner = null;
    }

    const fightActive = this.roundPhase === 'fight';

    if (fightActive && !this.infiniteTimer) {
      this.roundTimerFrames--;
      if (this.roundTimerFrames <= 0) {
        this.roundTimerFrames = 0;
        this.roundPhase = 'timeout';
        this.audio.roundBell();
        this.setBanner('¡TIEMPO!', '', 90, '#ffd166');
      }
    }

    this.updateFighter(f1, f2, inp1, dtScale, fightActive);
    this.updateFighter(f2, f1, inp2, dtScale, fightActive);

    if (f1.state !== 'ko' && f2.state !== 'ko') {
      resolvePushbox(f1, f2);
    }

    this.updateProjectiles(f1, f2, dtScale);
    this.particles.update(dtScale);

    // Training mode auto-regeneration when idle out of hitstun
    if (trainingMode && fightActive) {
      for (const f of [f1, f2]) {
        if (f.state !== 'hitstun' && f.comboTimer <= 0 && f.hp < f.maxHp) {
          f.hp = Math.min(f.maxHp, f.hp + 10);
        }
        if (f.slot === 0 && f.meter < f.maxMeter) {
          f.meter = Math.min(f.maxMeter, f.meter + 0.6);
        }
      }
    }
  }
}
