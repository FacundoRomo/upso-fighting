// Difficulty-scaled arcade fighting AI

export class AIController {
  constructor(difficulty = 'normal') {
    this.difficulty = difficulty;
    this.timer = 0;
    this.intent = 'idle'; // 'approach' | 'retreat' | 'idle' | 'block' | 'jumpIn'
  }

  getParams() {
    switch (this.difficulty) {
      case 'easy':
        return { thinkRate: 24, blockChance: 0.16, attackChance: 0.24, specialChance: 0.1, superChance: 0.2 };
      case 'hard':
        return { thinkRate: 8, blockChance: 0.55, attackChance: 0.58, specialChance: 0.28, superChance: 0.65 };
      case 'normal':
      default:
        return { thinkRate: 14, blockChance: 0.34, attackChance: 0.4, specialChance: 0.18, superChance: 0.4 };
    }
  }

  update(self, opp, projectiles, trainingDummy = false) {
    const empty = {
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
    if (trainingDummy) return empty;

    const p = this.getParams();
    const dx = opp.x - self.x;
    const dist = Math.abs(dx);
    const towardRight = dx > 0;
    const inp = { ...empty };

    // Incoming projectile defense check
    const incomingProj = projectiles.find(
      (pr) => pr.ownerSlot !== self.slot && Math.abs(pr.x - self.x) < 210
    );

    this.timer--;
    if (this.timer <= 0) {
      this.timer = p.thinkRate + Math.floor(Math.random() * p.thinkRate);
      const r = Math.random();

      if (incomingProj && r < p.blockChance) {
        this.intent = Math.random() < 0.5 ? 'block' : 'jumpIn';
      } else if (opp.isAttacking() && dist < 175 && r < p.blockChance + 0.15) {
        this.intent = 'block';
      } else if (dist > 340) {
        this.intent = r < 0.68 ? 'approach' : 'idle';
      } else if (dist > 155) {
        if (r < 0.55) this.intent = 'approach';
        else if (r < 0.72) this.intent = 'jumpIn';
        else if (r < 0.88) this.intent = 'retreat';
        else this.intent = 'idle';
      } else {
        if (r < 0.48) this.intent = 'idle';
        else if (r < 0.72) this.intent = 'retreat';
        else this.intent = 'block';
      }
    }

    const pressToward = () => {
      if (towardRight) inp.right = true;
      else inp.left = true;
    };
    const pressAway = () => {
      if (towardRight) inp.left = true;
      else inp.right = true;
    };

    if (this.intent === 'approach') pressToward();
    else if (this.intent === 'retreat' || this.intent === 'block') pressAway();
    else if (this.intent === 'jumpIn') {
      pressToward();
      if (self.onGround) {
        inp.up = true;
        this.intent = 'approach';
      }
    }

    // Offensive decisions
    if (self.canAct() && Math.random() < p.attackChance * 0.14) {
      // Eze AI occasionally sips mate to heal when hurt & safe
      if (
        self.def.id === 'eze' &&
        self.onGround &&
        self.hp < self.maxHp * 0.68 &&
        self.drinkCooldown <= 0 &&
        dist > 340 &&
        Math.random() < 0.48
      ) {
        inp.down = true;
        inp.special = true;
      } else if (self.meter >= 300 && dist < 440 && Math.random() < p.superChance) {
        inp.superBtn = true;
      } else if (dist < 135) {
        if (Math.random() < 0.62) inp.light = true;
        else inp.heavy = true;
      } else if (dist < 190 && Math.random() < 0.5) {
        inp.heavy = true;
      } else if (dist >= 190 && self.specialCooldown <= 0 && Math.random() < p.specialChance * 2.2) {
        inp.special = true;
      }
    }

    // Chain light -> heavy follow-up occasionally on normal/hard
    if (
      self.state === 'attackLight' &&
      self.hitConfirmed &&
      this.difficulty !== 'easy' &&
      Math.random() < 0.12
    ) {
      inp.heavy = true;
    }

    return inp;
  }
}
